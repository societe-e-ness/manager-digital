import { useCallback, useEffect, useState } from 'react'
import { useSearchParams } from 'react-router'
import { API } from '../api.ts'
import { Icon, useShell, type Site, type User } from '../Layout.tsx'
import {
  Avatar,
  Notice,
  Panel,
  Pill,
  Toast,
  btnDanger,
  btnPrimary,
  btnSecondary,
  btnSmall,
  cardClass,
  inputClass,
  sendJson,
  tdClass,
  thClass,
} from './administration.tsx'

type ResourceType = 'FACEBOOK_PAGE' | 'INSTAGRAM_ACCOUNT' | 'AD_ACCOUNT'
type Resource = {
  id: number
  type: ResourceType
  name: string
  site_id: number | null
  attached_elsewhere: boolean
  accessible: boolean
}
type Integration = {
  id: number
  status: 'ACTIVE' | 'EXPIRED' | 'REVOKED'
  created_by: { email: string; name: string | null }
  resources: Resource[]
}

const NETWORKS: Record<ResourceType, { label: string; className: string }> = {
  FACEBOOK_PAGE: { label: 'Facebook', className: 'bg-facebook-soft text-facebook' },
  INSTAGRAM_ACCOUNT: { label: 'Instagram', className: 'bg-instagram-soft text-instagram' },
  AD_ACCOUNT: { label: 'Publicité', className: 'bg-line-soft text-nav' },
}
const STATUSES = {
  ACTIVE: { label: 'Active', tone: 'success' },
  EXPIRED: { label: 'Expirée', tone: 'danger' },
  REVOKED: { label: 'Révoquée', tone: 'danger' },
} as const

const SOON = 'Disponible prochainement'

// les erreurs de l'API, d'après leur `type` stable ; à défaut, le `detail` renvoyé par l'API
const MESSAGES: Record<string, string> = {
  'missing-feature': "Vous n'avez pas le droit de gérer les réseaux sociaux de ce Client.",
  'agency-only': "Action réservée à l'agence.",
  'resource-already-attached': 'Cette page est déjà rattachée à un autre site : détachez-la d’abord.',
  'resource-not-reachable': 'Aucun compte Meta de ce Client ne mène à cette page.',
  'not-integration-owner': 'Seule la personne qui a connecté ce compte, ou l’agence, peut le déconnecter.',
  'meta-consent-refused': 'La connexion à Meta a été annulée.',
  'oauth-state-mismatch': 'La connexion Meta a été lancée depuis une autre session : recommencez.',
  'oauth-state-invalid': 'La connexion Meta a expiré : recommencez.',
  'meta-unavailable': 'Meta est injoignable pour le moment : réessayez plus tard.',
  'meta-connection-failed': 'Meta a refusé la connexion : réessayez, ou vérifiez les permissions accordées.',
  'internal-error': 'Erreur interne du Manager Digital : réessayez plus tard.',
}

type Result<T> = { data: T } | { error: string }

/** Appel à l'API avec le cookie de session ; sans session, retour à la connexion puis ici. */
async function api<T>(path: string, init: RequestInit = {}): Promise<Result<T>> {
  try {
    const res = await fetch(`${API}${path}`, { credentials: 'include', ...init })
    if (res.status === 401) {
      window.location.replace(`/connexion?returnTo=${encodeURIComponent(window.location.pathname + window.location.search)}`)
      return { error: '' }
    }
    if (!res.ok) {
      const body = await res.json().catch(() => null)
      return { error: MESSAGES[body?.type] ?? body?.detail ?? `Erreur ${res.status}` }
    }
    return { data: res.status === 204 ? (undefined as T) : await res.json() }
  } catch {
    return { error: 'Manager Digital injoignable : réessayez dans un instant.' }
  }
}

/**
 * Réseaux sociaux du Client du Site choisi dans le menu. Seul l'onglet « Comptes connectés » est branché :
 * les Publications ne sont lisibles qu'avec le jeton du Plugin WP (/plugin/publications), pas avec la session.
 */
