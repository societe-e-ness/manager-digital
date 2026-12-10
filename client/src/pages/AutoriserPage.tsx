import { useEffect, useState } from 'react'
import { useLocation } from 'react-router'
import { API } from '../api.ts'
import { btnPrimary, btnSecondary, Notice } from './administration.tsx'
import { AuthCard, Spinner } from './ConnexionPage.tsx'

type Site = { id: number; domain: string; client: string }
type Context = { client: string; redirectHost: string; sites: Site[] }

const UNREACHABLE = 'Manager Digital injoignable, réessayez dans un instant'

/** Pas (ou plus) connecté : connexion, puis retour ici. */
function goToLogin(search: string) {
  window.location.replace(`/connexion?returnTo=${encodeURIComponent(`/autoriser${search}`)}`)
}

/** Le `detail` d'une erreur Problem Details, ou un message générique si la réponse n'en est pas une. */
async function problemDetail(res: Response) {
  const body = await res.json().catch(() => null)
  return body?.detail ?? `erreur ${res.status}`
}

/**
 * Autorisation du Plugin WP (OAuth) : l'API y envoie l'utilisateur avec la demande du Plugin WP
 * dans l'URL. Il choisit le Site, puis l'API renvoie vers le Plugin WP avec un code (ou un refus).
 */
export function AutoriserPage() {
  const { search } = useLocation()
  const [context, setContext] = useState<Context | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [siteId, setSiteId] = useState<number | null>(null)

  useEffect(() => {
    fetch(`${API}/oauth/consent${search}`, { credentials: 'include' })
      .then(async (res) => {
        if (res.status === 401) return goToLogin(search)
        if (!res.ok) return setError(await problemDetail(res))
        const body: Context = await res.json()
        setContext(body)
        if (body.sites.length === 1) setSiteId(body.sites[0].id)
      })
      .catch(() => setError(UNREACHABLE))
  }, [search])

  async function decide(decision: 'allow' | 'deny') {
    try {
      const res = await fetch(`${API}/oauth/consent`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...Object.fromEntries(new URLSearchParams(search)), decision, siteId }),
      })
      if (res.status === 401) return goToLogin(search)
      if (!res.ok) return setError(await problemDetail(res))
      window.location.href = (await res.json()).redirectTo
    } catch {
      setError(UNREACHABLE)
    }
  }

  if (error)
    return (
      <AuthCard title="Autorisation du Plugin WP">
        <Notice>Autorisation impossible : {error}</Notice>
      </AuthCard>
    )
  if (!context)
    return (
      <AuthCard title="Autorisation du Plugin WP">
        <div role="status" className="flex items-center gap-2.5 text-muted">
          <Spinner />
          Chargement de la demande…
        </div>
      </AuthCard>
    )

  return (
    <AuthCard
      title={`Autoriser le ${context.client}`}
      subtitle={
        <>
          Le {context.client} installé sur <strong className="text-ink">{context.redirectHost}</strong> demande à agir en votre nom sur ce site.
        </>
      }
    >
      {context.sites.length === 0 ? (
        <Notice>Aucun de vos sites ne correspond à {context.redirectHost}.</Notice>
      ) : (
        <fieldset className="m-0 flex flex-col gap-2 border-0 p-0">
          <legend className="mb-2 text-[13px] font-medium">Site concerné</legend>
          {context.sites.map((site) => (
            <label
              key={site.id}
              className={`flex cursor-pointer items-center gap-2.5 rounded-[10px] border p-3 ${
                siteId === site.id ? 'border-primary bg-lime-soft' : 'border-line hover:bg-page'
              }`}
            >
              <input type="radio" name="site" className="h-4 w-4 accent-primary" checked={siteId === site.id} onChange={() => setSiteId(site.id)} />
              <span className="min-w-0">
                <span className="block font-medium">{site.domain}</span>
                <span className="block text-xs text-muted">{site.client}</span>
              </span>
            </label>
          ))}
        </fieldset>
      )}
      <div className="flex flex-wrap justify-end gap-2.5">
        <button type="button" className={btnSecondary} onClick={() => decide('deny')}>
          Refuser
        </button>
        <button type="button" className={btnPrimary} disabled={siteId === null} onClick={() => decide('allow')}>
          Autoriser
        </button>
      </div>
    </AuthCard>
  )
}
