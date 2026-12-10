import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from "react";
import { NavLink } from "react-router";
import { API } from "../api.ts";
import { Icon } from "../Layout.tsx";

// Commun aux pages de l'Administration (Clients, fiche Client, Agence) : appels à l'API, en-tête,
// panneau latéral, formulaires et petits éléments d'affichage.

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

export type Feature = { slug: string; name: string };
export type Site = {
  id: number;
  domain: string;
  name: string;
  description: string | null;
  features: string[];
};
/** Les surcharges ADD d'un Utilisateur sur un Site (ses « exceptions »). */
export type SiteRights = { site_id: number; features: string[] };
export type ClientUser = UserSummary & { rights: SiteRights[] };
export type Client = {
  id: number;
  name: string;
  contact_name: string | null;
  contact_email: string | null;
  contact_phone: string | null;
  address: string | null;
  siret: string | null;
  created_at: string;
  sites: Site[];
  users: ClientUser[];
};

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
  "user-is-agency": "C'est un Utilisateur agence : il voit déjà tous les Clients.",
  "user-not-found": "Cet Utilisateur n'existe plus : rechargez la page.",
  "user-not-in-client": "Cet Utilisateur n'est plus rattaché à ce Client : rechargez la page.",
  "user-email-taken": "Cet e-mail est déjà celui d'un Utilisateur, client ou agence.",
  "user-disabled": "Cet Utilisateur est désactivé : réactivez-le d'abord.",
  "user-is-self": "Vous ne pouvez pas désactiver votre propre accès.",
};

export type Result<T> = { data: T } | { error: string };

/** Appel à l'API avec le cookie de session ; sans session, retour à la connexion puis ici. */
export async function api<T>(path: string, init: RequestInit = {}): Promise<Result<T>> {
  try {
    const res = await fetch(`${API}${path}`, { credentials: "include", ...init });
    if (res.status === 401) {
      window.location.replace(
        `/connexion?returnTo=${encodeURIComponent(window.location.pathname + window.location.search)}`,
      );
      return { error: "" };
    }
    if (!res.ok) {
      const body = await res.json().catch(() => null);
      return { error: MESSAGES[body?.type] ?? body?.detail ?? `Erreur ${res.status}` };
    }
    return { data: res.status === 204 ? (undefined as T) : await res.json() };
  } catch {
    return { error: "Manager Digital injoignable : réessayez dans un instant." };
  }
}

export const sendJson = (method: string, body: unknown): RequestInit => ({
  method,
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(body),
});

// --- Mise en forme ------------------------------------------------------------

/** Les modules, d'après le préfixe des Fonctionnalités : social.publish → social → Réseaux sociaux. */
const MODULE_NAMES: Record<string, string> = {
  social: "Réseaux sociaux",
  reviews: "Avis clients",
  analytics: "Statistiques",
  ads: "Campagnes",
  comments: "Commentaires",
  ai_summary: "Synthèses IA",
};
export const moduleOf = (slug: string) => slug.split(".")[0];
export const moduleName = (module: string) => MODULE_NAMES[module] ?? module;
/** Les modules ouverts sur au moins un Site du Client. */
export const clientModules = (client: Client) =>
  [...new Set(client.sites.flatMap((s) => s.features.map(moduleOf)))].sort();

