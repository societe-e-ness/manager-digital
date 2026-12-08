import {
  useEffect,
  useId,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import { API } from "../api.ts";

type Feature = { slug: string; name: string };
type Site = {
  id: number;
  domain: string;
  name: string;
  description: string | null;
  features: string[];
};
type Client = {
  id: number;
  name: string;
  contact_name: string | null;
  contact_email: string | null;
  contact_phone: string | null;
  address: string | null;
  siret: string | null;
  sites: Site[];
  users: User[];
};
type User = {
  id: number;
  email: string;
  name: string | null;
  sso_linked: boolean;
  has_logged_in: boolean;
  /** Une entrée par Site du Client : les Fonctionnalités cochées pour cet Utilisateur. */
  rights: SiteRights[];
};
type SiteRights = { site_id: number; features: string[] };
type InvitationValues = { email: string; name: string };

const EMPTY_FORM = {
  name: "",
  contactName: "",
  contactEmail: "",
  contactPhone: "",
  address: "",
  siret: "",
};
type ClientFormValues = typeof EMPTY_FORM;

const toForm = (c: Client): ClientFormValues => ({
  name: c.name,
  contactName: c.contact_name ?? "",
  contactEmail: c.contact_email ?? "",
  contactPhone: c.contact_phone ?? "",
  address: c.address ?? "",
  siret: c.siret ?? "",
});

type SiteFormValues = {
  domain: string;
  name: string;
  description: string;
  features: string[];
};

/** Un nouveau Site : les Fonctionnalités social.* sont pré-cochées. */
const newSiteForm = (features: Feature[]): SiteFormValues => ({
  domain: "",
  name: "",
  description: "",
  features: features
    .filter((f) => f.slug.startsWith("social."))
    .map((f) => f.slug),
});

const toSiteForm = (s: Site): SiteFormValues => ({
  domain: s.domain,
  name: s.name,
  description: s.description ?? "",
  features: s.features,
});

/** Le mot à taper pour supprimer un Client : « Boulangerie Martin » → boulangerie-martin. */
const confirmationWord = (name: string) =>
  name.trim().toLocaleLowerCase("fr").replace(/\s+/g, "-");

/** Le mot à taper pour supprimer un Site : dev2.eness-dev.com → dev2-eness-dev-com. */
const siteConfirmationWord = (domain: string) => domain.replace(/\./g, "-");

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
};

type Result<T> = { data: T } | { error: string };

/** L'action ouverte sur un Client (`id`) : dans sa carte, son formulaire ou la confirmation de suppression… */
type ClientAction =
  | { id: number; kind: "edit"; values: ClientFormValues }
  | { id: number; kind: "delete"; word: string };

/** … ou, dans la modale, l'ajout d'un Site, sa consultation, sa modification ou sa suppression. */
type SiteAction =
  | { id: number; kind: "add-site"; values: SiteFormValues }
  | { id: number; kind: "view-site"; site: Site }
  | { id: number; kind: "edit-site"; site: Site; values: SiteFormValues }
  | { id: number; kind: "delete-site"; site: Site; word: string };

/** … ou, dans la modale, l'invitation d'un Utilisateur (puis son lien à copier), sa consultation ou son retrait du Client. */
type UserAction =
  | { id: number; kind: "invite-user"; values: InvitationValues }
  | { id: number; kind: "invited-user"; user: User; link: string | null }
  | { id: number; kind: "view-user"; user: User; link?: string } // `link` : après « Renvoyer le lien »
  | { id: number; kind: "remove-user"; user: User };

type ModalAction = SiteAction | UserAction;
type Action = ClientAction | ModalAction;

const isModalAction = (a: Action): a is ModalAction =>
  a.kind.endsWith("-site") || a.kind.endsWith("-user");
const isUserAction = (a: ModalAction): a is UserAction =>
  a.kind.endsWith("-user");

