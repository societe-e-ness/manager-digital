import { HttpStatus, Injectable } from "@nestjs/common";
import type { Prisma } from "../../generated/prisma/client";
import { AuthService } from "../auth/auth.service";
import { ProblemException } from "../common/problems/problem.exception";
import { DatabaseService } from "../database/database.service";
import { asFields, clientNotFound, EMAIL, isPrismaError, readText } from "./shared";

/** Ce que l'Administration montre d'un Utilisateur ; mis à plat par `toUserView`. */
export const USER_VIEW = {
  id: true,
  email: true,
  name: true,
  sso_subject: true,
  _count: { select: { sessions: true } },
} as const;

type UserRow = Prisma.UserGetPayload<{ select: typeof USER_VIEW }>;

/**
 * `sso_linked` : le compte auth.eness est relié (première connexion SSO passée) ;
 * `has_logged_in` : au moins une session ouverte, par lien magique ou SSO (les sessions ne sont pas purgées).
 */
export function toUserView({ id, email, name, sso_subject, _count }: UserRow) {
  return { id, email, name, sso_linked: sso_subject !== null, has_logged_in: _count.sessions > 0 };
}

/** Une invitation saisie dans l'Administration, une fois nettoyée : e-mail en minuscules, nom requis. */
export interface InvitationInput {
  email: string;
  name: string;
}

/** Le résultat d'une invitation : `created` (201) ou rattachement d'un Utilisateur existant (200, sans lien). */
interface Invitation {
  created: boolean;
  user: ReturnType<typeof toUserView>;
  link: string | null;
}

/**
 * Utilisateurs : invitation et rattachement aux Clients (Administration, réservée à l'agence).
 * Personne ne crée son propre compte : l'agence crée l'Utilisateur, avec un lien magique de
 * première connexion (ADR 0003).
 */
@Injectable()
export class UsersService {
  constructor(
    private readonly db: DatabaseService,
    private readonly auth: AuthService,
  ) {}

  /**
   * Invite une personne dans un Client.
   * - e-mail inconnu : l'Utilisateur client est créé et rattaché, avec un lien de première connexion ;
   * - Utilisateur client d'un autre Client : il est rattaché, sans lien (il a déjà un accès) ;
   * - déjà rattaché : 409 `user-already-in-client` ; Utilisateur agence : 409 `user-is-agency`.
   */
  async inviteToClient(clientId: number, input: InvitationInput, retried = false): Promise<Invitation> {
    const client = await this.db.client.findUnique({ where: { id: clientId }, select: { id: true } });
    if (!client) throw clientNotFound(clientId);

    const existing = await this.db.user.findFirst({
      where: { email: { equals: input.email, mode: "insensitive" } },
      select: { ...USER_VIEW, type: true },
    });
    if (existing) {
      if (existing.type === "AGENCY") {
        throw new ProblemException(
          HttpStatus.CONFLICT,
          "user-is-agency",
          "Utilisateur agence",
          `${existing.email} est un Utilisateur agence : il voit déjà tous les Clients`,
        );
      }
      try {
        await this.db.userClient.create({ data: { user_id: existing.id, client_id: clientId } });
      } catch (e) {
        if (isPrismaError(e, "P2002")) {
          throw new ProblemException(
            HttpStatus.CONFLICT,
            "user-already-in-client",
            "Utilisateur déjà rattaché",
            `${existing.email} est déjà rattaché à ce Client`,
          );
        }
        throw e;
      }
      return { created: false, user: toUserView(existing), link: null };
    }

    let created: UserRow;
    try {
      created = await this.db.user.create({
        data: {
          email: input.email,
          name: input.name,
          type: "CLIENT",
          clients: { create: { client_id: clientId } },
        },
        select: USER_VIEW,
      });
    } catch (e) {
      // invitée en parallèle entre-temps : on repasse par le cas « Utilisateur existant » (rattaché ou 409)
      if (isPrismaError(e, "P2002") && !retried) return this.inviteToClient(clientId, input, true);
      throw e;
    }
    const link = await this.auth.issueMagicLink(created);
    return { created: true, user: toUserView(created), link };
  }

  /** Lit le corps d'une invitation : e-mail valide (enregistré en minuscules) et nom requis. */
  parseInvitation(body: unknown): InvitationInput {
    const fields = asFields(body);
    const email = readText(fields, "email", invalidUser)?.toLowerCase();
    if (!email) throw invalidUser("email requis");
    if (!EMAIL.test(email)) throw invalidUser("email : adresse e-mail invalide");
    const name = readText(fields, "name", invalidUser);
    if (!name) throw invalidUser("name requis");
    return { email, name };
  }
}

function invalidUser(detail: string) {
  return new ProblemException(HttpStatus.BAD_REQUEST, "user-invalid-request", "Utilisateur invalide", detail);
}
