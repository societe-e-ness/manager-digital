import { useEffect, useState, type FormEvent } from 'react'
import { API } from '../api.ts'

type Feature = { slug: string; name: string }
type Site = { id: number; domain: string; name: string; description: string | null; features: string[] }
type Client = {
  id: number
  name: string
  contact_name: string | null
  contact_email: string | null
  contact_phone: string | null
  address: string | null
  siret: string | null
  sites: Site[]
}

const EMPTY_FORM = { name: '', contactName: '', contactEmail: '', contactPhone: '', address: '', siret: '' }
type ClientFormValues = typeof EMPTY_FORM

const toForm = (c: Client): ClientFormValues => ({
  name: c.name,
  contactName: c.contact_name ?? '',
  contactEmail: c.contact_email ?? '',
  contactPhone: c.contact_phone ?? '',
  address: c.address ?? '',
  siret: c.siret ?? '',
})

type SiteFormValues = { domain: string; name: string; description: string; features: string[] }

/** Un nouveau Site : les Fonctionnalités social.* sont pré-cochées. */
const newSiteForm = (features: Feature[]): SiteFormValues => ({
  domain: '',
  name: '',
  description: '',
  features: features.filter((f) => f.slug.startsWith('social.')).map((f) => f.slug),
})

/** Le mot à taper pour supprimer un Client : « Boulangerie Martin » → boulangerie-martin. */
const confirmationWord = (name: string) => name.trim().toLocaleLowerCase('fr').replace(/\s+/g, '-')

// les erreurs de l'API, d'après leur `type` stable ; à défaut, le `detail` renvoyé par l'API
// (`client-has-sites` et `site-domain-taken` passent par leur `detail`, qui donne le nombre de Sites
// ou le Client qui possède déjà le domaine)
const MESSAGES: Record<string, string> = {
  'agency-only': "L'Administration est réservée à l'agence.",
  'client-name-taken': 'Un Client porte déjà ce nom.',
  'client-siret-taken': 'Ce SIRET appartient déjà à un autre Client.',
  'client-not-found': "Ce Client n'existe plus : rechargez la page.",
}

type Result<T> = { data: T } | { error: string }

/** L'action ouverte dans la carte d'un Client : son formulaire, la confirmation de suppression, ou l'ajout d'un Site. */
type CardAction =
  | { id: number; kind: 'edit'; values: ClientFormValues }
  | { id: number; kind: 'delete'; word: string }
  | { id: number; kind: 'add-site'; values: SiteFormValues }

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

const sendJson = (method: string, body: unknown): RequestInit => ({
  method,
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
})

/** Le formulaire d'un Client, en création comme en modification. */
function ClientForm(props: {
  values: ClientFormValues
  onChange: (values: ClientFormValues) => void
  onSubmit: () => void
  submitLabel: string
  onCancel?: () => void
}) {
  const field = (key: keyof ClientFormValues) => ({
    value: props.values[key],
    onChange: (e: { target: { value: string } }) => props.onChange({ ...props.values, [key]: e.target.value }),
  })
  const submit = (e: FormEvent) => {
    e.preventDefault()
    props.onSubmit()
  }

  return (
    <form className="rs-form" onSubmit={submit}>
      <label className="rs-wide">
        Nom *
        <input type="text" required {...field('name')} />
      </label>
      <label>
        Contact
        <input type="text" {...field('contactName')} />
      </label>
      <label>
        E-mail du contact
        <input type="email" {...field('contactEmail')} />
      </label>
      <label>
        Téléphone du contact
        <input type="tel" {...field('contactPhone')} />
      </label>
      <label>
        SIRET
        <input type="text" inputMode="numeric" placeholder="14 chiffres" {...field('siret')} />
      </label>
      <label className="rs-wide">
        Adresse
        <textarea {...field('address')} />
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
  )
}