export const initials = (name: string) => {
  const words = name.split(/[\s@.'-]+/).filter(Boolean);
  return ((words[0]?.[0] ?? "") + (words[1]?.[0] ?? "")).toUpperCase();
};
export const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" });
/** 81234567800021 → 812 345 678 00021 */
export const formatSiret = (siret: string) => siret.replace(/^(\d{3})(\d{3})(\d{3})(\d{5})$/, "$1 $2 $3 $4");
export const plural = (n: number, word: string) => `${n} ${word}${n > 1 ? "s" : ""}`;

// --- Classes communes ---------------------------------------------------------

export const pageClass = "flex max-w-[1240px] flex-col gap-5 px-4 pb-12 pt-7 md:px-9";
export const cardClass = "rounded-xl border border-line bg-white";
const button =
  "inline-flex cursor-pointer items-center justify-center gap-2 rounded-[10px] font-sans no-underline disabled:cursor-not-allowed disabled:opacity-50";
export const btnPrimary = `${button} min-h-11 border-0 bg-primary px-[18px] text-[14px] font-semibold text-white hover:bg-primary-strong`;
export const btnSecondary = `${button} min-h-10 border border-field bg-white px-3.5 text-[14px] font-medium text-ink hover:bg-page`;
export const btnDanger = `${button} min-h-10 border border-danger-line bg-white px-3.5 text-[14px] font-semibold text-danger hover:bg-danger-soft`;
export const btnSmall = "!min-h-9 !rounded-lg !px-3 !text-[13px]";
export const iconButton =
  "inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg border-0 bg-transparent text-muted hover:bg-page hover:text-ink";
export const inputClass =
  "min-h-10 w-full rounded-lg border border-field bg-white px-3 font-sans text-[14px] text-ink outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 aria-[invalid=true]:border-danger disabled:bg-page disabled:text-muted";
export const thClass = "border-b border-line px-4 py-3 text-left text-xs font-semibold uppercase tracking-[.04em] text-muted first:pl-5 last:pr-5";
export const tdClass = "border-b border-line-soft px-4 py-3.5 align-middle first:pl-5 last:pr-5";

export const DOTS = "M5 12h.01M12 12h.01M19 12h.01"; // « ⋯ » (trait épais)

// --- Éléments communs ---------------------------------------------------------

/** L'en-tête des pages de l'Administration : titre, action principale, onglets. */
export function AdminHeader({ action, clientCount }: { action?: ReactNode; clientCount?: number }) {
  const tab = ({ isActive }: { isActive: boolean }) =>
    `-mb-px flex min-h-11 items-center gap-1.5 border-b-2 py-2.5 no-underline ${
      isActive ? "border-primary font-semibold text-primary-strong" : "border-transparent text-muted hover:text-ink"
    }`;
  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="text-[13px] text-muted">Espace agence</div>
          <h1 className="mb-0 mt-1 text-[26px] font-bold tracking-[-.01em]">Administration</h1>
        </div>
        {action}
      </div>
      <nav aria-label="Administration" className="flex flex-wrap gap-x-6 border-b border-line">
        <NavLink to="/administration/clients" className={tab}>
          Clients
          {clientCount !== undefined && <span className="text-xs font-medium text-muted">{clientCount}</span>}
        </NavLink>
        <NavLink to="/administration/agence" className={tab}>
          Équipe agence
        </NavLink>
        <span className="flex min-h-11 items-center gap-1.5 py-2.5 text-muted">
          Rôles et modules <span className="text-[11px]">Bientôt</span>
        </span>
      </nav>
    </>
  );
}

export function Notice({ tone = "error", children }: { tone?: "error" | "ok"; children: ReactNode }) {
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={`rounded-[10px] border px-4 py-3 ${
        tone === "error" ? "border-danger-line bg-danger-soft text-danger-strong" : "border-transparent bg-success-soft text-success"
      }`}
    >
      {children}
    </div>
  );
}

/** Message de confirmation, en bas à droite, qui disparaît seul. */
export function Toast({ message, onDone }: { message: string | null; onDone: () => void }) {
  const done = useRef(onDone);
  done.current = onDone;
  // le délai ne repart que pour un nouveau message, pas à chaque rendu de la page
  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => done.current(), 4000);
    return () => clearTimeout(timer);
  }, [message]);
  if (!message) return null;
  return (
    <div role="status" className="fixed bottom-6 right-6 z-50 max-w-sm rounded-[10px] bg-ink px-4 py-3 text-white shadow-lg">
      {message}
    </div>
  );
}

