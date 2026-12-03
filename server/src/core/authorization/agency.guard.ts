import { CanActivate, ExecutionContext, HttpStatus, Injectable } from "@nestjs/common";
import type { Request } from "express";
import type { AuthenticatedUser } from "../auth/auth.service";
import { ProblemException } from "../common/problems/problem.exception";

/**
 * Réserve un contrôleur (ou une route) aux Utilisateurs agence, quelle que soit leur méthode
 * de connexion (SSO ou lien magique). S'exécute après la garde globale de session, qui a
 * déjà rangé l'utilisateur sur la requête.
 */
@Injectable()
export class AgencyGuard implements CanActivate {
  canActivate(ctx: ExecutionContext) {
    const { user } = ctx.switchToHttp().getRequest<Request & { user: AuthenticatedUser }>();
    if (user?.type !== "AGENCY") {
      throw new ProblemException(
        HttpStatus.FORBIDDEN,
        "agency-only",
        "Réservé à l'agence",
        "Cette action est réservée aux Utilisateurs agence",
      );
    }
    return true;
  }
}
