import { useEffect, useId, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import { Icon } from "../Layout.tsx";
import {
  AdminHeader,
  api,
  Avatar,
  btnPrimary,
  btnSecondary,
  cardClass,
  ClientForm,
  clientModules,
  EMPTY_CLIENT,
  formatDate,
  formatSiret,
  inputClass,
  moduleName,
  Notice,
  pageClass,
  Panel,
  sendJson,
  tdClass,
  thClass,
  Toast,
  type Client,
  type ClientFormValues,
} from "./administration.tsx";

/** Pour la recherche : sans casse ni espaces (un SIRET se tape avec ou sans). */
const normalize = (text: string) => text.toLocaleLowerCase("fr").replace(/\s+/g, "");

/** Administration, page Clients (réservée à l'agence) : la liste, et le panneau de création. */
export function AdministrationPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const [clients, setClients] = useState<Client[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [module, setModule] = useState("");
  // le panneau « Nouveau client » : null = fermé
  const [creating, setCreating] = useState<ClientFormValues | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  // un message peut arriver de la fiche (Client supprimé)
  const [toast, setToast] = useState<string | null>((location.state as { toast?: string } | null)?.toast ?? null);
  const formId = useId();

  // la liste vient toujours de l'API, triée par elle
  async function reload() {
    const r = await api<Client[]>("/admin/clients");
    if ("data" in r) setClients(r.data);
    else setError(r.error);
  }

  useEffect(() => {
    reload();
    // le message de la fiche est lu : on le retire de l'historique pour qu'il ne revienne pas
    if (location.state) navigate(location.pathname, { replace: true, state: null });
  }, []); // une seule fois, à l'arrivée sur la page

  function openPanel(values: ClientFormValues | null) {
    setCreating(values);
    setFormError(null);
  }

  async function create(values: ClientFormValues) {
    const r = await api<Client>("/admin/clients", sendJson("POST", values));
    if ("error" in r) return setFormError(r.error);
    openPanel(null);
    setToast(`Client « ${r.data.name} » créé.`);
    await reload();
  }

  const modules = [...new Set(clients?.flatMap(clientModules))].sort();
  const q = normalize(query);
  const shown = clients?.filter(
    (c) =>
      (!module || clientModules(c).includes(module)) &&
      (!q || [c.name, c.siret ?? "", ...c.sites.flatMap((s) => [s.domain, s.name])].some((t) => normalize(t).includes(q))),
  );

  return (
    <main className={pageClass}>
      <AdminHeader
        clientCount={clients?.length}
        action={
          <button type="button" className={btnPrimary} onClick={() => openPanel(EMPTY_CLIENT)}>
            <Icon d="M12 5v14M5 12h14" size={16} />
            Nouveau client
          </button>
        }
      />

      {error && <Notice>{error}</Notice>}

      <div className="flex flex-wrap items-center gap-2">
        <label className="flex min-h-10 flex-[0_1_340px] items-center gap-2 rounded-[10px] border border-field bg-white px-3 focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/20">
          <Icon d="M11 18a7 7 0 100-14 7 7 0 000 14zM20 20l-4-4" size={16} className="text-muted" />
          <span className="sr-only">Rechercher un client</span>
          <input
            type="search"
            placeholder="Rechercher un client, un site, un SIRET"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="min-w-0 flex-1 border-0 bg-transparent font-sans text-[14px] text-ink outline-none"
          />
        </label>
        <label>
          <span className="sr-only">Filtrer par module</span>
          <select value={module} onChange={(e) => setModule(e.target.value)} className={`${inputClass} w-auto cursor-pointer text-[13px] text-nav`}>
            <option value="">Module : tous</option>
            {modules.map((m) => (
              <option key={m} value={m}>
                Module : {moduleName(m)}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className={`${cardClass} overflow-x-auto`}>
        <table className="w-full min-w-[820px] border-collapse">
          <thead>
            <tr>
              <th className={thClass}>Client</th>
              <th className={thClass}>Contact</th>
              <th className={thClass}>Sites</th>
              <th className={thClass}>Utilisateurs</th>
              <th className={thClass}>Modules</th>
              <th className={thClass}>Créé le</th>
            </tr>
          </thead>
          <tbody>
            {shown === undefined &&
              !error &&
              [0, 1, 2].map((i) => (
                <tr key={i}>
                  <td colSpan={6} className={tdClass}>
                    <div className="h-[34px] animate-pulse rounded-lg bg-line-soft" />
                  </td>
                </tr>
              ))}
            {shown?.length === 0 && (
              <tr>
                <td colSpan={6} className={`${tdClass} py-10 text-center text-muted`}>
                  {clients?.length === 0 ? (
                    <>
                      Aucun client pour l'instant.{" "}
                      <button type="button" className={`${btnSecondary} ml-2`} onClick={() => openPanel(EMPTY_CLIENT)}>
                        Créer le premier
                      </button>
                    </>
                  ) : (
                    "Aucun client ne correspond à la recherche."
                  )}
                </td>
              </tr>
            )}
            {shown?.map((c) => (
              <tr key={c.id} className="hover:bg-[#fafbfc]">
                <td className={tdClass}>
                  <div className="flex items-center gap-3">
                    <Avatar name={c.name} />
                    <div>
                      <Link to={`/administration/clients/${c.id}`} className="font-semibold text-ink no-underline hover:text-primary-strong hover:underline">
                        {c.name}
                      </Link>
                      {c.siret && <div className="text-xs text-muted">SIRET {formatSiret(c.siret)}</div>}
                    </div>
                  </div>
                </td>
                <td className={tdClass}>
                  {c.contact_name || c.contact_email ? (
                    <>
                      <div>{c.contact_name}</div>
                      <div className="text-xs text-muted">{c.contact_email}</div>
                    </>
                  ) : (
                    <span className="text-muted">—</span>
                  )}
                </td>
                <td className={tdClass}>{c.sites.length}</td>
                <td className={tdClass}>{c.users.length}</td>
                <td className={tdClass}>
                  <div className="flex flex-wrap gap-1.5">
                    {clientModules(c).map((m) => (
                      <span key={m} className="whitespace-nowrap rounded-full bg-line-soft px-[9px] py-0.5 text-xs font-medium text-nav">
                        {moduleName(m)}
                      </span>
                    ))}
                    {c.sites.length > 0 && clientModules(c).length === 0 && <span className="text-muted">—</span>}
                  </div>
                </td>
                <td className={`${tdClass} whitespace-nowrap text-nav`}>{formatDate(c.created_at)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {creating && (
        <Panel
          title="Nouveau client"
          onClose={() => openPanel(null)}
          footer={
            <>
              <button type="button" className={btnSecondary} onClick={() => openPanel(null)}>
                Annuler
              </button>
              <button type="submit" form={formId} className={`${btnPrimary} !min-h-[42px]`}>
                Créer le client
              </button>
            </>
          }
        >
          {formError && <Notice>{formError}</Notice>}
          <ClientForm id={formId} values={creating} onChange={setCreating} onSubmit={() => create(creating)} creating />
        </Panel>
      )}

      <Toast message={toast} onDone={() => setToast(null)} />
    </main>
  );
}
