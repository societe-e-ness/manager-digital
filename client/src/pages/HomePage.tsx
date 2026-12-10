import { useEffect, useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { API } from '../api.ts'
import { getNavState, Icon, useShell, type Feature, type Site } from '../Layout.tsx'

type Resource = {
  id: number
  type: 'FACEBOOK_PAGE' | 'INSTAGRAM_ACCOUNT' | 'AD_ACCOUNT'
  name: string
  site_id: number | null
  accessible: boolean
}

// les réseaux branchés aujourd'hui (Meta) ; LinkedIn est annoncé « Bientôt »
const NETWORKS = [
  { type: 'FACEBOOK_PAGE', label: 'Facebook', short: 'Fb', badge: 'bg-facebook-soft text-facebook' },
  { type: 'INSTAGRAM_ACCOUNT', label: 'Instagram', short: 'Ig', badge: 'bg-instagram-soft text-instagram' },
] as const

const MODULES: { feature: Feature; title: string; text: string }[] = [
  { feature: 'reviews', title: 'Avis clients', text: "Suivre et répondre aux avis Google, avec suggestions de réponse par l'IA." },
  { feature: 'stats', title: 'Statistiques du site', text: "Visites, sources et pages vues, commentées chaque mois par l'IA." },
  { feature: 'campaigns', title: 'Campagnes publicitaires', text: 'Budgets, résultats et alertes de vos campagnes Google et Meta.' },
]

const SOON = 'Disponible prochainement'
const card = 'rounded-[18px] border border-line bg-white'

/**
 * Tableau de bord du Site courant. Les publications (échecs, programmées, à venir) attendent un endpoint
 * lisible avec la session : seules les routes du Plugin WP (/plugin/publications) les servent aujourd'hui.
 */
export function HomePage() {
  const { sites, site } = useShell()

  return (
    <main className="flex max-w-[1240px] flex-col gap-6 px-4 pb-12 pt-7 md:px-9">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="text-[13px] text-muted">{site ? `${site.clientName} · ${site.domain}` : ' '}</div>
          <h1 className="mb-0 mt-1 text-[26px] font-bold tracking-[-.01em]">Tableau de bord</h1>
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

      {sites === null ? (
        <div className="h-40 animate-pulse rounded-[18px] bg-line-soft" />
      ) : site === null ? (
        <div className={`${card} px-5 py-8 text-center text-muted`}>Aucun site n'est encore rattaché à votre compte.</div>
      ) : (
        <SiteDashboard key={site.id} site={site} />
      )}

      <OtherModules />
    </main>
  )
}

function SiteDashboard({ site }: { site: Site }) {
  // null = chargement en cours
  const [resources, setResources] = useState<Resource[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let current = true // une réponse arrivée après un changement de Site est ignorée
    fetch(`${API}/integrations/resources?clientId=${site.clientId}`, { credentials: 'include' })
      .then(async (res) => {
        if (!current) return
        if (res.ok) return setResources(((await res.json()) as Resource[]).filter((r) => r.site_id === site.id))
        const body = await res.json().catch(() => null)
        setError(
          body?.type === 'missing-feature'
            ? "Vous n'avez pas accès aux réseaux sociaux de ce site."
            : 'Les comptes connectés n’ont pas pu être chargés.',
        )
      })
      .catch(() => current && setError('Manager Digital injoignable : réessayez dans un instant.'))
    return () => {
      current = false
    }
  }, [site])

  const connected = resources?.filter((r) => r.accessible && NETWORKS.some((n) => n.type === r.type)) ?? []
  const missing = NETWORKS.filter((n) => !resources?.some((r) => r.type === n.type)).length
  const socialLink = '/reseaux-sociaux' // la page suit le Site choisi dans le menu

  return (
    <>
      <div className="grid grid-cols-[repeat(auto-fit,minmax(220px,1fr))] gap-4">
        <Kpi label="Publications programmées" value="—" hint={SOON} />
        <Kpi label="Publiées ce mois-ci" value="—" hint={SOON} />
        <Kpi
          label="Comptes connectés"
          value={resources === null ? (error ? '—' : null) : String(connected.length)}
          hint={
            resources === null
              ? ''
              : missing === 0
                ? 'Tous les réseaux disponibles sont connectés'
                : `${missing} réseau${missing > 1 ? 'x' : ''} disponible${missing > 1 ? 's' : ''} non connecté${missing > 1 ? 's' : ''}`
          }
        />
      </div>

      <div className="flex flex-wrap items-start gap-4">
        <section className={`${card} min-w-0 flex-[2_1_460px]`}>
          <CardHead title="À venir" />
          <p className="m-0 px-5 py-10 text-center text-muted">Le suivi des publications programmées arrive prochainement.</p>
        </section>

        <section className={`${card} min-w-0 flex-[1_1_300px]`}>
          <CardHead title="Comptes connectés" />
          {error ? (
            <p className="m-0 px-5 py-3.5 text-danger">{error}</p>
          ) : resources === null ? (
            <div className="m-5 h-24 animate-pulse rounded-lg bg-line-soft" />
          ) : (
            <ul className="m-0 list-none p-0">
              {NETWORKS.flatMap((n) => {
                const mine = resources.filter((r) => r.type === n.type)
                if (mine.length === 0)
                  return (
                    <AccountRow key={n.type} short={n.short} badge="bg-line-soft text-muted" name={n.label} sub="Non connecté">
                      <Link
                        to={socialLink}
                        className="inline-flex min-h-9 items-center rounded-lg border border-field bg-white px-3 text-[13px] font-medium text-ink no-underline hover:bg-page"
                      >
                        Connecter
                      </Link>
                    </AccountRow>
                  )
                return mine.map((r) => (
                  <AccountRow key={r.id} short={n.short} badge={n.badge} name={r.name} sub={n.label}>
                    {r.accessible ? (
                      <span className="text-xs font-medium text-success">Actif</span>
                    ) : (
                      <Link to={socialLink} className="text-xs font-medium text-danger no-underline">
                        À reconnecter
                      </Link>
                    )}
                  </AccountRow>
                ))
              })}
              <AccountRow short="In" badge="bg-line-soft text-muted" name="LinkedIn" sub={SOON}>
                <span className="text-xs text-muted">Bientôt</span>
              </AccountRow>
            </ul>
          )}
        </section>
      </div>
    </>
  )
}

