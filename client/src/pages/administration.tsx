import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { NavLink } from "react-router";
import { API } from "../api.ts";

// Commun aux pages de l'Administration (Clients, Agence) : appels à l'API, modale, invitation.

/** Ce que l'Administration montre d'un Utilisateur, client ou agence. */
export type UserSummary = {
  id: number;
  email: string;
  name: string | null;
  sso_linked: boolean;
  has_logged_in: boolean;
  disabled_at: string | null; // désactivé par l'agence : plus aucune connexion
};
export type InvitationValues = { email: string; name: string };

// les erreurs de l'API, d'après leur `type` stable ; à défaut, le `detail` renvoyé par l'API
// (`client-has-sites` et `site-domain-taken` passent par leur `detail`, qui donne le nombre de Sites
// ou le Client qui possède déjà le domaine)
const MESSAGES: Record<string, string> = {
  "agency-only": "L'Administration est réservée à l'agence.",
  "client-name-taken": "Un Client porte déjà ce nom.",
  "client-siret-taken": "Ce SIRET appartient déjà à un autre Client.",
  "client-not-found": "Ce Client n'existe plus : rechargez la page.",
  "site-not-found": "Ce Site n'existe plus : rechargez la page.",
  "user-already-in-client": "Cette personne est déjà rattachée à ce Client.",
  "user-is-agency":
    "C'est un Utilisateur agence : il voit déjà tous les Clients.",
  "user-not-found": "Cet Utilisateur n'existe plus : rechargez la page.",
  "user-not-in-client":
    "Cet Utilisateur n'est plus rattaché à ce Client : rechargez la page.",
  "user-email-taken":
    "Cet e-mail est déjà celui d'un Utilisateur, client ou agence.",
  "user-disabled": "Cet Utilisateur est désactivé : réactivez-le d'abord.",
  "user-is-self": "Vous ne pouvez pas désactiver votre propre accès.",
};

/** L'en-tête des pages de l'Administration : retour à l'accueil, titre, et passage d'une page à l'autre. */
export function AdminNav() {
  return (
    <>
      <a href="/" className="rs-back">
        ← Accueil
      </a>
      <h1>Administration</h1>
      <nav className="rs-tabs">
        <NavLink to="/administration/clients">Clients</NavLink>
        <NavLink to="/administration/agence">Agence</NavLink>
      </nav>
    </>
  );
}

export type Result<T> = { data: T } | { error: string };

/** Appel à l'API avec le cookie de session ; sans session, retour à la connexion puis ici. */
export async function api<T>(
  path: string,
  init: RequestInit = {},
): Promise<Result<T>> {
  try {
    const res = await fetch(`${API}${path}`, {
      credentials: "include",
      ...init,
    });
    if (res.status === 401) {
      window.location.replace(
        `/connexion?returnTo=${encodeURIComponent(window.location.pathname + window.location.search)}`,
      );
      return { error: "" };
    }
    if (!res.ok) {
      const body = await res.json().catch(() => null);
      return {
        error: MESSAGES[body?.type] ?? body?.detail ?? `Erreur ${res.status}`,
      };
    }
    return { data: res.status === 204 ? (undefined as T) : await res.json() };
  } catch {
    return {
      error: "Manager Digital injoignable : réessayez dans un instant.",
    };
  }
}

export const sendJson = (method: string, body: unknown): RequestInit => ({
  method,
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(body),
});

/** L'invitation d'une personne : son e-mail, celui de son compte auth.eness pour que le SSO la reconnaisse (ADR 0003), et son nom. */
export function InvitationForm(props: {
  values: InvitationValues;
  onChange: (values: InvitationValues) => void;
  onSubmit: () => void;
  onCancel: () => void;
}) {
  const { values, onChange } = props;
  return (
    <form
      className="rs-form"
      onSubmit={(e) => {
        e.preventDefault();
        props.onSubmit();
      }}
    >
      <label>
        E-mail *
        <input
          type="email"
          required
          autoFocus
          value={values.email}
          onChange={(e) => onChange({ ...values, email: e.target.value })}
        />
        <span className="rs-hint">L'e-mail de son compte auth.eness</span>
      </label>
      <label>
        Nom *
        <input
          type="text"
          required
          value={values.name}
          onChange={(e) => onChange({ ...values, name: e.target.value })}
        />
      </label>
      <div className="rs-actions">
        <button type="button" onClick={props.onCancel}>
          Annuler
        </button>
        <button type="submit" className="rs-primary">
          Inviter
        </button>
      </div>
    </form>
  );
}