const PILLS = {
  neutral: "bg-line-soft text-nav",
  primary: "bg-primary-soft text-primary-strong",
  success: "bg-success-soft text-success",
  danger: "bg-danger-soft text-danger",
};
export function Pill({ tone = "neutral", children }: { tone?: keyof typeof PILLS; children: ReactNode }) {
  return (
    <span className={`inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ${PILLS[tone]}`}>{children}</span>
  );
}

export function Avatar({ name, round }: { name: string; round?: boolean }) {
  return (
    <div
      className={`flex h-[34px] w-[34px] shrink-0 items-center justify-center text-xs font-semibold ${
        round ? "rounded-full bg-line-soft text-nav" : "rounded-lg bg-primary-soft text-primary-strong"
      }`}
    >
      {initials(name)}
    </div>
  );
}

/** Comment l'Utilisateur se connecte : SSO déjà relié, ou lien e-mail en attendant. */
export function ConnectionPill({ user }: { user: UserSummary }) {
  return user.sso_linked ? <Pill tone="primary">SSO relié</Pill> : <Pill>Lien e-mail</Pill>;
}

/** L'état d'un Utilisateur : désactivé, ou s'est-il déjà connecté ? */
export function UserStatus({ user }: { user: UserSummary }) {
  if (user.disabled_at) return <Pill tone="danger">Désactivé</Pill>;
  return user.has_logged_in ? <Pill tone="success">Déjà connecté</Pill> : <Pill>Jamais connecté</Pill>;
}

/** Un champ : libellé au-dessus, aide ou erreur en dessous. */
export function Field(props: { label: string; required?: boolean; hint?: string; error?: string | null; children: ReactNode; className?: string }) {
  return (
    <label className={`flex flex-col gap-1.5 ${props.className ?? ""}`}>
      <span className="text-[13px] font-medium">
        {props.label}
        {props.required && <span className="text-danger"> *</span>}
      </span>
      {props.children}
      {props.error ? (
        <span className="text-xs text-danger">{props.error}</span>
      ) : (
        props.hint && <span className="text-xs text-muted">{props.hint}</span>
      )}
    </label>
  );
}

export const SectionTitle = ({ children }: { children: ReactNode }) => (
  <div className="text-xs font-semibold uppercase tracking-[.05em] text-muted">{children}</div>
);

/**
 * Un panneau latéral (ou, avec `center`, une boîte de confirmation) : `<dialog>` natif ouvert par
 * `showModal()` : fond assombri, focus gardé dedans, fermeture par Échap, par la croix ou par un clic
 * sur le fond. Toutes passent par l'événement `close`.
 */