export function ReseauxSociauxPage() {
  const { user, sites, site, chooseSite } = useShell()
  const [params, setParams] = useSearchParams()
  // retour de Meta : ?clientId=…&connexion=ok ou &erreur=<type>
  const [toast, setToast] = useState<string | null>(() =>
    params.get('connexion') === 'ok' ? 'Compte Meta connecté : ses pages sont listées ci-dessous.' : null,
  )
  const [metaError] = useState(() => {
    const error = params.get('erreur')
    return error ? (MESSAGES[error] ?? 'La connexion à Meta a échoué.') : null
  })

  // au retour de Meta, le menu passe sur un Site du Client concerné ; puis l'URL est nettoyée,
  // pour que le message ne revienne pas à l'actualisation
  const returned = sites?.find((s) => s.clientId === Number(params.get('clientId'))) ?? null
  useEffect(() => {
    if (sites === null || params.size === 0) return
    if (returned && returned.clientId !== site?.clientId) chooseSite(returned.id)
    setParams({}, { replace: true })
  }, [sites]) // une fois les Sites connus

  const current = returned ?? site
  const clientSites = current ? (sites ?? []).filter((s) => s.clientId === current.clientId) : []

  return (
    <main className="flex max-w-[1240px] flex-col gap-5 px-4 pb-12 pt-7 md:px-9">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="text-[13px] text-muted">{current ? `${current.clientName} · ${current.domain}` : ' '}</div>
          <h1 className="mb-0 mt-1 text-[26px] font-bold tracking-[-.01em]">Réseaux sociaux</h1>
        </div>
        <button
          type="button"
          disabled
          title={SOON}
          className="inline-flex min-h-11 cursor-not-allowed items-center gap-2 rounded-[10px] border-0 bg-primary px-[18px] font-sans text-[14px] font-semibold text-white opacity-50"
        >
          <Icon d="M12 5v14M5 12h14" size={16} />
          Nouvelle publication
          <span className="rounded-full bg-white/20 px-2 text-[11px]">Bientôt</span>
        </button>
      </div>

      <div role="tablist" aria-label="Réseaux sociaux" className="flex gap-6 border-b border-line">
        {['Publications', 'Calendrier'].map((label) => (
          <button
            key={label}
            type="button"
            role="tab"
            aria-selected={false}
            disabled
            title={SOON}
            className="flex min-h-11 cursor-not-allowed items-center gap-2 border-0 bg-transparent p-0 font-sans text-[14px] text-muted"
          >
            {label}
            <span className="text-[11px]">Bientôt</span>
          </button>
        ))}
        <button
          type="button"
          role="tab"
          aria-selected
          id="tab-comptes"
          aria-controls="panel-comptes"
          className="-mb-px min-h-11 cursor-default border-0 border-b-2 border-solid border-primary bg-transparent p-0 font-sans text-[14px] font-semibold text-ink"
        >
          Comptes connectés
        </button>
      </div>

      <div role="tabpanel" id="panel-comptes" aria-labelledby="tab-comptes" className="flex flex-col gap-5">
        {metaError && <Notice>{metaError}</Notice>}
        {sites === null ? (
          <div className="h-40 animate-pulse rounded-[18px] bg-line-soft" />
        ) : current === null ? (
          <div className={`${cardClass} px-5 py-8 text-center text-muted`}>Aucun site n'est encore rattaché à votre compte.</div>
        ) : (
          <ConnectedAccounts key={current.clientId} user={user} site={current} clientSites={clientSites} onSuccess={setToast} />
        )}
      </div>

      <Toast message={toast} onDone={() => setToast(null)} />
    </main>
  )
}

