import { useEffect, useState, type ReactNode } from 'react'
import { Navigate, NavLink, Outlet, useLocation, useOutletContext } from 'react-router'
import { API } from './api.ts'

export type User = { id: number; email: string; name: string | null; type: 'AGENCY' | 'CLIENT' }
type Client = { id: number; name: string; sites: { id: number; domain: string }[] }
/** Un Site et son Client : le contexte de toute la page. */
export type Site = { id: number; domain: string; clientId: number; clientName: string }
/** Ce que le shell passe à la page affichée (useShell). `sites` vaut null tant qu'ils chargent. */
export type ShellContext = { user: User; sites: Site[] | null; site: Site | null }

export const useShell = () => useOutletContext<ShellContext>()

export type Feature = 'social' | 'reviews' | 'stats' | 'campaigns'
/**
 * Affichage d'un module dans la navigation et sur le tableau de bord. Décision produit en attente pour
 * un module non souscrit : « Bientôt » (soon) ou masqué (hidden) ; tout passe par ici pour basculer.
 * Pas encore de droits par Site côté API (GET /me/permissions manque) : seuls les réseaux sociaux sont ouverts.
 */
export function getNavState(feature: Feature): 'active' | 'soon' | 'hidden' {
  return feature === 'social' ? 'active' : 'soon'
}

const SITE_KEY = 'md.siteId' // dernier Site choisi, retrouvé au prochain passage

/** Le shell des pages connectées : barre latérale (sélecteur de Site, navigation, utilisateur) et la page. */
export function Layout() {
  const location = useLocation()
  // undefined = vérification en cours, null = non connecté
  const [user, setUser] = useState<User | null | undefined>(undefined)
  const [sites, setSites] = useState<Site[] | null>(null)
  const [siteId, setSiteId] = useState(() => Number(localStorage.getItem(SITE_KEY)) || null)
  const [menuOpen, setMenuOpen] = useState(false)

  useEffect(() => {
    fetch(`${API}/auth/me`, { credentials: 'include' })
      .then((res) => (res.ok ? res.json() : null))
      .then(setUser)
      .catch(() => setUser(null))
  }, [])

  useEffect(() => {
    if (!user) return
    fetch(`${API}/me/clients`, { credentials: 'include' })
      .then((res) => (res.ok ? res.json() : []))
      .then((clients: Client[]) =>
        setSites(clients.flatMap((c) => c.sites.map((s) => ({ ...s, clientId: c.id, clientName: c.name })))),
      )
      .catch(() => setSites([]))
  }, [user])

  // menu mobile : refermé à chaque changement de page
  useEffect(() => setMenuOpen(false), [location.pathname])

  async function logout() {
    const res = await fetch(`${API}/auth/logout`, { method: 'POST', credentials: 'include' })
    // session SSO : auth.eness propose de quitter le Manager Digital seul ou tous les services
    if (res.status === 200) {
      const { logoutUrl } = await res.json()
      window.location.href = logoutUrl
      return
    }
    setUser(null)
  }

  function chooseSite(id: number) {
    setSiteId(id)
    localStorage.setItem(SITE_KEY, String(id))
  }

  if (user === undefined) return <p className="p-8 font-sans text-muted">Vérification de la connexion…</p>
  if (user === null) {
    if (location.pathname === '/') return <LoginCard />
    return <Navigate to={`/connexion?returnTo=${encodeURIComponent(location.pathname + location.search)}`} replace />
  }

  const site = sites?.find((s) => s.id === siteId) ?? sites?.[0] ?? null
  const socialLink = `/reseaux-sociaux${site ? `?clientId=${site.clientId}` : ''}`

  return (
    <div className="min-h-screen font-sans text-[14px] leading-[1.45] text-ink md:flex">
      {/* en dessous de 768 px : barre du haut et menu plein écran */}
      <header className="flex h-14 items-center justify-between border-b border-line bg-white px-4 md:hidden">
        <Brand />
        <button
          type="button"
          aria-label="Ouvrir le menu"
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen(true)}
          className={iconButton}
        >
          <Icon d="M4 6h16M4 12h16M4 18h16" />
        </button>
      </header>

      <nav
        aria-label="Navigation principale"
        className={`${menuOpen ? 'flex' : 'hidden'} fixed inset-0 z-20 flex-col gap-5 overflow-y-auto bg-white px-3.5 py-5 md:sticky md:top-0 md:flex md:h-screen md:w-60 md:shrink-0 md:border-r md:border-line`}
      >
        <div className="flex items-center justify-between">
          <Brand />
          <button type="button" aria-label="Fermer le menu" onClick={() => setMenuOpen(false)} className={`${iconButton} md:hidden`}>
            <Icon d="M6 6l12 12M18 6L6 18" />
          </button>
        </div>

        <SitePicker sites={sites} site={site} onChange={chooseSite} />

        <NavGroup title="Pilotage">
          <NavItem to="/" end icon={ICONS.dashboard}>
            Tableau de bord
          </NavItem>
          <ModuleItem feature="social" to={socialLink} icon={ICONS.social}>
            Réseaux sociaux
          </ModuleItem>
          <ModuleItem feature="reviews" icon={ICONS.reviews}>
            Avis clients
          </ModuleItem>
          <ModuleItem feature="stats" icon={ICONS.stats}>
            Statistiques
          </ModuleItem>
          <ModuleItem feature="campaigns" icon={ICONS.campaigns}>
            Campagnes
          </ModuleItem>
        </NavGroup>

        {user.type === 'AGENCY' && (
          <NavGroup title="Agence">
            <NavItem to="/administration" icon={ICONS.admin}>
              Administration
            </NavItem>
          </NavGroup>
        )}

        <div className="mt-auto flex items-center gap-2.5 border-t border-line px-1.5 pt-3.5">
          <div className="flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-full bg-[#dce4f7] text-[13px] font-semibold text-primary-strong">
            {initials(user.name ?? user.email)}
          </div>
          <div className="min-w-0 flex-1">
            <div className="truncate text-[13px] font-semibold">{user.name ?? user.email}</div>
            <div className="truncate text-xs text-muted">{user.type === 'AGENCY' ? 'Agence' : (site?.clientName ?? 'Client')}</div>
          </div>
          <button type="button" aria-label="Se déconnecter" onClick={logout} className={iconButton}>
            <Icon d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4M16 17l5-5-5-5M21 12H9" />
          </button>
        </div>
      </nav>

      <div className="min-w-0 flex-1">
        <Outlet context={{ user, sites, site } satisfies ShellContext} />
      </div>
    </div>
  )
}

