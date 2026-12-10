import { HttpStatus, Injectable } from "@nestjs/common";
import type { Prisma } from "../../generated/prisma/client";
import { AuthService } from "../auth/auth.service";
import { ProblemException } from "../common/problems/problem.exception";
import { DatabaseService } from "../database/database.service";
import { asFields, clientNotFound, EMAIL, isPrismaError, readSlugs, readText, siteNotFound } from "./shared";

/** Ce que l'Administration montre d'un Utilisateur ; mis à plat par `toUserView`. */
export const USER_VIEW = {
  id: true,
  email: true,
  name: true,
  sso_subject: true,
  disabled_at: true,
  _count: { select: { sessions: true } },
} as const;

type UserRow = Prisma.UserGetPayload<{ select: typeof USER_VIEW }>;

/**
 * `sso_linked` : le compte auth.eness est relié (première connexion SSO passée) ;
 * `has_logged_in` : au moins une session ouverte, par lien magique ou SSO (les sessions ne sont pas purgées) ;
 * `disabled_at` : désactivé par l'agence depuis cette date, null s'il est actif.
 */
export function toUserView({ id, email, name, sso_subject, disabled_at, _count }: UserRow) {
  return { id, email, name, sso_linked: sso_subject !== null, has_logged_in: _count.sessions > 0, disabled_at };
}

/** Une invitation saisie dans l'Administration, une fois nettoyée : e-mail en minuscules, nom requis. */
export interface InvitationInput {
  email: string;
  name: string;
}

/**
 * Le résultat d'une invitation : `created` (201), ou rattachement d'un Utilisateur existant (200),
 * sans lien sauf s'il n'avait plus aucun Client. `email_sent` : l'e-mail d'invitation est parti
 * (faux sans lien) ; le lien reste à copier en dépannage.
 */