/** Les Intégrations Meta du Client et les Ressources qu'elles atteignent, à rattacher aux Sites. */
function ConnectedAccounts(props: { user: User; site: Site; clientSites: Site[]; onSuccess: (message: string) => void }) {
  const { user, site, clientSites, onSuccess } = props
  const clientId = site.clientId
  const [integrations, setIntegrations] = useState<Integration[] | null>(null)
  const [resources, setResources] = useState<Resource[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [disconnecting, setDisconnecting] = useState<Integration | null>(null)

  const reload = useCallback(async () => {
    const [i, r] = await Promise.all([
      api<Integration[]>(`/integrations?clientId=${clientId}`),
      api<Resource[]>(`/integrations/resources?clientId=${clientId}`),
    ])
    if ('error' in i || 'error' in r) {
      setError('error' in i ? i.error : 'error' in r ? r.error : null)
      setIntegrations([])
      setResources([])
      return
    }
    setIntegrations(i.data)
    setResources(r.data)
  }, [clientId])

  useEffect(() => {
    reload()
  }, [reload])

  /** Une action, puis les listes à jour ; en cas d'erreur, le message de l'API. */
  async function act(path: string, init: RequestInit, success: string) {
    setBusy(true)
    const result = await api(path, init)
    if ('error' in result) setError(result.error)
    else {
      setError(null)
      onSuccess(success)
    }
    await reload()
    setBusy(false)
  }

  const domainOf = (siteId: number) => clientSites.find((s) => s.id === siteId)?.domain ?? `Site ${siteId}`
  // un Utilisateur client ne déconnecte que ses propres comptes ; l'agence, tous
  const canDisconnect = (i: Integration) => user.type === 'AGENCY' || i.created_by.email === user.email

  return (
    <>
      {error && <Notice>{error}</Notice>}

      <section className={cardClass}>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4">
          <div>
            <h2 className="section-title m-0">Comptes Meta</h2>
            <p className="m-0 text-[13px] text-muted">Les accès Facebook et Instagram donnés au Manager Digital pour {site.clientName}.</p>
          </div>
          <button
            type="button"
            className={btnPrimary}
            // navigation complète : l'API redirige vers Meta, qui revient sur cette page
            onClick={() => (window.location.href = `${API}/integrations/oauth/connect?clientId=${clientId}`)}
          >
            <Icon d="M12 5v14M5 12h14" size={16} />
            Connecter un compte Meta
          </button>
        </div>
        {integrations === null ? (
          <div className="m-5 h-16 animate-pulse rounded-lg bg-line-soft" />
        ) : integrations.length === 0 ? (
          <p className="m-0 px-5 py-8 text-center text-muted">Aucun compte Meta connecté pour ce Client.</p>
        ) : (
          <ul className="m-0 list-none p-0">
            {integrations.map((i) => {
              const who = i.created_by.name ?? i.created_by.email
              return (
                <li key={i.id} className="flex flex-wrap items-center gap-3 border-b border-line-soft px-5 py-3.5 last:border-b-0">
                  <Avatar name={who} round />
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-medium">{who}</div>
                    <div className="text-[13px] text-muted">{i.resources.length} {i.resources.length > 1 ? 'pages et comptes' : 'page ou compte'}</div>
                  </div>
                  <Pill tone={STATUSES[i.status].tone}>{STATUSES[i.status].label}</Pill>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={busy}
                      className={`${btnSecondary} ${btnSmall}`}
                      onClick={() => act(`/integrations/${i.id}/resources/sync`, { method: 'POST' }, 'Liste des pages mise à jour.')}
                    >
                      Actualiser
                    </button>
                    {canDisconnect(i) && (
                      <button type="button" disabled={busy} className={`${btnDanger} ${btnSmall}`} onClick={() => setDisconnecting(i)}>
                        Déconnecter
                      </button>
                    )}
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </section>

      <section className={cardClass}>
        <div className="border-b border-line px-5 py-4">
          <h2 className="section-title m-0">Pages et comptes</h2>
          <p className="m-0 text-[13px] text-muted">Rattachez chaque page à un site : ses actualités pourront y être diffusées.</p>
        </div>
        {resources === null ? (
          <div className="m-5 h-24 animate-pulse rounded-lg bg-line-soft" />
        ) : resources.length === 0 ? (
          <p className="m-0 px-5 py-8 text-center text-muted">Connectez un compte Meta pour voir ses pages et comptes.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] border-collapse">
              <thead>
                <tr>
                  <th className={thClass}>Réseau</th>
                  <th className={thClass}>Nom</th>
                  <th className={thClass}>Site</th>
                  <th className={thClass}>État</th>
                  <th className={`${thClass} text-right`}>
                    <span className="sr-only">Action</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {resources.map((r) => (
                  <tr key={r.id}>
                    <td className={tdClass}>
                      <span className={`inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ${NETWORKS[r.type].className}`}>
                        {NETWORKS[r.type].label}
                      </span>
                    </td>
                    <td className={`${tdClass} font-medium`}>{r.name}</td>
                    <td className={tdClass}>
                      {r.attached_elsewhere ? (
                        <Pill>Autre Client</Pill>
                      ) : r.site_id ? (
                        <Pill tone="primary">{domainOf(r.site_id)}</Pill>
                      ) : (
                        <span className="text-muted">Non rattachée</span>
                      )}
                    </td>
                    <td className={tdClass}>
                      {r.accessible ? <Pill tone="success">Active</Pill> : <Pill tone="danger">À reconnecter</Pill>}
                    </td>
                    <td className={`${tdClass} text-right`}>
                      {r.attached_elsewhere ? null : r.site_id ? (
                        <button
                          type="button"
                          disabled={busy}
                          className={`${btnSecondary} ${btnSmall}`}
                          onClick={() => act(`/integrations/resources/${r.id}`, sendJson('PATCH', { siteId: null }), `${r.name} détachée.`)}
                        >
                          Détacher
                        </button>
                      ) : (
                        <select
                          aria-label={`Rattacher ${r.name} à un site`}
                          value=""
                          disabled={busy}
                          className={`${inputClass} !min-h-9 !w-auto`}
                          onChange={(e) =>
                            act(`/integrations/resources/${r.id}`, sendJson('PATCH', { siteId: Number(e.target.value) }), `${r.name} rattachée.`)
                          }
                        >
                          <option value="" disabled>
                            Rattacher à…
                          </option>
                          {clientSites.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.domain}
                            </option>
                          ))}
                        </select>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {disconnecting && (
        <Panel
          center
          title="Déconnecter le compte Meta"
          onClose={() => setDisconnecting(null)}
          footer={
            <>
              <button type="button" className={btnSecondary} onClick={() => setDisconnecting(null)}>
                Annuler
              </button>
              <button
                type="button"
                disabled={busy}
                className={btnDanger}
                onClick={async () => {
                  const target = disconnecting
                  setDisconnecting(null)
                  await act(`/integrations/${target.id}`, { method: 'DELETE' }, 'Compte Meta déconnecté.')
                }}
              >
                Déconnecter
              </button>
            </>
          }
        >
          <p className="m-0 text-nav">
            Déconnecter le compte de {disconnecting.created_by.name ?? disconnecting.created_by.email} ? Les pages et comptes que seul ce compte
            atteignait ne pourront plus recevoir de publications, jusqu'à une nouvelle connexion.
          </p>
        </Panel>
      )}
    </>
  )
}
