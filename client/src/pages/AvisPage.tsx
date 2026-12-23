import { useCallback, useEffect, useState } from 'react'
import { useSearchParams } from 'react-router'
import { API } from '../api.ts'
import { Icon, useShell, type Site } from '../Layout.tsx'
import { Avatar, Notice, Pill, Toast, btnPrimary, cardClass } from './administration.tsx'

type Integration = {
  id: number
  status: 'ACTIVE' | 'EXPIRED' | 'REVOKED'
  created_by: { email: string; name: string | null }
  resources: { id: number }[]
}
type GoogleIntegrations = { enabled: boolean; integrations: Integration[] }

const STATUSES = {
  ACTIVE: { label: 'Active', tone: 'success' },
  EXPIRED: { label: 'Expirée', tone: 'danger' },
  REVOKED: { label: 'Révoquée', tone: 'danger' },
} as const

const SOON = 'Disponible prochainement'

// les erreurs de l'API, d'après leur `type` stable ; à défaut, le `detail` renvoyé par l'API
const MESSAGES: Record<string, string> = {
  'missing-feature': "Vous n'avez pas le droit de gérer les fiches Google de ce Client.",
  'agency-only': "Action réservée à l'agence.",
  'google-consent-refused': 'La connexion à Google a été annulée.',
  'oauth-state-mismatch': 'La connexion Google a été lancée depuis une autre session : recommencez.',
  'oauth-state-invalid': 'La connexion Google a expiré : recommencez.',
  'google-unavailable': 'Google est injoignable pour le moment : réessayez plus tard.',
  'google-connection-failed': 'Google a refusé la connexion : réessayez, ou vérifiez les autorisations accordées.',
  'internal-error': 'Erreur interne du Manager Digital : réessayez plus tard.',
}

type Result<T> = { data: T } | { error: string }

/** Appel à l'API avec le cookie de session ; sans session, retour à la connexion puis ici. */
async function api<T>(path: string): Promise<Result<T>> {
  try {
    const res = await fetch(`${API}${path}`, { credentials: 'include' })
    if (res.status === 401) {
      window.location.replace(`/connexion?returnTo=${encodeURIComponent(window.location.pathname + window.location.search)}`)
      return { error: '' }
    }
    if (!res.ok) {
      const body = await res.json().catch(() => null)
      return { error: MESSAGES[body?.type] ?? body?.detail ?? `Erreur ${res.status}` }
    }
    return { data: await res.json() }
  } catch {
    return { error: 'Manager Digital injoignable : réessayez dans un instant.' }
  }
}

/**
 * Avis clients du Site choisi dans le menu. Seul l'onglet « Compte Google » est branché pour l'instant
 * (spec Avis Google, feature 1) : la liste des Avis et la vue synthétique viennent ensuite.
 */