/** Un lien magique produit par l'Administration (invitation, renvoi), et son e-mail est-il parti ? */
export interface SentLink {
  link: string;
  email_sent: boolean;
}

/**
 * Après une invitation ou un renvoi : l'e-mail est parti, et le lien reste à copier en dépannage ;
 * ou l'envoi a échoué, et le lien est à transmettre soi-même.
 */
export function SentLinkNotice({ intro, email, sent }: { intro: string; email: string; sent: SentLink }) {
  return (
    <>
      <p className={`rs-notice ${sent.email_sent ? "rs-notice-ok" : "rs-notice-error"}`}>
        {intro}{" "}
        {sent.email_sent
          ? `Un e-mail a été envoyé à ${email} ; ce lien sert en dépannage.`
          : `L'e-mail n'est pas parti : transmettez ce lien à ${email} vous-même.`}{" "}
        Il est valable 7 jours et ne sert qu'une fois.
      </p>
      <CopyLink link={sent.link} />
    </>
  );
}

/** Un lien de connexion à copier. */
function CopyLink({ link }: { link: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="rs-copy">
      <input type="text" readOnly value={link} onFocus={(e) => e.target.select()} />
      <button
        type="button"
        onClick={() =>
          navigator.clipboard.writeText(link).then(() => setCopied(true))
        }
      >
        {copied ? "Copié" : "Copier"}
      </button>
    </div>
  );
}

/** L'état d'un Utilisateur : désactivé, s'est-il déjà connecté, son SSO est-il relié ? */
export function UserStatus({ user }: { user: UserSummary }) {
  return (
    <span>
      {user.disabled_at ? (
        <span className="rs-tag rs-tag-warn">Désactivé</span>
      ) : user.has_logged_in ? (
        <span className="rs-tag">S'est déjà connecté</span>
      ) : (
        <span className="rs-tag rs-tag-warn">Jamais connecté</span>
      )}
      {user.sso_linked && <span className="rs-tag rs-tag-ok">SSO relié</span>}
    </span>
  );
}

/**
 * Désactiver un Utilisateur (confirmé sur place : il est déconnecté partout, ses droits restent),
 * ou le réactiver. `onDone` reçoit l'Utilisateur à jour.
 */
export function DisableButtons(props: {
  user: UserSummary;
  onDone: (user: UserSummary) => void;
  onError: (message: string) => void;
}) {
  const [confirming, setConfirming] = useState(false);

  async function send(action: "disable" | "enable") {
    const r = await api<UserSummary>(`/admin/users/${props.user.id}/${action}`, { method: "POST" });
    setConfirming(false);
    if ("error" in r) props.onError(r.error);
    else props.onDone(r.data);
  }

  if (props.user.disabled_at) {
    return (
      <button type="button" onClick={() => send("enable")}>
        Réactiver
      </button>
    );
  }
  if (!confirming) {
    return (
      <button type="button" className="rs-danger" onClick={() => setConfirming(true)}>
        Désactiver
      </button>
    );
  }
  return (
    <>
      <button type="button" onClick={() => setConfirming(false)}>
        Annuler
      </button>
      <button type="button" className="rs-danger" onClick={() => send("disable")}>
        Confirmer la désactivation
      </button>
    </>
  );
}

/**
 * Une modale native (`<dialog>` ouvert par `showModal()`) : fond assombri, focus gardé dedans,
 * fermeture par Échap, par « Fermer » ou par un clic sur le fond. Toutes passent par l'événement
 * `close`, qui rend le focus à l'élément d'origine.
 */
export function Modal(props: {
  title: ReactNode;
  onClose: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  // le clic ne ferme que s'il a commencé sur le fond : une sélection de texte qui déborde du cadre ne ferme pas
  const pressedOnBackdrop = useRef(false);

  useEffect(() => {
    if (!ref.current?.open) ref.current?.showModal(); // le mode strict monte deux fois
  }, []);

  return (
    <dialog
      ref={ref}
      className="rs-modal"
      aria-labelledby={titleId}
      onClose={props.onClose}
      onMouseDown={(e) => {
        pressedOnBackdrop.current = e.target === e.currentTarget;
      }}
      onClick={(e) => {
        if (pressedOnBackdrop.current && e.target === e.currentTarget)
          ref.current?.close();
      }}
    >
      <div className="rs-modal-body">
        <div className="rs-card-head">
          <h2 id={titleId}>{props.title}</h2>
          <button type="button" onClick={() => ref.current?.close()}>
            Fermer
          </button>
        </div>
        {props.children}
      </div>
    </dialog>
  );
}