/** Le formulaire d'ajout d'un Site : domaine (une URL collée est acceptée), nom, description, Fonctionnalités. */
function SiteForm(props: {
  values: SiteFormValues
  features: Feature[]
  onChange: (values: SiteFormValues) => void
  onSubmit: () => void
  onCancel: () => void
}) {
  const { values, onChange } = props
  const toggle = (slug: string, checked: boolean) =>
    onChange({ ...values, features: checked ? [...values.features, slug] : values.features.filter((s) => s !== slug) })

  return (
    <form
      className="rs-form"
      onSubmit={(e) => {
        e.preventDefault()
        props.onSubmit()
      }}
    >
      <label>
        Domaine *
        <input
          type="text"
          required
          placeholder="exemple.fr"
          value={values.domain}
          onChange={(e) => onChange({ ...values, domain: e.target.value })}
        />
      </label>
      <label>
        Nom *
        <input type="text" required value={values.name} onChange={(e) => onChange({ ...values, name: e.target.value })} />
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
            <input type="checkbox" checked={values.features.includes(f.slug)} onChange={(e) => toggle(f.slug, e.target.checked)} />
            {f.name}
          </label>
        ))}
      </fieldset>
      <div className="rs-actions">
        <button type="button" onClick={props.onCancel}>
          Annuler
        </button>
        <button type="submit" className="rs-primary">
          Ajouter le Site
        </button>
      </div>
    </form>
  )
}