export function AvisPage() {
  const { sites, site, chooseSite } = useShell()
  const [params, setParams] = useSearchParams()
  // retour de Google : ?clientId=…&connexion=ok ou &erreur=<type>
  const [toast, setToast] = useState<string | null>(() => (params.get('connexion') === 'ok' ? 'Compte Google connecté.' : null))
  const [googleError] = useState(() => {
    const error = params.get('erreur')
    return error ? (MESSAGES[error] ?? 'La connexion à Google a échoué.') : null
  })

  // au retour de Google, le menu passe sur un Site du Client concerné ; puis l'URL est nettoyée,
  // pour que le message ne revienne pas à l'actualisation
  const returned = sites?.find((s) => s.clientId === Number(params.get('clientId'))) ?? null
  useEffect(() => {
    if (sites === null || params.size === 0) return
    if (returned && returned.clientId !== site?.clientId) chooseSite(returned.id)
    setParams({}, { replace: true })
  }, [sites]) // une fois les Sites connus

  const current = returned ?? site

  return (
    <main className="flex max-w-[1240px] flex-col gap-5 px-4 pb-12 pt-7 md:px-9">
      <div>
        <div className="text-[13px] text-muted">{current ? `${current.clientName} · ${current.domain}` : ' '}</div>
        <h1 className="mb-0 mt-1 text-[26px] font-bold tracking-[-.01em]">Avis clients</h1>
      </div>

      <div role="tablist" aria-label="Avis clients" className="flex gap-6 border-b border-line">
        {['Avis', 'Vue synthétique'].map((label) => (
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
          id="tab-google"
          aria-controls="panel-google"
          className="-mb-px min-h-11 cursor-default border-0 border-b-2 border-solid border-primary bg-transparent p-0 font-sans text-[14px] font-semibold text-ink"
        >
          Compte Google
        </button>
      </div>

      <div role="tabpanel" id="panel-google" aria-labelledby="tab-google" className="flex flex-col gap-5">
        {googleError && <Notice>{googleError}</Notice>}
        {sites === null ? (
          <div className="h-40 animate-pulse rounded-[18px] bg-line-soft" />
        ) : current === null ? (
          <div className={`${cardClass} px-5 py-8 text-center text-muted`}>Aucun site n'est encore rattaché à votre compte.</div>
        ) : (
          <GoogleAccounts key={current.clientId} site={current} />
        )}
      </div>

      <Toast message={toast} onDone={() => setToast(null)} />
    </main>
  )
}

/** Les Intégrations Google du Client, et le bouton pour en connecter une. */
function GoogleAccounts({ site }: { site: Site }) {
  const clientId = site.clientId
  const [google, setGoogle] = useState<GoogleIntegrations | null>(null)
  const [error, setError] = useState<string | null>(null)

  const reload = useCallback(async () => {
    const result = await api<GoogleIntegrations>(`/integrations/google?clientId=${clientId}`)
    if ('error' in result) {
      setError(result.error)
      setGoogle({ enabled: false, integrations: [] })
      return
    }
    setGoogle(result.data)
  }, [clientId])

  useEffect(() => {
    reload()
  }, [reload])

  return (
    <>
      {error && <Notice>{error}</Notice>}

      <section className={cardClass}>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4">
          <div>
            <h2 className="section-title m-0">Comptes Google</h2>
            <p className="m-0 text-[13px] text-muted">Les accès Google donnés au Manager Digital pour lire les fiches et les avis de {site.clientName}.</p>
          </div>
          {google?.enabled && (
            <button
              type="button"
              className={btnPrimary}
              // navigation complète : l'API redirige vers Google, qui revient sur cette page
              onClick={() => (window.location.href = `${API}/integrations/google/oauth/connect?clientId=${clientId}`)}
            >
              <Icon d="M12 5v14M5 12h14" size={16} />
              Connecter un compte Google
            </button>
          )}
        </div>
        {google === null ? (
          <div className="m-5 h-16 animate-pulse rounded-lg bg-line-soft" />
        ) : !google.enabled && !error ? (
          <p className="m-0 px-5 py-8 text-center text-muted">La connexion à Google n'est pas encore configurée sur ce serveur.</p>
        ) : google.integrations.length === 0 ? (
          <p className="m-0 px-5 py-8 text-center text-muted">Aucun compte Google connecté pour ce Client.</p>
        ) : (
          <ul className="m-0 list-none p-0">
            {google.integrations.map((i) => {
              const who = i.created_by.name ?? i.created_by.email
              return (
                <li key={i.id} className="flex flex-wrap items-center gap-3 border-b border-line-soft px-5 py-3.5 last:border-b-0">
                  <Avatar name={who} round />
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-medium">{who}</div>
                    <div className="text-[13px] text-muted">
                      {i.resources.length} {i.resources.length > 1 ? 'fiches Google' : 'fiche Google'}
                    </div>
                  </div>
                  <Pill tone={STATUSES[i.status].tone}>{STATUSES[i.status].label}</Pill>
                </li>
              )
            })}
          </ul>
        )}
      </section>
    </>
  )
}