export function Panel(props: { title: ReactNode; onClose: () => void; children: ReactNode; footer?: ReactNode; center?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  // le clic ne ferme que s'il a commencé sur le fond : une sélection de texte qui déborde ne ferme pas
  const pressedOnBackdrop = useRef(false);

  useEffect(() => {
    if (!ref.current?.open) ref.current?.showModal(); // le mode strict monte deux fois
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onClose={props.onClose}
      onMouseDown={(e) => {
        pressedOnBackdrop.current = e.target === e.currentTarget;
      }}
      onClick={(e) => {
        if (pressedOnBackdrop.current && e.target === e.currentTarget) ref.current?.close();
      }}
      className={`flex-col border-0 bg-white p-0 font-sans text-[14px] leading-[1.45] text-ink backdrop:bg-[rgb(16_24_40/0.35)] open:flex ${
        props.center
          ? "m-auto max-h-[calc(100dvh-2rem)] w-[min(480px,calc(100vw-2rem))] rounded-xl"
          : "my-0 ml-auto mr-0 h-dvh max-h-none w-[460px] max-w-full border-l border-line"
      }`}
    >
      <div className="flex items-center justify-between gap-3 border-b border-line px-6 py-5">
        <h2 id={titleId} className="m-0 min-w-0 text-lg font-semibold">
          {props.title}
        </h2>
        <button type="button" aria-label="Fermer" onClick={() => ref.current?.close()} className={iconButton}>
          <Icon d="M6 6l12 12M18 6L6 18" />
        </button>
      </div>
      <div className="flex flex-1 flex-col gap-[18px] overflow-y-auto px-6 py-[22px]">{props.children}</div>
      {props.footer && <div className="flex flex-wrap justify-end gap-2.5 border-t border-line px-6 py-4">{props.footer}</div>}
    </dialog>
  );
}

// --- Formulaires ----------------------------------------------------------------

export const EMPTY_CLIENT = { name: "", contactName: "", contactEmail: "", contactPhone: "", address: "", siret: "" };
export type ClientFormValues = typeof EMPTY_CLIENT;
export const toClientForm = (c: Client): ClientFormValues => ({
  name: c.name,
  contactName: c.contact_name ?? "",
  contactEmail: c.contact_email ?? "",
  contactPhone: c.contact_phone ?? "",
  address: c.address ?? "",
  siret: c.siret ?? "",
});

const siretError = (siret: string) => {
  const digits = siret.replace(/\s/g, "");
  return digits && !/^\d{14}$/.test(digits) ? "Le SIRET compte 14 chiffres." : null;
};

/**
 * Le formulaire d'un Client, en création comme en modification. Ses boutons sont dans le pied du
 * panneau : ils le visent par son `id`.
 */
export function ClientForm(props: { id: string; values: ClientFormValues; onChange: (v: ClientFormValues) => void; onSubmit: () => void; creating?: boolean }) {
  const { values } = props;
  const [siretTouched, setSiretTouched] = useState(false);
  const siretMessage = siretTouched ? siretError(values.siret) : null;
  const field = (key: keyof ClientFormValues) => ({
    value: values[key],
    onChange: (e: { target: { value: string } }) => props.onChange({ ...values, [key]: e.target.value }),
    className: inputClass,
  });
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (siretError(values.siret)) return setSiretTouched(true);
    props.onSubmit();
  };

  return (
    <form id={props.id} onSubmit={submit} className="flex flex-col gap-[18px]">
      <SectionTitle>Entreprise</SectionTitle>
      <Field label="Raison sociale" required>
        <input type="text" required autoFocus {...field("name")} />
      </Field>
      <Field label="SIRET" hint="14 chiffres, espaces acceptés." error={siretMessage}>
        <input
          type="text"
          inputMode="numeric"
          placeholder="14 chiffres"
          aria-invalid={!!siretMessage}
          onBlur={() => setSiretTouched(true)}
          {...field("siret")}
        />
      </Field>
      <Field label="Adresse">
        <textarea rows={2} {...field("address")} className={`${inputClass} resize-y py-2.5`} />
      </Field>
      <div className="mt-1.5">
        <SectionTitle>Contact principal</SectionTitle>
      </div>
      <Field label="Nom du contact">
        <input type="text" {...field("contactName")} />
      </Field>
      <div className="flex flex-wrap gap-3">
        <Field label="E-mail" className="flex-[1_1_180px]">
          <input type="email" {...field("contactEmail")} />
        </Field>
        <Field label="Téléphone" className="flex-[1_1_140px]">
          <input type="tel" {...field("contactPhone")} />
        </Field>
      </div>
      {props.creating && (
        <label className="flex items-start gap-2.5 rounded-lg bg-page p-3 text-[13px] text-muted">
          <input type="checkbox" disabled className="mt-0.5 h-4 w-4" />
          <span>
            Envoyer un lien de connexion au contact une fois le premier site créé{" "}
            <span className="text-[11px] font-medium">(bientôt)</span>
          </span>
        </label>
      )}
    </form>
  );
}

/** L'invitation d'une personne : son e-mail, celui de son compte auth.eness pour que le SSO la reconnaisse (ADR 0003), et son nom. */
export function InvitationForm(props: { id: string; values: InvitationValues; onChange: (values: InvitationValues) => void; onSubmit: () => void }) {
  const { values, onChange } = props;
  return (
    <form
      id={props.id}
      className="flex flex-col gap-[18px]"
      onSubmit={(e) => {
        e.preventDefault();
        props.onSubmit();
      }}
    >
      <Field label="E-mail" required hint="L'e-mail de son compte auth.eness.">
        <input type="email" required autoFocus className={inputClass} value={values.email} onChange={(e) => onChange({ ...values, email: e.target.value })} />
      </Field>
      <Field label="Nom" required>
        <input type="text" required className={inputClass} value={values.name} onChange={(e) => onChange({ ...values, name: e.target.value })} />
      </Field>
    </form>
  );
}

/** Une suppression à confirmer en retapant un mot (vérifié ici seulement : l'API ne le reçoit pas). */
export function ConfirmDelete(props: {
  title: string;
  warning: ReactNode;
  word: string;
  onConfirm: () => void;
  onClose: () => void;
  error: string | null;
}) {
  const [value, setValue] = useState("");
  const formId = useId();
  return (
    <Panel
      center
      title={props.title}
      onClose={props.onClose}
      footer={
        <>
          <button type="button" className={btnSecondary} onClick={props.onClose}>
            Annuler
          </button>
          <button type="submit" form={formId} className={btnDanger} disabled={value.trim() !== props.word}>
            Supprimer définitivement
          </button>
        </>
      }
    >
      {props.error && <Notice>{props.error}</Notice>}
      <div className="text-nav">{props.warning}</div>
      <form
        id={formId}
        onSubmit={(e) => {
          e.preventDefault();
          if (value.trim() === props.word) props.onConfirm();
        }}
      >
        <Field label={`Pour confirmer, tapez « ${props.word} »`}>
          <input type="text" autoFocus autoComplete="off" className={inputClass} value={value} onChange={(e) => setValue(e.target.value)} />
        </Field>
      </form>
    </Panel>
  );
}

// --- Liens de connexion ---------------------------------------------------------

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
    <div className="flex flex-col gap-2.5">
      <Notice tone={sent.email_sent ? "ok" : "error"}>
        {intro}{" "}
        {sent.email_sent
          ? `Un e-mail a été envoyé à ${email} ; ce lien sert en dépannage.`
          : `L'e-mail n'est pas parti : transmettez ce lien à ${email} vous-même.`}{" "}
        Il est valable 7 jours et ne sert qu'une fois.
      </Notice>
      <CopyLink link={sent.link} />
    </div>
  );
}