function Kpi({ label, value, hint }: { label: string; value: string | null; hint: string }) {
  return (
    <div className={`${card} px-5 py-[18px]`}>
      <div className="text-[13px] text-muted">{label}</div>
      {value === null ? (
        <div className="mt-2.5 h-8 w-12 animate-pulse rounded-md bg-line-soft" />
      ) : (
        <div className="mt-1.5 text-[30px] font-bold">{value}</div>
      )}
      <div className="text-xs text-muted">{hint}</div>
    </div>
  )
}

function CardHead({ title }: { title: string }) {
  return (
    <div className="border-b border-line px-5 py-4">
      <h2 className="section-title m-0">{title}</h2>
    </div>
  )
}

function AccountRow({ short, badge, name, sub, children }: { short: string; badge: string; name: string; sub: string; children: ReactNode }) {
  return (
    <li className="flex items-center gap-3 border-b border-line-soft px-5 py-3.5 last:border-b-0">
      <div className={`flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-lg text-xs font-bold ${badge}`}>{short}</div>
      <div className="min-w-0 flex-1">
        <div className="truncate font-medium">{name}</div>
        <div className="text-xs text-muted">{sub}</div>
      </div>
      {children}
    </li>
  )
}

/** Les modules pas encore ouverts sur ce Site, selon la même règle que la navigation. */
function OtherModules() {
  const soon = MODULES.filter((m) => getNavState(m.feature) === 'soon')
  if (soon.length === 0) return null
  return (
    <section>
      <h2 className="section-title mb-3 mt-0">Autres modules</h2>
      <div className="grid grid-cols-[repeat(auto-fit,minmax(240px,1fr))] gap-4">
        {soon.map((m) => (
          <div key={m.feature} className="rounded-[18px] border border-dashed border-field bg-surface-muted px-5 py-[18px]">
            <div className="font-semibold">{m.title}</div>
            <div className="mt-1 text-[13px] text-muted">{m.text}</div>
            <div className="mt-3 text-xs font-medium text-muted">{SOON}</div>
          </div>
        ))}
      </div>
    </section>
  )
}