/** Appel à l'API avec le cookie de session ; sans session, retour à la connexion puis ici. */
async function api<T>(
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

const sendJson = (method: string, body: unknown): RequestInit => ({
  method,
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(body),
});

/** Le formulaire d'un Client, en création comme en modification. */
function ClientForm(props: {
  values: ClientFormValues;
  onChange: (values: ClientFormValues) => void;
  onSubmit: () => void;
  submitLabel: string;
  onCancel?: () => void;
}) {
  const field = (key: keyof ClientFormValues) => ({
    value: props.values[key],
    onChange: (e: { target: { value: string } }) =>
      props.onChange({ ...props.values, [key]: e.target.value }),
  });
  const submit = (e: FormEvent) => {
    e.preventDefault();
    props.onSubmit();
  };

  return (
    <form className="rs-form" onSubmit={submit}>
      <label className="rs-wide">
        Nom *
        <input type="text" required {...field("name")} />
      </label>
      <label>
        Contact
        <input type="text" {...field("contactName")} />
      </label>
      <label>
        E-mail du contact
        <input type="email" {...field("contactEmail")} />
      </label>
      <label>
        Téléphone du contact
        <input type="tel" {...field("contactPhone")} />
      </label>
      <label>
        SIRET
        <input
          type="text"
          inputMode="numeric"
          placeholder="14 chiffres"
          {...field("siret")}
        />
      </label>
      <label className="rs-wide">
        Adresse
        <textarea {...field("address")} />
      </label>
      <div className="rs-actions">
        {props.onCancel && (
          <button type="button" onClick={props.onCancel}>
            Annuler
          </button>
        )}
        <button type="submit" className="rs-primary">
          {props.submitLabel}
        </button>
      </div>
    </form>
  );
}

/**
 * Le formulaire d'un Site : domaine (une URL collée est acceptée), nom, description, Fonctionnalités.
 * En modification, le domaine est affiché grisé : il ne se modifie pas.
 */
function SiteForm(props: {
  values: SiteFormValues;
  features: Feature[];
  onChange: (values: SiteFormValues) => void;
  onSubmit: () => void;
  onCancel: () => void;
  submitLabel: string;
  domainLocked?: boolean;
}) {
  const { values, onChange } = props;
  const toggle = (slug: string, checked: boolean) =>
    onChange({
      ...values,
      features: checked
        ? [...values.features, slug]
        : values.features.filter((s) => s !== slug),
    });

  return (
    <form
      className="rs-form"
      onSubmit={(e) => {
        e.preventDefault();
        props.onSubmit();
      }}
    >
      <label>
        Domaine *
        <input
          type="text"
          required
          disabled={props.domainLocked}
          placeholder="exemple.fr"
          value={values.domain}
          onChange={(e) => onChange({ ...values, domain: e.target.value })}
        />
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
      <label className="rs-wide">
        Description
        <textarea
          maxLength={1000}
          value={values.description}
          onChange={(e) => onChange({ ...values, description: e.target.value })}
        />
      </label>
      <fieldset className="rs-checks">
        <legend>Fonctionnalités du Site</legend>
        {props.features.map((f) => (
          <label key={f.slug}>
            <input
              type="checkbox"
              checked={values.features.includes(f.slug)}
              onChange={(e) => toggle(f.slug, e.target.checked)}
            />
            {f.name}
          </label>
        ))}
      </fieldset>
      <div className="rs-actions">
        <button type="button" onClick={props.onCancel}>
          Annuler
        </button>
        <button type="submit" className="rs-primary">
          {props.submitLabel}
        </button>
      </div>
    </form>
  );
}

/** L'invitation d'une personne : son e-mail, celui de son compte auth.eness pour que le SSO la reconnaisse (ADR 0003), et son nom. */
function InvitationForm(props: {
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

/** Un lien de connexion à transmettre soi-même, tant que les e-mails ne partent pas. */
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

/**
 * Les droits d'un Utilisateur client, Site par Site : on ne coche que les Fonctionnalités ouvertes sur
 * le Site. Une Fonctionnalité fermée depuis, mais encore accordée, reste cochée avec la mention : sa
 * surcharge est sans effet tant que le Site ne la rouvre pas ; on peut la décocher, pas la redonner.
 * Seuls les Sites modifiés sont envoyés.
 */
function RightsForm(props: {
  sites: Site[];
  features: Feature[];
  rights: SiteRights[];
  onSubmit: (changes: SiteRights[]) => void;
  onCancel: () => void;
}) {
  const initial = (siteId: number) =>
    props.rights.find((r) => r.site_id === siteId)?.features ?? [];
  const [chosen, setChosen] = useState<Record<number, string[]>>(() =>
    Object.fromEntries(props.sites.map((s) => [s.id, initial(s.id)])),
  );

  if (props.sites.length === 0) {
    return (
      <p className="rs-muted">
        Ce Client n'a aucun Site : ajoutez-en un pour donner des droits.
      </p>
    );
  }

  const toggle = (siteId: number, slug: string, checked: boolean) =>
    setChosen({
      ...chosen,
      [siteId]: checked
        ? [...chosen[siteId], slug]
        : chosen[siteId].filter((s) => s !== slug),
    });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const changes = props.sites.flatMap((site) => {
      const features = [...chosen[site.id]].sort();
      const unchanged = features.join() === [...initial(site.id)].sort().join();
      return unchanged ? [] : [{ site_id: site.id, features }];
    });
    props.onSubmit(changes);
  };

  return (
    <form className="rs-form" onSubmit={submit}>
      {props.sites.map((site) => (
        <fieldset key={site.id} className="rs-checks">
          <legend>
            <strong>{site.name}</strong>{" "}
            <span className="rs-muted">{site.domain}</span>
          </legend>
          {props.features.map((f) => {
            const open = site.features.includes(f.slug);
            const granted = initial(site.id).includes(f.slug);
            return (
              <label key={f.slug} className={open ? undefined : "rs-closed"}>
                <input
                  type="checkbox"
                  disabled={!open && !granted}
                  checked={chosen[site.id].includes(f.slug)}
                  onChange={(e) => toggle(site.id, f.slug, e.target.checked)}
                />
                {f.name}
                {!open && (
                  <span className="rs-hint">non ouverte sur ce Site</span>
                )}
              </label>
            );
          })}
        </fieldset>
      ))}
      <div className="rs-actions">
        <button type="button" onClick={props.onCancel}>
          Annuler
        </button>
        <button type="submit" className="rs-primary">
          Enregistrer les droits
        </button>
      </div>
    </form>
  );
}

/** L'état d'un Utilisateur : s'est-il déjà connecté, son SSO est-il relié ? */
function UserStatus({ user }: { user: User }) {
  return (
    <span>
      {user.has_logged_in ? (
        <span className="rs-tag">S'est déjà connecté</span>
      ) : (
        <span className="rs-tag rs-tag-warn">Jamais connecté</span>
      )}
      {user.sso_linked && <span className="rs-tag rs-tag-ok">SSO relié</span>}
    </span>
  );
}

/**
 * Une modale native (`<dialog>` ouvert par `showModal()`) : fond assombri, focus gardé dedans,
 * fermeture par Échap, par « Fermer » ou par un clic sur le fond. Toutes passent par l'événement
 * `close`, qui rend le focus à l'élément d'origine.
 */
function Modal(props: {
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

/**
 * Une confirmation de suppression : l'avertissement, puis le mot à taper.
 * Le mot n'est vérifié qu'ici : l'API ne le reçoit pas.
 */
function ConfirmDelete(props: {
  warning: ReactNode;
  word: string;
  value: string;
  onChange: (value: string) => void;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <form
      className="rs-form"
      onSubmit={(e) => {
        e.preventDefault();
        if (props.value === props.word) props.onConfirm();
      }}
    >
      <div className="rs-wide rs-notice rs-notice-error">{props.warning}</div>
      <label className="rs-wide">
        Pour confirmer, tapez « {props.word} »
        <input
          type="text"
          autoFocus
          value={props.value}
          onChange={(e) => props.onChange(e.target.value)}
        />
      </label>
      <div className="rs-actions">
        <button type="button" onClick={props.onCancel}>
          Annuler
        </button>
        <button
          type="submit"
          className="rs-danger"
          disabled={props.value !== props.word}
        >
          Supprimer définitivement
        </button>
      </div>
    </form>
  );
}

/** Administration, réservée à l'agence : les Clients et leurs Sites. */
export function AdministrationPage() {
  const [clients, setClients] = useState<Client[] | null>(null);
  const [features, setFeatures] = useState<Feature[]>([]);
  const [filter, setFilter] = useState("");
  const [form, setForm] = useState(EMPTY_FORM);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(
    null,
  );
  // une seule action ouverte à la fois, dans la carte d'un Client ou dans la modale, avec son éventuelle erreur
  const [action, setAction] = useState<Action | null>(null);
  const [cardError, setCardError] = useState<string | null>(null);

  // la liste vient toujours de l'API, triée par elle
  async function reload() {
    const r = await api<Client[]>("/admin/clients");
    if ("data" in r) setClients(r.data);
    else setNotice({ ok: false, text: r.error });
  }

  useEffect(() => {
    reload();
    // les Fonctionnalités qu'on peut ouvrir sur un Site ne changent pas pendant la visite
    api<Feature[]>("/admin/features").then((r) =>
      "data" in r
        ? setFeatures(r.data)
        : setNotice({ ok: false, text: r.error }),
    );
  }, []);

  const featureName = (slug: string) =>
    features.find((f) => f.slug === slug)?.name ?? slug;

  async function createClient() {
    const result = await api<Client>("/admin/clients", sendJson("POST", form));
    if ("error" in result) return setNotice({ ok: false, text: result.error });
    await reload();
    setForm(EMPTY_FORM);
    setNotice({ ok: true, text: `Client « ${result.data.name} » créé.` });
  }

  function openAction(next: Action | null) {
    setAction(next);
    setCardError(null);
    setNotice(null);
  }

  /** Après un ajout, une modification ou une suppression : erreur dans la carte ou la modale, ou liste rechargée et action refermée. */
  async function finishAction(result: Result<unknown>, success: string) {
    if ("error" in result) return setCardError(result.error);
    await reload();
    openAction(null);
    setNotice({ ok: true, text: success });
  }

  async function updateClient(client: Client, values: ClientFormValues) {
    const result = await api<Client>(
      `/admin/clients/${client.id}`,
      sendJson("PATCH", values),
    );
    await finishAction(
      result,
      `Client « ${"data" in result ? result.data.name : client.name} » modifié.`,
    );
  }

  async function deleteClient(client: Client) {
    const result = await api<void>(`/admin/clients/${client.id}`, {
      method: "DELETE",
    });
    await finishAction(result, `Client « ${client.name} » supprimé.`);
  }

  async function createSite(client: Client, values: SiteFormValues) {
    const result = await api<Site>(
      `/admin/clients/${client.id}/sites`,
      sendJson("POST", values),
    );
    await finishAction(
      result,
      `Site ${"data" in result ? result.data.domain : values.domain} ajouté à « ${client.name} ».`,
    );
  }

  // le domaine n'est jamais envoyé : il ne se modifie pas
  async function updateSite(
    site: Site,
    { name, description, features }: SiteFormValues,
  ) {
    const result = await api<Site>(
      `/admin/sites/${site.id}`,
      sendJson("PATCH", { name, description, features }),
    );
    await finishAction(result, `Site ${site.domain} modifié.`);
  }

  async function deleteSite(site: Site) {
    const result = await api<void>(`/admin/sites/${site.id}`, {
      method: "DELETE",
    });
    await finishAction(result, `Site ${site.domain} supprimé.`);
  }

  // la modale reste ouverte après l'invitation : elle montre le lien à copier
  async function inviteUser(client: Client, values: InvitationValues) {
    const result = await api<{ user: User; link: string | null }>(
      `/admin/clients/${client.id}/users`,
      sendJson("POST", values),
    );
    if ("error" in result) return setCardError(result.error);
    await reload();
    openAction({ id: client.id, kind: "invited-user", ...result.data });
  }

  // la modale reste ouverte : elle montre le nouveau lien à copier
  async function resendLink(client: Client, user: User) {
    const result = await api<{ link: string }>(
      `/admin/users/${user.id}/magic-link`,
      { method: "POST" },
    );
    if ("error" in result) return setCardError(result.error);
    openAction({ id: client.id, kind: "view-user", user, link: result.data.link });
  }

  async function removeUser(client: Client, user: User) {
    const result = await api<void>(
      `/admin/clients/${client.id}/users/${user.id}`,
      { method: "DELETE" },
    );
    await finishAction(
      result,
      `${user.name ?? user.email} retiré de « ${client.name} ».`,
    );
  }

  // un appel par Site modifié ; la première erreur s'affiche dans la modale
  async function saveRights(user: User, changes: SiteRights[]) {
    const results = await Promise.all(
      changes.map((c) =>
        api(
          `/admin/users/${user.id}/sites/${c.site_id}/features`,
          sendJson("PUT", { features: c.features }),
        ),
      ),
    );
    const failed = results.find((r) => "error" in r);
    if (failed) await reload(); // d'autres Sites ont pu être enregistrés
    await finishAction(
      failed ?? { data: undefined },
      `Droits de ${user.name ?? user.email} enregistrés.`,
    );
  }

  /** La modale d'un Utilisateur : invitation, puis lien à copier et droits ; consultation et droits. */
  function userModal(open: UserAction) {
    const client = clients?.find((c) => c.id === open.id);
    if (!client) return null;
    const close = () => openAction(null);
    // les droits viennent de la liste rechargée : la réponse de l'invitation ne les porte pas
    const current =
      (open.kind === "view-user" || open.kind === "invited-user") &&
      client.users.find((u) => u.id === open.user.id);
    const rights = current && (
      <>
        <h3>Droits sur les Sites</h3>
        <RightsForm
          key={JSON.stringify(current.rights)}
          sites={client.sites}
          features={features}
          rights={current.rights}
          onSubmit={(changes) => saveRights(current, changes)}
          onCancel={close}
        />
      </>
    );

    return (
      <Modal
        title={
          open.kind === "invite-user" ? (
            <>
              Inviter <span className="rs-muted">{client.name}</span>
            </>
          ) : (
            <>
              {open.user.name ?? open.user.email}{" "}
              <span className="rs-muted">{open.user.email}</span>
            </>
          )
        }
        onClose={close}
      >
        {cardError && <p className="rs-notice rs-notice-error">{cardError}</p>}

        {open.kind === "invite-user" && (
          <InvitationForm
            values={open.values}
            onChange={(values) => setAction({ ...open, values })}
            onSubmit={() => inviteUser(client, open.values)}
            onCancel={close}
          />
        )}

        {open.kind === "invited-user" &&
          (open.link ? (
            <>
              <p className="rs-notice rs-notice-ok">
                {client.name} : invitation faite. Transmettez ce lien de
                connexion à {open.user.email} : il est valable 15 minutes et ne
                sert qu'une fois. La personne peut aussi se connecter par le SSO.
              </p>
              <CopyLink link={open.link} />
            </>
          ) : (
            <p className="rs-notice rs-notice-ok">
              Utilisateur existant rattaché à « {client.name} » : il garde son
              accès actuel, sans nouveau lien.
            </p>
          ))}

        {open.kind === "view-user" && (
          <>
            <div className="rs-card-head">
              <UserStatus user={open.user} />
              <div className="rs-actions">
                <button
                  type="button"
                  onClick={() => resendLink(client, open.user)}
                >
                  Renvoyer le lien
                </button>
                <button
                  type="button"
                  className="rs-danger"
                  onClick={() =>
                    openAction({ id: open.id, kind: "remove-user", user: open.user })
                  }
                >
                  Retirer du Client
                </button>
              </div>
            </div>
            {open.link && (
              <>
                <p className="rs-notice rs-notice-ok">
                  Nouveau lien pour {open.user.email} : valable 15 minutes, il
                  ne sert qu'une fois.
                </p>
                <CopyLink link={open.link} />
              </>
            )}
          </>
        )}

        {open.kind === "remove-user" && (
          <form
            className="rs-form"
            onSubmit={(e) => {
              e.preventDefault();
              removeUser(client, open.user);
            }}
          >
            <div className="rs-wide rs-notice rs-notice-error">
              Retirer {open.user.name ?? open.user.email} de « {client.name} » :
              <ul>
                <li>coupe son accès aux Sites de ce Client ;</li>
                <li>efface ses droits sur ces Sites ;</li>
                <li>déconnecte le Plugin WP qu'il a relié à ces Sites.</li>
              </ul>
              Il garde son compte et ses accès aux autres Clients.
            </div>
            <div className="rs-actions">
              <button
                type="button"
                onClick={() => openAction({ ...open, kind: "view-user" })}
              >
                Annuler
              </button>
              <button type="submit" className="rs-danger">
                Retirer du Client
              </button>
            </div>
          </form>
        )}

        {rights}
      </Modal>
    );
  }

  /** La modale d'un Site : ajout, consultation, modification ou suppression. */
  function siteModal(open: SiteAction) {
    const client = clients?.find((c) => c.id === open.id);
    if (!client) return null;
    const close = () => openAction(null);
    const view = (site: Site) =>
      openAction({ id: open.id, kind: "view-site", site });

    return (
      <Modal
        title={
          open.kind === "add-site" ? (
            <>
              Nouveau Site <span className="rs-muted">{client.name}</span>
            </>
          ) : (
            <>
              {open.site.name}{" "}
              <span className="rs-muted">{open.site.domain}</span>
            </>
          )
        }
        onClose={close}
      >
        {cardError && <p className="rs-notice rs-notice-error">{cardError}</p>}

        {open.kind === "add-site" && (
          <SiteForm
            values={open.values}
            features={features}
            onChange={(values) => setAction({ ...open, values })}
            onSubmit={() => createSite(client, open.values)}
            onCancel={close}
            submitLabel="Ajouter le Site"
          />
        )}

        {open.kind === "view-site" && (
          <>
            {open.site.description ? (
              <p className="rs-details">{open.site.description}</p>
            ) : (
              <p className="rs-details rs-muted">Aucune description.</p>
            )}
            <p className="rs-site-features">
              {open.site.features.length === 0 ? (
                <span className="rs-muted">Aucune Fonctionnalité</span>
              ) : (
                open.site.features.map((slug) => (
                  <span key={slug} className="rs-tag">
                    {featureName(slug)}
                  </span>
                ))
              )}
            </p>
            <div className="rs-actions">
              <button
                type="button"
                onClick={() =>
                  openAction({
                    ...open,
                    kind: "edit-site",
                    values: toSiteForm(open.site),
                  })
                }
              >
                Modifier
              </button>
              <button
                type="button"
                className="rs-danger"
                onClick={() =>
                  openAction({ ...open, kind: "delete-site", word: "" })
                }
              >
                Supprimer
              </button>
            </div>
          </>
        )}

        {open.kind === "edit-site" && (
          <SiteForm
            values={open.values}
            features={features}
            onChange={(values) => setAction({ ...open, values })}
            onSubmit={() => updateSite(open.site, open.values)}
            onCancel={() => view(open.site)}
            submitLabel="Enregistrer"
            domainLocked
          />
        )}

        {open.kind === "delete-site" && (
          <ConfirmDelete
            warning={
              <>
                Supprimer le Site {open.site.domain} :
                <ul>
                  <li>déconnecte le Plugin WP installé sur ce Site ;</li>
                  <li>supprime l'historique de ses Publications ;</li>
                  <li>
                    détache ses pages Meta, qui restent dans le Manager Digital ;
                  </li>
                  <li>supprime les Packs et surcharges propres à ce Site.</li>
                </ul>
              </>
            }
            word={siteConfirmationWord(open.site.domain)}
            value={open.word}
            onChange={(word) => setAction({ ...open, word })}
            onConfirm={() => deleteSite(open.site)}
            onCancel={() => view(open.site)}
          />
        )}
      </Modal>
    );
  }

  const shown = clients?.filter((c) =>
    c.name
      .toLocaleLowerCase("fr")
      .includes(filter.trim().toLocaleLowerCase("fr")),
  );

  return (
    <main className="rs">
      <a href="/" className="rs-back">
        ← Accueil
      </a>
      <h1>Administration</h1>
      {notice && (
        <p
          className={`rs-notice ${notice.ok ? "rs-notice-ok" : "rs-notice-error"}`}
        >
          {notice.text}
        </p>
      )}

      {clients && (
        <>
          <section className="rs-card">
            <h2>Nouveau Client</h2>
            <ClientForm
              values={form}
              onChange={setForm}
              onSubmit={createClient}
              submitLabel="Créer le Client"
            />
          </section>

          <input
            type="search"
            className="rs-filter"
            placeholder="Filtrer les Clients par nom"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          />
          {shown?.length === 0 && <p className="rs-muted">Aucun Client.</p>}
          {shown?.map((client) => {
            const word = confirmationWord(client.name);
            const open =
              action?.id === client.id && !isModalAction(action) ? action : null;
            return (
              <section key={client.id} className="rs-card">
                <div className="rs-card-head">
                  <h2>{client.name}</h2>
                  <div className="rs-actions">
                    {client.siret && (
                      <span className="rs-muted">SIRET {client.siret}</span>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        openAction({
                          id: client.id,
                          kind: "edit",
                          values: toForm(client),
                        })
                      }
                    >
                      Modifier
                    </button>
                    <button
                      type="button"
                      className="rs-danger"
                      onClick={() =>
                        openAction({ id: client.id, kind: "delete", word: "" })
                      }
                    >
                      Supprimer
                    </button>
                  </div>
                </div>

                {/* l'erreur d'une action sur un Site s'affiche dans sa modale */}
                {open && cardError && (
                  <p className="rs-notice rs-notice-error">{cardError}</p>
                )}

                {open?.kind === "delete" && (
                  <ConfirmDelete
                    warning="Supprimer ce Client supprime aussi ses Intégrations Meta et l'accès de ses Utilisateurs client. Ses Sites doivent avoir été supprimés avant."
                    word={word}
                    value={open.word}
                    onChange={(value) => setAction({ ...open, word: value })}
                    onConfirm={() => deleteClient(client)}
                    onCancel={() => openAction(null)}
                  />
                )}

                {open?.kind === "edit" ? (
                  <ClientForm
                    values={open.values}
                    onChange={(values) => setAction({ ...open, values })}
                    onSubmit={() => updateClient(client, open.values)}
                    submitLabel="Enregistrer"
                    onCancel={() => openAction(null)}
                  />
                ) : (
                  <>
                    {(client.contact_name ||
                      client.contact_email ||
                      client.contact_phone) && (
                      <p className="rs-details">
                        {[
                          client.contact_name,
                          client.contact_email,
                          client.contact_phone,
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                    )}
                    {client.address && (
                      <p className="rs-details">{client.address}</p>
                    )}
                    <h3>Sites</h3>
                    {client.sites.length === 0 ? (
                      <p className="rs-muted">Aucun Site.</p>
                    ) : (
                      <ul className="rs-list">
                        {client.sites.map((site) => (
                          <li key={site.id} className="rs-row">
                            <button
                              type="button"
                              onClick={() =>
                                openAction({
                                  id: client.id,
                                  kind: "view-site",
                                  site,
                                })
                              }
                            >
                              <strong>{site.name}</strong>
                              <span className="rs-muted">{site.domain}</span>
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                    <div className="rs-actions">
                      <button
                        type="button"
                        onClick={() =>
                          openAction({
                            id: client.id,
                            kind: "add-site",
                            values: newSiteForm(features),
                          })
                        }
                      >
                        Nouveau site
                      </button>
                    </div>

                    <h3>Utilisateurs</h3>
                    {client.users.length === 0 ? (
                      <p className="rs-muted">Aucun Utilisateur.</p>
                    ) : (
                      <ul className="rs-list">
                        {client.users.map((user) => (
                          <li key={user.id} className="rs-row">
                            <button
                              type="button"
                              onClick={() =>
                                openAction({
                                  id: client.id,
                                  kind: "view-user",
                                  user,
                                })
                              }
                            >
                              <strong>{user.name ?? user.email}</strong>
                              <span className="rs-muted">{user.email}</span>
                              <UserStatus user={user} />
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                    <div className="rs-actions">
                      <button
                        type="button"
                        onClick={() =>
                          openAction({
                            id: client.id,
                            kind: "invite-user",
                            values: { email: "", name: "" },
                          })
                        }
                      >
                        Inviter
                      </button>
                    </div>
                  </>
                )}
              </section>
            );
          })}
          {action &&
            isModalAction(action) &&
            (isUserAction(action) ? userModal(action) : siteModal(action))}
        </>
      )}
    </main>
  );
}
