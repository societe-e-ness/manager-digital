import { useEffect, useId, useState, type FormEvent, type ReactNode } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { Icon } from "../Layout.tsx";
import {
  api,
  Avatar,
  btnDanger,
  btnPrimary,
  btnSecondary,
  btnSmall,
  cardClass,
  ClientForm,
  ConfirmDelete,
  ConnectionPill,
  DisableButtons,
  DOTS,
  Field,
  formatDate,
  formatSiret,
  iconButton,
  initials,
  inputClass,
  InvitationForm,
  Notice,
  pageClass,
  Panel,
  plural,
  SentLinkNotice,
  sendJson,
  tdClass,
  thClass,
  Toast,
  toClientForm,
  UserStatus,
  type Client,
  type ClientFormValues,
  type ClientUser,
  type Feature,
  type InvitationValues,
  type SentLink,
  type Site,
  type SiteRights,
} from "./administration.tsx";

type SiteFormValues = { domain: string; name: string; description: string; features: string[] };

/** Un nouveau Site : les Fonctionnalités social.* sont pré-cochées. */
const newSiteForm = (features: Feature[]): SiteFormValues => ({
  domain: "",
  name: "",
  description: "",
  features: features.filter((f) => f.slug.startsWith("social.")).map((f) => f.slug),
});

/** Le panneau ouvert sur la fiche (un seul à la fois). Les Utilisateurs sont relus dans le Client à jour, par leur id. */
type PanelState =
  | { kind: "edit-client"; values: ClientFormValues }
  | { kind: "delete-client" }
  | { kind: "add-site"; values: SiteFormValues }
  | { kind: "edit-site"; site: Site; values: SiteFormValues }
  | { kind: "delete-site"; site: Site }
  | { kind: "invite"; values: InvitationValues }
  | { kind: "invited"; user: ClientUser; sent: SentLink | null } // `null` : Utilisateur existant rattaché, sans lien
  | { kind: "user"; userId: number; sent?: SentLink } // `sent` : après « Renvoyer le lien »
  | { kind: "remove-user"; userId: number };