function CopyLink({ link }: { link: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="flex gap-2">
      <input type="text" readOnly aria-label="Lien de connexion" value={link} onFocus={(e) => e.target.select()} className={`${inputClass} min-w-0 flex-1 text-muted`} />
      <button type="button" className={btnSecondary} onClick={() => navigator.clipboard.writeText(link).then(() => setCopied(true))}>
        {copied ? "Copié" : "Copier"}
      </button>
    </div>
  );
}

/**
 * Désactiver un Utilisateur (confirmé sur place : il est déconnecté partout, ses droits restent),
 * ou le réactiver. `onDone` reçoit l'Utilisateur à jour.
 */
export function DisableButtons(props: { user: UserSummary; onDone: (user: UserSummary) => void; onError: (message: string) => void }) {
  const [confirming, setConfirming] = useState(false);

  async function send(action: "disable" | "enable") {
    const r = await api<UserSummary>(`/admin/users/${props.user.id}/${action}`, { method: "POST" });
    setConfirming(false);
    if ("error" in r) props.onError(r.error);
    else props.onDone(r.data);
  }

  if (props.user.disabled_at) {
    return (
      <button type="button" className={btnSecondary} onClick={() => send("enable")}>
        Réactiver
      </button>
    );
  }
  if (!confirming) {
    return (
      <button type="button" className={btnDanger} onClick={() => setConfirming(true)}>
        Désactiver
      </button>
    );
  }
  return (
    <>
      <button type="button" className={btnSecondary} onClick={() => setConfirming(false)}>
        Annuler
      </button>
      <button type="button" className={btnDanger} onClick={() => send("disable")}>
        Confirmer la désactivation
      </button>
    </>
  );
}