interface Invitation {
  created: boolean;
  user: ReturnType<typeof toUserView>;
  link: string | null;
  email_sent: boolean;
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
   * - Utilisateur client sans aucun Client (retiré du dernier) : il est rattaché, avec un lien ;
   * - déjà rattaché : 409 `user-already-in-client` ; Utilisateur agence : 409 `user-is-agency`.
   */
  async inviteToClient(clientId: number, input: InvitationInput, retried = false): Promise<Invitation> {
    const client = await this.db.client.findUnique({ where: { id: clientId }, select: { id: true } });
    if (!client) throw clientNotFound(clientId);

    const existing = await this.db.user.findFirst({
      where: { email: { equals: input.email, mode: "insensitive" } },
      select: { ...USER_VIEW, type: true, _count: { select: { ...USER_VIEW._count.select, clients: true } } },
    });
    if (existing) {
      if (existing.type === "AGENCY") {
        throw userIsAgency(`${existing.email} est un Utilisateur agence : il voit déjà tous les Clients`);
      }
      if (existing.disabled_at) throw userDisabled(existing.email);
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
      // sans autre Client, il n'avait plus aucun accès : il lui faut de quoi revenir
      const noLink = { link: null, email_sent: false };
      const sent = existing._count.clients === 0 ? toSentLink(await this.auth.issueMagicLink(existing, "invitation")) : noLink;
      return { created: false, user: toUserView(existing), ...sent };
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
    const sent = toSentLink(await this.auth.issueMagicLink(created, "invitation"));
    return { created: true, user: toUserView(created), ...sent };
  }

  /**
   * Remplace les droits d'un Utilisateur client sur un Site, c'est-à-dire ses surcharges ADD propres
   * à ce Site, par la liste donnée. On coche une Fonctionnalité ouverte sur le Site ; une surcharge
   * d'une Fonctionnalité fermée depuis (sans effet sous le plafond) reste si elle est dans la liste,
   * et part sinon, mais ne se redonne pas. Ne touche ni aux surcharges REMOVE, ni aux droits « pour
   * tous les Sites », ni aux Packs. Renvoie les surcharges ADD de l'Utilisateur sur ce Site, en slugs.
   */
  async setSiteRights(userId: number, siteId: number, slugs: string[]) {
    const user = await this.db.user.findUnique({ where: { id: userId }, select: { type: true } });
    if (!user) throw userNotFound(userId);
    if (user.type === "AGENCY") {
      throw userIsAgency("Les droits d'un Utilisateur agence ne se modifient pas : il a toutes les Fonctionnalités");
    }
    const site = await this.db.site.findUnique({
      where: { id: siteId },
      select: { client_id: true, features: { select: { feature: { select: { id: true, slug: true } } } } },
    });
    if (!site) throw siteNotFound(siteId);
    const member = await this.db.userClient.findUnique({
      where: { user_id_client_id: { user_id: userId, client_id: site.client_id } },
    });
    if (!member) throw userNotInClient(`L'Utilisateur ${userId} n'est pas rattaché au Client du Site ${siteId}`);

    // ouvertes sur le Site, ou déjà accordées (fermées depuis) ; une Fonctionnalité d'Administration
    // ou inconnue n'est jamais ouverte sur un Site
    const held = await this.db.userFeature.findMany({
      where: { user_id: userId, site_id: siteId, effect: "ADD" },
      select: { feature: { select: { id: true, slug: true } } },
    });
    const allowed = [...site.features, ...held].map((f) => f.feature);
    const refused = slugs.filter((slug) => !allowed.some((f) => f.slug === slug));
    if (refused.length > 0) {
      throw invalidUser(`features : non ouverte sur ce Site (${refused.join(", ")})`);
    }
    const chosen = slugs.map((slug) => allowed.find((f) => f.slug === slug)!);

    await this.db.$transaction([
      this.db.userFeature.deleteMany({ where: { user_id: userId, site_id: siteId, effect: "ADD" } }),
      this.db.userFeature.createMany({
        data: chosen.map((f) => ({ user_id: userId, feature_id: f.id, site_id: siteId, effect: "ADD" as const })),
        // une surcharge REMOVE de la même Fonctionnalité sur ce Site l'emporte : elle reste, sans ADD
        skipDuplicates: true,
      }),
    ]);

    const granted = await this.db.userFeature.findMany({
      where: { user_id: userId, site_id: siteId, effect: "ADD" },
      select: { feature: { select: { slug: true } } },
      orderBy: { feature: { slug: "asc" } },
    });
    return { site_id: siteId, features: granted.map((g) => g.feature.slug) };
  }

  /**
   * Retire un Utilisateur d'un Client. Partent avec le rattachement, dans la même transaction : ses
   * surcharges sur les Sites de ce Client, et ses connexions du Plugin WP sur ces Sites (révoquées :
   * une réinvitation les aurait rendues valides). Ses droits sur ses autres Clients ne bougent pas,
   * ni ses Packs (hors périmètre de l'Administration) ; retiré de son dernier Client, il garde son compte.
   */
  async removeFromClient(clientId: number, userId: number) {
    const client = await this.db.client.findUnique({ where: { id: clientId }, select: { id: true } });
    if (!client) throw clientNotFound(clientId);
    const user = await this.db.user.findUnique({ where: { id: userId }, select: { id: true } });
    if (!user) throw userNotFound(userId);

    await this.db.$transaction(async (tx) => {
      const { count } = await tx.userClient.deleteMany({ where: { user_id: userId, client_id: clientId } });
      if (count === 0) throw userNotInClient(`L'Utilisateur ${userId} n'est pas rattaché à ce Client`);
      const onClientSites = { user_id: userId, site: { client_id: clientId } };
      await tx.userFeature.deleteMany({ where: onClientSites });
      await tx.pluginAuthorization.updateMany({
        where: { ...onClientSites, revoked_at: null },
        data: { revoked_at: new Date() },
      });
    });
  }

  // --- Équipe agence -------------------------------------------------------

  /** Les Utilisateurs agence, triés par nom. */
  async listAgencyUsers() {
    const users = await this.db.user.findMany({
      where: { type: "AGENCY" },
      select: USER_VIEW,
      orderBy: { name: "asc" },
    });
    return users.map(toUserView);
  }

  /**
   * Invite un collègue dans l'équipe agence : l'Utilisateur agence est créé avec une surcharge ADD de
   * chaque Fonctionnalité pour tous les Sites, `admin.*` compris (comme celui du seed), et un lien de
   * première connexion. Un e-mail déjà pris, par qui que ce soit : 409 `user-email-taken`.
   */
  async inviteAgencyUser(input: InvitationInput) {
    const existing = await this.db.user.findFirst({
      where: { email: { equals: input.email, mode: "insensitive" } },
      select: { id: true },
    });
    if (existing) throw userEmailTaken(input.email);

    const features = await this.db.feature.findMany({ select: { id: true } });
    let created: UserRow;
    try {
      created = await this.db.user.create({
        data: {
          email: input.email,
          name: input.name,
          type: "AGENCY",
          features: { create: features.map((f) => ({ feature_id: f.id, site_id: null, effect: "ADD" as const })) },
        },
        select: USER_VIEW,
      });
    } catch (e) {
      if (isPrismaError(e, "P2002")) throw userEmailTaken(input.email); // invité en parallèle entre-temps
      throw e;
    }
    const sent = toSentLink(await this.auth.issueMagicLink(created, "invitation"));
    return { user: toUserView(created), ...sent };
  }

  /**
   * Un lien magique de connexion pour un Utilisateur, client ou agence : renvoyé depuis l'Administration,
   * par e-mail, et à copier en dépannage.
   */
  async sendMagicLink(userId: number) {
    const user = await this.findUser(userId);
    if (user.disabled_at) throw userDisabled(user.email);
    return toSentLink(await this.auth.issueMagicLink(user, "resend"));
  }

  // --- Désactivation -------------------------------------------------------

  /**
   * Désactive un Utilisateur, client ou agence, pour tous ses Clients. Dans la même transaction :
   * ses sessions et ses jetons du Plugin WP sont révoqués, ses liens magiques non utilisés expirent.
   * Ses rattachements, ses droits et ses Intégrations restent : la réactivation lui rend tout.
   * Déjà désactivé : rien ne change. Soi-même : 409 `user-is-self`.
   */
  async disableUser(actorId: number, userId: number) {
    if (actorId === userId) throw userIsSelf();
    await this.findUser(userId);
    const now = new Date();
    // l'UPDATE de l'Utilisateur en premier : il verrouille sa ligne, qu'un échange de code du Plugin WP
    // attend (s'il était déjà désactivé, rien n'est verrouillé, mais l'échange le voit désactivé)
    return this.db.$transaction(async (tx) => {
      await tx.user.updateMany({ where: { id: userId, disabled_at: null }, data: { disabled_at: now } });
      await tx.session.updateMany({ where: { user_id: userId, revoked_at: null }, data: { revoked_at: now } });
      await tx.pluginAuthorization.updateMany({ where: { user_id: userId, revoked_at: null }, data: { revoked_at: now } });
      await tx.loginToken.updateMany({ where: { user_id: userId, used_at: null, expires_at: { gt: now } }, data: { expires_at: now } });
      return toUserView(await tx.user.findUniqueOrThrow({ where: { id: userId }, select: USER_VIEW }));
    });
  }

  /** Réactive un Utilisateur : il peut de nouveau se connecter, et retrouve ses Clients et ses droits. */
  async enableUser(userId: number) {
    await this.findUser(userId);
    return toUserView(await this.db.user.update({ where: { id: userId }, data: { disabled_at: null }, select: USER_VIEW }));
  }

  private async findUser(userId: number) {
    const user = await this.db.user.findUnique({ where: { id: userId }, select: { id: true, email: true, name: true, disabled_at: true } });
    if (!user) throw userNotFound(userId);
    return user;
  }

  /** Lit le corps d'une modification de droits : `features`, la liste des slugs cochés. */
  parseSiteRights(body: unknown): string[] {
    const features = readSlugs(asFields(body).features, invalidUser);
    if (!features) throw invalidUser("features requis");
    return features;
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

/** Un lien magique produit pour l'Administration, tel que la réponse le montre : à copier, et son e-mail est-il parti ? */
function toSentLink({ link, emailSent }: { link: string; emailSent: boolean }) {
  return { link, email_sent: emailSent };
}

function userNotFound(id: number) {
  return new ProblemException(HttpStatus.NOT_FOUND, "user-not-found", "Utilisateur introuvable", `Utilisateur ${id} introuvable`);
}

function userNotInClient(detail: string) {
  return new ProblemException(HttpStatus.NOT_FOUND, "user-not-in-client", "Utilisateur non rattaché", detail);
}

function userEmailTaken(email: string) {
  return new ProblemException(HttpStatus.CONFLICT, "user-email-taken", "E-mail déjà pris", `${email} est déjà l'e-mail d'un Utilisateur`);
}

function userIsAgency(detail: string) {
  return new ProblemException(HttpStatus.CONFLICT, "user-is-agency", "Utilisateur agence", detail);
}

function userDisabled(email: string) {
  return new ProblemException(HttpStatus.CONFLICT, "user-disabled", "Utilisateur désactivé", `${email} est désactivé : le réactiver d'abord`);
}

function userIsSelf() {
  return new ProblemException(HttpStatus.CONFLICT, "user-is-self", "Pas soi-même", "On ne peut pas désactiver son propre accès");
}

function invalidUser(detail: string) {
  return new ProblemException(HttpStatus.BAD_REQUEST, "user-invalid-request", "Utilisateur invalide", detail);
}