/** Administration, réservée à l'agence : les Clients et leurs Sites. */
export function AdministrationPage() {
  const [clients, setClients] = useState<Client[] | null>(null)
  const [features, setFeatures] = useState<Feature[]>([])
  const [filter, setFilter] = useState('')
  const [form, setForm] = useState(EMPTY_FORM)
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null)
  // une seule action ouverte à la fois, dans la carte d'un Client, avec son éventuelle erreur
  const [action, setAction] = useState<CardAction | null>(null)
  const [cardError, setCardError] = useState<string | null>(null)

  // la liste vient toujours de l'API, triée par elle
  async function reload() {
    const r = await api<Client[]>('/admin/clients')
    if ('data' in r) setClients(r.data)
    else setNotice({ ok: false, text: r.error })
  }

  useEffect(() => {
    reload()
    // les Fonctionnalités qu'on peut ouvrir sur un Site ne changent pas pendant la visite
    api<Feature[]>('/admin/features').then((r) =>
      'data' in r ? setFeatures(r.data) : setNotice({ ok: false, text: r.error }),
    )
  }, [])

  const featureName = (slug: string) => features.find((f) => f.slug === slug)?.name ?? slug

  async function createClient() {
    const result = await api<Client>('/admin/clients', sendJson('POST', form))
    if ('error' in result) return setNotice({ ok: false, text: result.error })
    await reload()
    setForm(EMPTY_FORM)
    setNotice({ ok: true, text: `Client « ${result.data.name} » créé.` })
  }

  function openAction(next: CardAction | null) {
    setAction(next)
    setCardError(null)
    setNotice(null)
  }

  /** Après une modification ou une suppression : erreur dans la carte, ou liste rechargée et action refermée. */
  async function finishAction(result: Result<unknown>, success: string) {
    if ('error' in result) return setCardError(result.error)
    await reload()
    openAction(null)
    setNotice({ ok: true, text: success })
  }

  async function updateClient(client: Client, values: ClientFormValues) {
    const result = await api<Client>(`/admin/clients/${client.id}`, sendJson('PATCH', values))
    await finishAction(result, `Client « ${'data' in result ? result.data.name : client.name} » modifié.`)
  }

  async function deleteClient(client: Client) {
    const result = await api<void>(`/admin/clients/${client.id}`, { method: 'DELETE' })
    await finishAction(result, `Client « ${client.name} » supprimé.`)
  }

  async function createSite(client: Client, values: SiteFormValues) {
    const result = await api<Site>(`/admin/clients/${client.id}/sites`, sendJson('POST', values))
    await finishAction(result, `Site ${'data' in result ? result.data.domain : values.domain} ajouté à « ${client.name} ».`)
  }

  const shown = clients?.filter((c) => c.name.toLocaleLowerCase('fr').includes(filter.trim().toLocaleLowerCase('fr')))

  return (
    <main className="rs">
      <a href="/" className="rs-back">
        ← Accueil
      </a>
      <h1>Administration</h1>
      {notice && <p className={`rs-notice ${notice.ok ? 'rs-notice-ok' : 'rs-notice-error'}`}>{notice.text}</p>}

      {clients && (
        <>
          <section className="rs-card">
            <h2>Nouveau Client</h2>
            <ClientForm values={form} onChange={setForm} onSubmit={createClient} submitLabel="Créer le Client" />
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
            const word = confirmationWord(client.name)
            const open = action?.id === client.id ? action : null
            return (
              <section key={client.id} className="rs-card">
                <div className="rs-card-head">
                  <h2>{client.name}</h2>
                  <div className="rs-actions">
                    {client.siret && <span className="rs-muted">SIRET {client.siret}</span>}
                    <button type="button" onClick={() => openAction({ id: client.id, kind: 'edit', values: toForm(client) })}>
                      Modifier
                    </button>
                    <button
                      type="button"
                      className="rs-danger"
                      onClick={() => openAction({ id: client.id, kind: 'delete', word: '' })}
                    >
                      Supprimer
                    </button>
                  </div>
                </div>

                {open && cardError && <p className="rs-notice rs-notice-error">{cardError}</p>}

                {open?.kind === 'delete' && (
                  <form
                    className="rs-form"
                    onSubmit={(e) => {
                      e.preventDefault()
                      if (open.word === word) deleteClient(client)
                    }}
                  >
                    <p className="rs-wide rs-notice rs-notice-error">
                      Supprimer ce Client supprime aussi ses Intégrations Meta et l'accès de ses Utilisateurs client.
                      Ses Sites doivent avoir été supprimés avant.
                    </p>
                    <label className="rs-wide">
                      Pour confirmer, tapez « {word} »
                      <input
                        type="text"
                        autoFocus
                        value={open.word}
                        onChange={(e) => setAction({ ...open, word: e.target.value })}
                      />
                    </label>
                    <div className="rs-actions">
                      <button type="button" onClick={() => openAction(null)}>
                        Annuler
                      </button>
                      <button type="submit" className="rs-danger" disabled={open.word !== word}>
                        Supprimer définitivement
                      </button>
                    </div>
                  </form>
                )}

                {open?.kind === 'edit' ? (
                  <ClientForm
                    values={open.values}
                    onChange={(values) => setAction({ ...open, values })}
                    onSubmit={() => updateClient(client, open.values)}
                    submitLabel="Enregistrer"
                    onCancel={() => openAction(null)}
                  />
                ) : (
                  <>
                    {(client.contact_name || client.contact_email || client.contact_phone) && (
                      <p className="rs-details">
                        {[client.contact_name, client.contact_email, client.contact_phone].filter(Boolean).join(' · ')}
                      </p>
                    )}
                    {client.address && <p className="rs-details">{client.address}</p>}
                    {client.sites.length === 0 ? (
                      <p className="rs-muted">Aucun Site.</p>
                    ) : (
                      <ul className="rs-list">
                        {client.sites.map((site) => (
                          <li key={site.id}>
                            <span>
                              <strong>{site.name}</strong> <span className="rs-muted">{site.domain}</span>
                              {site.description && <span className="rs-details rs-site-description">{site.description}</span>}
                            </span>
                            <span>
                              {site.features.length === 0 ? (
                                <span className="rs-muted">Aucune Fonctionnalité</span>
                              ) : (
                                site.features.map((slug) => (
                                  <span key={slug} className="rs-tag">
                                    {featureName(slug)}
                                  </span>
                                ))
                              )}
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                    {open?.kind === 'add-site' ? (
                      <SiteForm
                        values={open.values}
                        features={features}
                        onChange={(values) => setAction({ ...open, values })}
                        onSubmit={() => createSite(client, open.values)}
                        onCancel={() => openAction(null)}
                      />
                    ) : (
                      <div className="rs-actions">
                        <button
                          type="button"
                          onClick={() => openAction({ id: client.id, kind: 'add-site', values: newSiteForm(features) })}
                        >
                          Ajouter un Site
                        </button>
                      </div>
                    )}
                  </>
                )}
              </section>
            )
          })}
        </>
      )}
    </main>
  )
}