const iconButton =
  'flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border-0 bg-transparent text-muted hover:bg-page hover:text-ink'

function Brand() {
  return (
    <div className="flex items-center gap-2.5 px-1.5">
      <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-[13px] font-bold text-white">MD</div>
      <div className="text-[15px] font-bold">Manager Digital</div>
    </div>
  )
}

/** Le Site courant ; un <select> natif invisible par-dessus quand il y a le choix (clavier et mobile gratuits). */
function SitePicker({ sites, site, onChange }: { sites: Site[] | null; site: Site | null; onChange: (id: number) => void }) {
  if (sites === null) return <div className="h-[52px] animate-pulse rounded-[10px] bg-page" />
  if (!site) return <div className="rounded-[10px] border border-line px-3 py-2.5 text-muted">Aucun site</div>
  const choice = sites.length > 1
  return (
    <div className="relative flex min-h-[52px] w-full items-center gap-2.5 rounded-[10px] border border-line bg-[#f9fafb] px-3 py-2.5 focus-within:ring-2 focus-within:ring-primary">
      <div className="flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-md bg-primary-soft text-xs font-semibold uppercase text-primary-strong">
        {site.domain.charAt(0)}
      </div>
      <div className="min-w-0 flex-1">
        <div className="truncate font-semibold">{site.clientName}</div>
        <div className="truncate text-xs text-muted">{site.domain}</div>
      </div>
      {choice && (
        <>
          <Icon d="M7 10l5 5 5-5" size={16} className="text-muted" />
          <select
            aria-label="Changer de site"
            value={site.id}
            onChange={(e) => onChange(Number(e.target.value))}
            className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
          >
            {sites.map((s) => (
              <option key={s.id} value={s.id}>
                {s.clientName} · {s.domain}
              </option>
            ))}
          </select>
        </>
      )}
    </div>
  )
}

function NavGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5">
      <div className="px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[.06em] text-muted">{title}</div>
      {children}
    </div>
  )
}

const navRow = 'flex items-center gap-2.5 rounded-lg p-2.5 no-underline'

function NavItem({ to, end, icon, children }: { to: string; end?: boolean; icon: string; children: ReactNode }) {
  return (
    <NavLink
      to={to}
      end={end}
      className={({ isActive }) =>
        `${navRow} ${isActive ? 'bg-primary-soft font-semibold text-primary-strong' : 'text-nav hover:bg-page hover:text-ink'}`
      }
    >
      <Icon d={icon} />
      {children}
    </NavLink>
  )
}

/** Une entrée de module : lien, « Bientôt » ou rien, selon getNavState. */
function ModuleItem({ feature, to, icon, children }: { feature: Feature; to?: string; icon: string; children: ReactNode }) {
  const state = getNavState(feature)
  if (state === 'hidden') return null
  if (state === 'active' && to)
    return (
      <NavItem to={to} icon={icon}>
        {children}
      </NavItem>
    )
  return (
    <div className={`${navRow} text-muted`}>
      <Icon d={icon} />
      {children}
      <span className="ml-auto text-[11px]">Bientôt</span>
    </div>
  )
}

function initials(name: string) {
  const words = name.split(/[\s@.]+/).filter(Boolean)
  return ((words[0]?.[0] ?? '') + (words[1]?.[0] ?? '')).toUpperCase()
}

/** Icônes des maquettes (tracés lucide simplifiés). */
const ICONS = {
  dashboard: 'M3 3h7v9H3zM14 3h7v5h-7zM14 12h7v9h-7zM3 16h7v5H3z',
  social: 'M4 12v7a1 1 0 001 1h14a1 1 0 001-1v-7M16 6l-4-4-4 4M12 2v13',
  reviews: 'M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z',
  stats: 'M4 20V10M10 20V4M16 20v-7M22 20H2',
  campaigns: 'M3 11l18-7v16L3 13zM7 13v5a2 2 0 004 0v-4',
  admin:
    'M12 15a3 3 0 100-6 3 3 0 000 6zM19.4 15a1.7 1.7 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-2.9 1.2V21a2 2 0 11-4 0v-.1a1.7 1.7 0 00-2.9-1.2l-.1.1a2 2 0 11-2.8-2.8l.1-.1A1.7 1.7 0 003 15H3a2 2 0 110-4h.1a1.7 1.7 0 001.2-2.9l-.1-.1a2 2 0 112.8-2.8l.1.1A1.7 1.7 0 009 4.6V3a2 2 0 114 0v.1a1.7 1.7 0 002.9 1.2l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 001.2 2.9H21a2 2 0 110 4h-.1a1.7 1.7 0 00-1.5.9z',
}

export function Icon({ d, size = 18, className }: { d: string; size?: number; className?: string }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={`shrink-0 ${className ?? ''}`}>
      <path d={d} />
    </svg>
  )
}

/** Page d'accueil sans session : la carte de connexion d'origine (hors shell). */
function LoginCard() {
  return (
    <main className="rs">
      <h1>Manager Digital</h1>
      <section className="rs-card">
        <div className="rs-card-head">
          <h2>Connexion</h2>
          <button
            type="button"
            className="rs-primary"
            // navigation complète (pas un fetch) : l'API redirige vers auth.eness, qui revient ici
            onClick={() => (window.location.href = `${API}/auth/sso/login?returnTo=/`)}
          >
            Se connecter
          </button>
        </div>
      </section>
    </main>
  )
}
