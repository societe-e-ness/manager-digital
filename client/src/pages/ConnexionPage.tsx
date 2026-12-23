import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router'
import { API } from '../api.ts'
import { Icon } from '../Layout.tsx'
import { btnPrimary, btnSecondary, Field, inputClass, Notice } from './administration.tsx'

/** Seul un chemin local est un retour acceptable, sinon c'est une redirection ouverte. */
function safeReturnTo(path: string | null) {
  return path && /^\/(?![/\\])/.test(path) && !path.includes('\\') ? path : '/'
}

/** Le message d'un échec de connexion SSO, d'après le type d'erreur renvoyé par l'API. */
function loginError(type: string | null) {
  if (!type) return null
  return type === 'user-disabled'
    ? "Votre accès au Manager Digital a été désactivé. Contactez l'agence."
    : 'La connexion a échoué, réessayez.'
}

const UNREACHABLE = 'Manager Digital injoignable : réessayez dans un instant.'

/** La carte centrée des pages hors shell (connexion, autorisation du Plugin WP). */
export function AuthCard({ title, subtitle, children }: { title: ReactNode; subtitle?: ReactNode; children: ReactNode }) {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 px-4 py-10 font-sans text-[14px] leading-[1.45] text-ink">
      <div className="flex w-full max-w-[420px] flex-col gap-5 rounded-[18px] border border-line bg-white px-7 py-8">
        <div className="flex items-center gap-2.5">
          <img src="/logo.svg" alt="" className="h-8 w-8" />
          <div className="text-[15px] font-bold">Manager Digital</div>
        </div>
        <div>
          <h1 className="m-0 text-[22px] font-bold tracking-[-.01em]">{title}</h1>
          {subtitle && <div className="mt-1 text-muted">{subtitle}</div>}
        </div>
        {children}
      </div>
      <Link to="/confidentialite" className="text-[13px] text-muted no-underline hover:text-ink hover:underline">
        Politique de confidentialité
      </Link>
    </main>
  )
}

export function Spinner() {
  return (
    <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" className="animate-spin text-primary">
      <path d="M12 3a9 9 0 109 9" strokeLinecap="round" />
    </svg>
  )
}

/**
 * Connexion : SSO auth.eness (voie principale), ou lien magique en secours (ADR 0001). Après connexion,
 * retour vers `returnTo` (par exemple l'autorisation du Plugin WP). Le lien magique arrive ici avec `token`.
 * Avec `revue`, un champ de code d'accès pour les testeurs de l'App Review Meta (ADR 0004).
 */
export function ConnexionPage() {
  const [params] = useSearchParams()
  const returnTo = safeReturnTo(params.get('returnTo'))
  const token = params.get('token')
  const [error, setError] = useState<string | null>(loginError(params.get('erreur')))
  // le secours par e-mail : replié par défaut, le SSO reste la voie principale
  const [fallbackOpen, setFallbackOpen] = useState(false)
  const [email, setEmail] = useState('')
  const [sent, setSent] = useState(false)
  // accès de revue Meta : le champ n'apparaît qu'avec ?revue, la page des autres ne change pas
  const review = params.has('revue')
  const [code, setCode] = useState('')
  // le jeton ne sert qu'une fois : pas de seconde validation (StrictMode, nouveau rendu)
  const verified = useRef(false)
  const fallbackId = useId()

  // lien magique : on envoie le jeton à l'API (jamais un simple GET, voir AuthController)
  useEffect(() => {
    if (!token || verified.current) return
    verified.current = true
    fetch(`${API}/auth/magic-link/verify`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token }),
    })
      .then((res) => {
        if (res.ok) return window.location.replace(returnTo)
        setError('Ce lien a expiré ou a déjà servi : demandez-en un nouveau ci-dessous.')
        setFallbackOpen(true)
      })
      .catch(() => setError(UNREACHABLE))
  }, [token, returnTo])

  async function sendMagicLink(event: FormEvent) {
    event.preventDefault()
    setError(null)
    try {
      // réponse neutre de l'API : on ne dit pas si l'adresse est connue
      await fetch(`${API}/auth/magic-link`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, returnTo }),
      })
      setSent(true)
    } catch {
      setError(UNREACHABLE)
    }
  }

  async function sendReviewCode(event: FormEvent) {
    event.preventDefault()
    setError(null)
    try {
      const res = await fetch(`${API}/auth/review-code`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: code.trim() }),
      })
      if (res.ok) return window.location.replace(returnTo)
      setError(res.status === 401 ? "Code d'accès invalide." : 'La connexion a échoué, réessayez.')
    } catch {
      setError(UNREACHABLE)
    }
  }

  if (token && !error)
    return (
      <AuthCard title="Connexion en cours…">
        <div role="status" className="flex items-center gap-2.5 text-muted">
          <Spinner />
          Vérification de votre lien de connexion.
        </div>
      </AuthCard>
    )

  return (
    <AuthCard title="Connexion" subtitle="Accédez au pilotage de vos sites.">
      {error && <Notice>{error}</Notice>}

      {review && (
        <form onSubmit={sendReviewCode} className="flex flex-col gap-3.5 border-b border-line pb-5">
          <Field label="Code d'accès">
            <input
              required
              autoFocus
              autoComplete="off"
              spellCheck={false}
              className={inputClass}
              value={code}
              onChange={(e) => setCode(e.target.value)}
            />
          </Field>
          <button type="submit" className={`${btnPrimary} w-full`}>
            Se connecter
          </button>
        </form>
      )}

      <button
        type="button"
        className={`${btnPrimary} w-full`}
        // navigation complète (pas un fetch) : l'API redirige vers auth.eness, qui revient ici
        onClick={() => (window.location.href = `${API}/auth/sso/login?returnTo=${encodeURIComponent(returnTo)}`)}
      >
        Se connecter avec le compte eness
        <Icon d="M5 12h14M13 6l6 6-6 6" size={16} />
      </button>

      <div className="border-t border-line pt-4">
        <button
          type="button"
          aria-expanded={fallbackOpen}
          aria-controls={fallbackId}
          onClick={() => setFallbackOpen(!fallbackOpen)}
          className="flex w-full cursor-pointer items-center justify-between border-0 bg-transparent p-0 font-sans text-[14px] font-medium text-nav hover:text-ink"
        >
          Le SSO ne répond pas ?
          <Icon d="M7 10l5 5 5-5" size={16} className={`text-muted transition-transform ${fallbackOpen ? 'rotate-180' : ''}`} />
        </button>

        {fallbackOpen && (
          <div id={fallbackId} className="mt-3.5 flex flex-col gap-3.5">
            {sent ? (
              <>
                <Notice tone="ok">Si cet e-mail est connu, un lien de connexion vient de vous être envoyé.</Notice>
                <button type="button" className={btnSecondary} onClick={() => setSent(false)}>
                  Renvoyer un lien
                </button>
              </>
            ) : (
              <form onSubmit={sendMagicLink} className="flex flex-col gap-3.5">
                <p className="m-0 text-[13px] text-muted">Recevez un lien de connexion par e-mail, valable une seule fois.</p>
                <Field label="E-mail">
                  <input
                    type="email"
                    required
                    autoFocus
                    autoComplete="email"
                    placeholder="vous@exemple.fr"
                    className={inputClass}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </Field>
                <button type="submit" className={btnSecondary}>
                  Recevoir un lien
                </button>
              </form>
            )}
          </div>
        )}
      </div>
    </AuthCard>
  )
}