/** Administration, fiche d'un Client : informations, Sites et Fonctionnalités, Utilisateurs, suppression. */
export function ClientPage() {
  const { clientId } = useParams();
  const navigate = useNavigate();
  // pas d'endpoint pour un seul Client : la fiche lit la liste
  const [clients, setClients] = useState<Client[] | null>(null);
  const [features, setFeatures] = useState<Feature[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [panel, setPanel] = useState<PanelState | null>(null);
  const [panelError, setPanelError] = useState<string | null>(null);
  const formId = useId();

  async function reload() {
    const r = await api<Client[]>("/admin/clients");
    if ("data" in r) setClients(r.data);
    else setError(r.error);
  }

  useEffect(() => {
    reload();
    // les Fonctionnalités qu'on peut ouvrir sur un Site ne changent pas pendant la visite
    api<Feature[]>("/admin/features").then((r) => ("data" in r ? setFeatures(r.data) : setError(r.error)));
  }, []);

  const client = clients?.find((c) => c.id === Number(clientId));

  if (!client) {
    return (
      <main className={pageClass}>
        <Breadcrumb name={clients ? "Introuvable" : "…"} />
        {error ? (
          <Notice>{error}</Notice>
        ) : clients ? (
          <div className={`${cardClass} px-5 py-10 text-center text-muted`}>
            Ce client n'existe pas ou plus.{" "}
            <Link to="/administration/clients" className="text-muted no-underline hover:text-olive">
              Retour à la liste
            </Link>
          </div>
        ) : (
          <div className="h-64 animate-pulse rounded-[18px] bg-line-soft" />
        )}
      </main>
    );
  }
  // pour les fonctions ci-dessous : le Client existe
  const current = client;

  function openPanel(next: PanelState | null) {
    setPanel(next);
    setPanelError(null);
  }

  /** Après une action dans un panneau : erreur dans le panneau, ou liste rechargée, panneau fermé et message. */
  async function finish(result: { error: string } | { data: unknown }, success: string) {
    if ("error" in result) return setPanelError(result.error);
    await reload();
    openPanel(null);
    setToast(success);
  }

  /** Remplace un Site dans la liste affichée, sans attendre l'API. */
  function patchSite(siteId: number, features: string[]) {
    setClients((list) =>
      list &&
      list.map((c) => (c.id !== current.id ? c : { ...c, sites: c.sites.map((s) => (s.id === siteId ? { ...s, features } : s)) })),
    );
  }

  // mise à jour optimiste : la case change tout de suite, et revient si l'API refuse
  async function toggleFeature(site: Site, slug: string, on: boolean) {
    const next = on ? [...site.features, slug].sort() : site.features.filter((s) => s !== slug);
    setError(null);
    patchSite(site.id, next);
    const r = await api<Site>(`/admin/sites/${site.id}`, sendJson("PATCH", { features: next }));
    if ("error" in r) {
      patchSite(site.id, site.features);
      setError(r.error);
    }
  }

  async function updateClient(values: ClientFormValues) {
    const r = await api<Client>(`/admin/clients/${current.id}`, sendJson("PATCH", values));
    await finish(r, "Informations enregistrées.");
  }

  async function deleteClient() {
    const r = await api<void>(`/admin/clients/${current.id}`, { method: "DELETE" });
    if ("error" in r) return setPanelError(r.error);
    navigate("/administration/clients", { state: { toast: `Client « ${current.name} » supprimé.` } });
  }

  async function createSite(values: SiteFormValues) {
    const r = await api<Site>(`/admin/clients/${current.id}/sites`, sendJson("POST", values));
    await finish(r, `Site ${"data" in r ? r.data.domain : values.domain} ajouté.`);
  }

  // le domaine n'est jamais envoyé : il ne se modifie pas
  async function updateSite(site: Site, { name, description }: SiteFormValues) {
    const r = await api<Site>(`/admin/sites/${site.id}`, sendJson("PATCH", { name, description }));
    await finish(r, `Site ${site.domain} modifié.`);
  }

  async function deleteSite(site: Site) {
    const r = await api<void>(`/admin/sites/${site.id}`, { method: "DELETE" });
    await finish(r, `Site ${site.domain} supprimé.`);
  }

  // le panneau reste ouvert après l'invitation : il dit si l'e-mail est parti et montre le lien à copier
  async function invite(values: InvitationValues) {
    const r = await api<{ user: ClientUser; link: string | null; email_sent: boolean }>(
      `/admin/clients/${current.id}/users`,
      sendJson("POST", values),
    );
    if ("error" in r) return setPanelError(r.error);
    await reload();
    const { user, link, email_sent } = r.data;
    openPanel({ kind: "invited", user, sent: link ? { link, email_sent } : null });
  }

  async function resendLink(user: ClientUser) {
    const r = await api<SentLink>(`/admin/users/${user.id}/magic-link`, { method: "POST" });
    if ("error" in r) return setPanelError(r.error);
    openPanel({ kind: "user", userId: user.id, sent: r.data });
  }

  async function removeUser(user: ClientUser) {
    const r = await api<void>(`/admin/clients/${current.id}/users/${user.id}`, { method: "DELETE" });
    await finish(r, `${user.name ?? user.email} retiré de « ${current.name} ».`);
  }

  // un appel par Site modifié ; la première erreur s'affiche dans le panneau
  async function saveRights(user: ClientUser, changes: SiteRights[]) {
    const results = await Promise.all(
      changes.map((c) => api(`/admin/users/${user.id}/sites/${c.site_id}/features`, sendJson("PUT", { features: c.features }))),
    );
    const failed = results.find((r) => "error" in r);
    if (failed) {
      await reload(); // d'autres Sites ont pu être enregistrés
      return setPanelError(failed.error);
    }
    await finish({ data: undefined }, `Exceptions de ${user.name ?? user.email} enregistrées.`);
  }

  const singleSite = client.sites.length === 1 ? client.sites[0] : null;
  const featureName = (slug: string) => features.find((f) => f.slug === slug)?.name ?? slug;

  return (
    <main className={pageClass}>
      <Breadcrumb name={client.name} />

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-lime-soft font-bold text-olive">
            {initials(client.name)}
          </div>
          <div>
            <h1 className="m-0 text-[26px] font-bold tracking-[-.01em]">{client.name}</h1>
            <div className="text-[13px] text-muted">
              Client depuis le {formatDate(client.created_at)} · {plural(client.sites.length, "site")} ·{" "}
              {plural(client.users.length, "utilisateur")}
            </div>
          </div>
        </div>
        <button type="button" className={`${btnSecondary} !min-h-[42px]`} onClick={() => openPanel({ kind: "edit-client", values: toClientForm(client) })}>
          Modifier
        </button>
      </div>

      {error && <Notice>{error}</Notice>}

      <div className="flex flex-wrap items-start gap-4">
        <section className={`${cardClass} flex min-w-0 flex-[1_1_280px] flex-col gap-3.5 px-5 py-[18px]`}>
          <h2 className="section-title m-0">Informations</h2>
          <Info label="SIRET">{client.siret ? formatSiret(client.siret) : "—"}</Info>
          <Info label="Adresse">
            <span className="whitespace-pre-line">{client.address || "—"}</span>
          </Info>
          <Info label="Contact principal">
            {client.contact_name || client.contact_email || client.contact_phone ? (
              <>
                {client.contact_name && <div>{client.contact_name}</div>}
                <div className="text-nav">{[client.contact_email, client.contact_phone].filter(Boolean).join(" · ")}</div>
              </>
            ) : (
              "—"
            )}
          </Info>
        </section>

        <section className={`${cardClass} min-w-0 flex-[2_1_520px]`}>
          <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
            <h2 className="section-title m-0">Sites et modules souscrits</h2>
            <button type="button" className={`${btnSecondary} ${btnSmall}`} onClick={() => openPanel({ kind: "add-site", values: newSiteForm(features) })}>
              Ajouter un site
            </button>
          </div>
          {client.sites.length === 0 && <p className="m-0 px-5 py-8 text-center text-muted">Aucun site pour l'instant.</p>}
          {client.sites.map((site) => (
            <div key={site.id} className="flex flex-col gap-3.5 border-b border-line-soft px-5 py-4 last:border-b-0">
              <div className="flex flex-wrap items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-lime-soft text-xs font-semibold uppercase text-olive">
                  {site.domain.charAt(0)}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="font-semibold">{site.name}</div>
                  <a href={`https://${site.domain}`} target="_blank" rel="noreferrer" className="text-[13px] text-muted no-underline hover:text-olive hover:underline">
                    {site.domain}
                  </a>
                </div>
                <button
                  type="button"
                  className={`${btnSecondary} ${btnSmall}`}
                  onClick={() =>
                    openPanel({ kind: "edit-site", site, values: { domain: site.domain, name: site.name, description: site.description ?? "", features: site.features } })
                  }
                >
                  Modifier
                </button>
                <button type="button" className={`${btnDanger} ${btnSmall}`} onClick={() => openPanel({ kind: "delete-site", site })}>
                  Supprimer
                </button>
              </div>
              {site.description && <p className="m-0 whitespace-pre-line text-[13px] text-muted">{site.description}</p>}
              <fieldset className="m-0 grid grid-cols-[repeat(auto-fit,minmax(180px,1fr))] gap-2.5 border-0 p-0">
                <legend className="sr-only">Fonctionnalités ouvertes sur {site.domain}</legend>
                {features.map((f) => {
                  const on = site.features.includes(f.slug);
                  return (
                    <label
                      key={f.slug}
                      className={`flex cursor-pointer items-start gap-2.5 rounded-[10px] border p-3 ${on ? "border-primary bg-lime-soft" : "border-line bg-white hover:bg-page"}`}
                    >
                      <input
                        type="checkbox"
                        checked={on}
                        onChange={(e) => toggleFeature(site, f.slug, e.target.checked)}
                        className="mt-0.5 h-[18px] w-[18px] shrink-0 accent-primary"
                      />
                      <span className="min-w-0">
                        <span className="block font-medium">{f.name}</span>
                        <span className="block text-xs text-muted">{f.slug}</span>
                      </span>
                    </label>
                  );
                })}
              </fieldset>
            </div>
          ))}
        </section>
      </div>

      <section className={cardClass}>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4">
          <div>
            <h2 className="section-title m-0">Utilisateurs</h2>
            <div className="text-[13px] text-muted">Les clients se connectent par lien e-mail, ou par le SSO une fois relié.</div>
          </div>
          <button type="button" className={`${btnPrimary} !min-h-10 !px-3.5 !text-[13px]`} onClick={() => openPanel({ kind: "invite", values: { email: "", name: "" } })}>
            <Icon d="M12 5v14M5 12h14" size={14} />
            Inviter un utilisateur
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] border-collapse">
            <thead>
              <tr>
                <th className={thClass}>Utilisateur</th>
                <th className={thClass}>Connexion</th>
                <th className={thClass}>{singleSite ? `Rôle sur ${singleSite.domain}` : "Rôle"}</th>
                <th className={thClass}>Exceptions</th>
                <th className={thClass}>Accès</th>
                <th className={thClass}>
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {client.users.length === 0 && (
                <tr>
                  <td colSpan={6} className={`${tdClass} py-8 text-center text-muted`}>
                    Aucun utilisateur pour l'instant.
                  </td>
                </tr>
              )}
              {client.users.map((user) => {
                const exceptions = user.rights.filter((r) => r.features.length > 0);
                return (
                  <tr key={user.id}>
                    <td className={tdClass}>
                      <div className="flex items-center gap-3">
                        <Avatar name={user.name ?? user.email} round />
                        <div className="min-w-0">
                          <div className="font-medium">{user.name ?? user.email}</div>
                          <div className="text-xs text-muted">{user.email}</div>
                        </div>
                      </div>
                    </td>
                    <td className={tdClass}>
                      <ConnectionPill user={user} />
                    </td>
                    <td className={`${tdClass} text-[13px] text-muted`}>Bientôt</td>
                    <td className={`${tdClass} text-[13px] text-nav`}>
                      {exceptions.length === 0
                        ? "—"
                        : exceptions.map((r) => (
                            <div key={r.site_id}>
                              {!singleSite && <span className="text-muted">{client.sites.find((s) => s.id === r.site_id)?.domain} : </span>}
                              {r.features.map((f) => `+ ${f}`).join(", ")}
                            </div>
                          ))}
                    </td>
                    <td className={tdClass}>
                      <UserStatus user={user} />
                    </td>
                    <td className={`${tdClass} text-right`}>
                      <button type="button" aria-label={`Gérer ${user.name ?? user.email}`} className={iconButton} onClick={() => openPanel({ kind: "user", userId: user.id })}>
                        <Icon d={DOTS} size={18} className="[stroke-linecap:round] [stroke-width:3.5]" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section className="flex flex-wrap items-center justify-between gap-3 rounded-[18px] border border-danger-line bg-white px-5 py-4">
        <div>
          <div className="font-semibold">Supprimer ce client</div>
          <div className="text-[13px] text-muted">
            Supprime ses intégrations Meta et l'accès de ses utilisateurs. Irréversible.
            {client.sites.length > 0 && ` Ses sites (${client.sites.length}) doivent avoir été supprimés avant.`}
          </div>
        </div>
        <button type="button" className={btnDanger} onClick={() => openPanel({ kind: "delete-client" })}>
          Supprimer le client
        </button>
      </section>

      {panel && renderPanel(panel)}
      <Toast message={toast} onDone={() => setToast(null)} />
    </main>
  );

  function renderPanel(open: PanelState) {
    const close = () => openPanel(null);
    const cancel = (
      <button type="button" className={btnSecondary} onClick={close}>
        Annuler
      </button>
    );
    const submit = (label: string) => (
      <button type="submit" form={formId} className={`${btnPrimary} !min-h-[42px]`}>
        {label}
      </button>
    );
    const errorNotice = panelError && <Notice>{panelError}</Notice>;

    switch (open.kind) {
      case "edit-client":
        return (
          <Panel title="Modifier le client" onClose={close} footer={<>{cancel}{submit("Enregistrer")}</>}>
            {errorNotice}
            <ClientForm id={formId} values={open.values} onChange={(values) => setPanel({ ...open, values })} onSubmit={() => updateClient(open.values)} />
          </Panel>
        );

      case "delete-client":
        return (
          <ConfirmDelete
            title="Supprimer le client"
            word={current.name}
            error={panelError}
            onClose={close}
            onConfirm={deleteClient}
            warning={
              <>
                Supprimer « {current.name} » supprime aussi ses intégrations Meta et l'accès de ses utilisateurs client.
                {current.sites.length > 0 && <strong> Ses sites doivent avoir été supprimés avant.</strong>}
              </>
            }
          />
        );

      case "add-site":
      case "edit-site": {
        const adding = open.kind === "add-site";
        return (
          <Panel
            title={adding ? "Nouveau site" : `Modifier ${open.site.domain}`}
            onClose={close}
            footer={<>{cancel}{submit(adding ? "Ajouter le site" : "Enregistrer")}</>}
          >
            {errorNotice}
            <SiteForm
              id={formId}
              values={open.values}
              features={adding ? features : null}
              onChange={(values) => setPanel({ ...open, values })}
              onSubmit={() => (open.kind === "add-site" ? createSite(open.values) : updateSite(open.site, open.values))}
            />
          </Panel>
        );
      }

      case "delete-site":
        return (
          <ConfirmDelete
            title="Supprimer le site"
            word={open.site.domain}
            error={panelError}
            onClose={close}
            onConfirm={() => deleteSite(open.site)}
            warning={
              <>
                Supprimer le site {open.site.domain} :
                <ul className="mb-0 mt-1.5 pl-5">
                  <li>déconnecte le Plugin WP installé sur ce site ;</li>
                  <li>supprime l'historique de ses publications ;</li>
                  <li>détache ses pages Meta, qui restent dans le Manager Digital ;</li>
                  <li>supprime les Packs et exceptions propres à ce site.</li>
                </ul>
              </>
            }
          />
        );

      case "invite":
        return (
          <Panel title={`Inviter dans « ${current.name} »`} onClose={close} footer={<>{cancel}{submit("Inviter")}</>}>
            {errorNotice}
            <InvitationForm id={formId} values={open.values} onChange={(values) => setPanel({ ...open, values })} onSubmit={() => invite(open.values)} />
          </Panel>
        );

      case "invited":
        return (
          <Panel
            title={open.user.name ?? open.user.email}
            onClose={close}
            footer={
              <button type="button" className={btnPrimary} onClick={() => openPanel({ kind: "user", userId: open.user.id })}>
                Régler ses exceptions
              </button>
            }
          >
            {open.sent ? (
              <SentLinkNotice
                intro={`${current.name} : invitation faite. La personne peut aussi se connecter par le SSO.`}
                email={open.user.email}
                sent={open.sent}
              />
            ) : (
              <Notice tone="ok">Utilisateur existant rattaché à « {current.name} » : il garde son accès actuel, sans nouveau lien.</Notice>
            )}
          </Panel>
        );

      case "user":
      case "remove-user": {
        // relu dans la liste à jour : retiré entre-temps, le panneau se ferme
        const user = current.users.find((u) => u.id === open.userId);
        if (!user) return null;
        if (open.kind === "remove-user") {
          return (
            <Panel
              center
              title={`Retirer ${user.name ?? user.email}`}
              onClose={close}
              footer={
                <>
                  <button type="button" className={btnSecondary} onClick={() => openPanel({ kind: "user", userId: user.id })}>
                    Annuler
                  </button>
                  <button type="button" className={btnDanger} onClick={() => removeUser(user)}>
                    Retirer du client
                  </button>
                </>
              }
            >
              {errorNotice}
              <div className="text-nav">
                Retirer {user.name ?? user.email} de « {current.name} » :
                <ul className="mb-0 mt-1.5 pl-5">
                  <li>coupe son accès aux sites de ce client ;</li>
                  <li>efface ses exceptions sur ces sites ;</li>
                  <li>déconnecte le Plugin WP qu'il a relié à ces sites.</li>
                </ul>
                Il garde son compte et ses accès aux autres clients.
              </div>
            </Panel>
          );
        }
        return (
          <Panel
            title={
              <>
                {user.name ?? user.email} <span className="block text-[13px] font-normal text-muted">{user.email}</span>
              </>
            }
            onClose={close}
          >
            {errorNotice}
            <div className="flex flex-wrap gap-2">
              <ConnectionPill user={user} />
              <UserStatus user={user} />
            </div>
            <div className="flex flex-wrap gap-2">
              {!user.disabled_at && (
                <button type="button" className={btnSecondary} onClick={() => resendLink(user)}>
                  Renvoyer le lien
                </button>
              )}
              <DisableButtons
                user={user}
                onDone={async () => {
                  await reload();
                  setPanelError(null);
                }}
                onError={setPanelError}
              />
              <button type="button" className={btnDanger} onClick={() => openPanel({ kind: "remove-user", userId: user.id })}>
                Retirer du client
              </button>
            </div>
            {open.sent && <SentLinkNotice intro="Nouveau lien de connexion." email={user.email} sent={open.sent} />}
            <RightsForm
              key={JSON.stringify(user.rights)}
              sites={current.sites}
              features={features}
              rights={user.rights}
              featureName={featureName}
              onSubmit={(changes) => saveRights(user, changes)}
              onCancel={close}
            />
          </Panel>
        );
      }
    }
  }
}

function Breadcrumb({ name }: { name: string }) {
  return (
    <nav aria-label="Fil d'Ariane" className="flex items-center gap-1.5 text-[13px] text-muted">
      <Link to="/administration/clients" className="text-ink no-underline hover:text-olive hover:underline">
        Administration
      </Link>
      <span aria-hidden="true">/</span>
      <Link to="/administration/clients" className="text-ink no-underline hover:text-olive hover:underline">
        Clients
      </Link>
      <span aria-hidden="true">/</span>
      <span className="text-ink">{name}</span>
    </nav>
  );
}

function Info({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <div className="text-xs text-muted">{label}</div>
      <div>{children}</div>
    </div>
  );
}

/**
 * Le formulaire d'un Site : domaine (une URL collée est acceptée), nom, description, et à la création
 * ses Fonctionnalités (`features`). En modification, le domaine est grisé : il ne se modifie pas, et les
 * Fonctionnalités se cochent directement sur la fiche.
 */
function SiteForm(props: {
  id: string;
  values: SiteFormValues;
  features: Feature[] | null;
  onChange: (values: SiteFormValues) => void;
  onSubmit: () => void;
}) {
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
      <Field label="Domaine" required hint={props.features ? "Une adresse collée est acceptée." : "Le domaine ne se modifie pas."}>
        <input
          type="text"
          required
          autoFocus={!!props.features}
          disabled={!props.features}
          placeholder="exemple.fr"
          className={inputClass}
          value={values.domain}
          onChange={(e) => onChange({ ...values, domain: e.target.value })}
        />
      </Field>
      <Field label="Nom" required>
        <input type="text" required className={inputClass} value={values.name} onChange={(e) => onChange({ ...values, name: e.target.value })} />
      </Field>
      <Field label="Description">
        <textarea
          rows={3}
          maxLength={1000}
          className={`${inputClass} resize-y py-2.5`}
          value={values.description}
          onChange={(e) => onChange({ ...values, description: e.target.value })}
        />
      </Field>
      {props.features && (
        <fieldset className="m-0 flex flex-col gap-2 border-0 p-0">
          <legend className="mb-2 text-[13px] font-medium">Fonctionnalités du site</legend>
          {props.features.map((f) => (
            <label key={f.slug} className="flex items-start gap-2.5">
              <input
                type="checkbox"
                className="mt-0.5 h-4 w-4 accent-primary"
                checked={values.features.includes(f.slug)}
                onChange={(e) =>
                  onChange({
                    ...values,
                    features: e.target.checked ? [...values.features, f.slug] : values.features.filter((s) => s !== f.slug),
                  })
                }
              />
              <span>
                {f.name} <span className="text-xs text-muted">{f.slug}</span>
              </span>
            </label>
          ))}
        </fieldset>
      )}
    </form>
  );
}

/**
 * Les exceptions d'un Utilisateur client, site par site : on ne coche que les Fonctionnalités ouvertes
 * sur le site. Une Fonctionnalité fermée depuis, mais encore accordée, reste cochée avec la mention : son
 * exception est sans effet tant que le site ne la rouvre pas ; on peut la décocher, pas la redonner.
 * Seuls les sites modifiés sont envoyés.
 */
function RightsForm(props: {
  sites: Site[];
  features: Feature[];
  rights: SiteRights[];
  featureName: (slug: string) => string;
  onSubmit: (changes: SiteRights[]) => void;
  onCancel: () => void;
}) {
  const initial = (siteId: number) => props.rights.find((r) => r.site_id === siteId)?.features ?? [];
  const [chosen, setChosen] = useState<Record<number, string[]>>(() => Object.fromEntries(props.sites.map((s) => [s.id, initial(s.id)])));

  if (props.sites.length === 0) {
    return <p className="m-0 text-muted">Ce client n'a aucun site : ajoutez-en un pour donner des exceptions.</p>;
  }

  const toggle = (siteId: number, slug: string, checked: boolean) =>
    setChosen({ ...chosen, [siteId]: checked ? [...chosen[siteId], slug] : chosen[siteId].filter((s) => s !== slug) });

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
    <form onSubmit={submit} className="flex flex-col gap-4 border-t border-line pt-[18px]">
      <div>
        <div className="font-semibold">Exceptions par site</div>
        <div className="text-[13px] text-muted">Fonctionnalités accordées en plus de son rôle.</div>
      </div>
      {props.sites.map((site) => (
        <fieldset key={site.id} className="m-0 flex flex-col gap-2 border-0 p-0">
          <legend className="mb-2 text-[13px]">
            <span className="font-medium">{site.name}</span> <span className="text-muted">{site.domain}</span>
          </legend>
          {props.features.map((f) => {
            const open = site.features.includes(f.slug);
            const granted = initial(site.id).includes(f.slug);
            return (
              <label key={f.slug} className={`flex items-start gap-2.5 ${open ? "" : "text-muted"}`}>
                <input
                  type="checkbox"
                  className="mt-0.5 h-4 w-4 accent-primary"
                  disabled={!open && !granted}
                  checked={chosen[site.id].includes(f.slug)}
                  onChange={(e) => toggle(site.id, f.slug, e.target.checked)}
                />
                <span>
                  {props.featureName(f.slug)} <span className="text-xs text-muted">{f.slug}</span>
                  {!open && <span className="block text-xs">non ouverte sur ce site</span>}
                </span>
              </label>
            );
          })}
        </fieldset>
      ))}
      <div className="flex flex-wrap justify-end gap-2.5">
        <button type="button" className={btnSecondary} onClick={props.onCancel}>
          Fermer
        </button>
        <button type="submit" className={`${btnPrimary} !min-h-10`}>
          Enregistrer les exceptions
        </button>
      </div>
    </form>
  );
}
