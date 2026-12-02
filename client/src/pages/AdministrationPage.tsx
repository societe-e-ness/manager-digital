import { useEffect, useState, type FormEvent } from 'react'
import { API } from '../api.ts'

type Site = { id: number; domain: string }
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

// les erreurs de l'API, d'après leur `type` stable ; à défaut, le `detail` renvoyé par l'API
const MESSAGES: Record<string, string> = {
  'agency-only': "L'Administration est réservée à l'agence.",
  'client-name-taken': 'Un Client porte déjà ce nom.',
  'client-siret-taken': 'Ce SIRET appartient déjà à un autre Client.',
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

/** Administration, réservée à l'agence : les Clients et leurs Sites. */
export function AdministrationPage() {
  const [clients, setClients] = useState<Client[] | null>(null)
  const [filter, setFilter] = useState('')
  const [form, setForm] = useState(EMPTY_FORM)
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null)

  // la liste vient toujours de l'API, triée par elle
  async function reload() {
    const r = await api<Client[]>('/admin/clients')
    if ('data' in r) setClients(r.data)
    else setNotice({ ok: false, text: r.error })
  }

  useEffect(() => {
    reload()
  }, [])

  async function createClient(e: FormEvent) {
    e.preventDefault()
    const result = await api<Client>('/admin/clients', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(form),
    })
    if ('error' in result) return setNotice({ ok: false, text: result.error })
    await reload()
    setForm(EMPTY_FORM)
    setNotice({ ok: true, text: `Client « ${result.data.name} » créé.` })
  }

  const field = (key: keyof typeof EMPTY_FORM) => ({
    value: form[key],
    onChange: (e: { target: { value: string } }) => setForm({ ...form, [key]: e.target.value }),
  })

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
            <form className="rs-form" onSubmit={createClient}>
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
                <button type="submit" className="rs-primary">
                  Créer le Client
                </button>
              </div>
            </form>
          </section>

          <input
            type="search"
            className="rs-filter"
            placeholder="Filtrer les Clients par nom"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          />
          {shown?.length === 0 && <p className="rs-muted">Aucun Client.</p>}
          {shown?.map((client) => (
            <section key={client.id} className="rs-card">
              <div className="rs-card-head">
                <h2>{client.name}</h2>
                {client.siret && <span className="rs-muted">SIRET {client.siret}</span>}
              </div>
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
                      <span>{site.domain}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ))}
        </>
      )}
    </main>
  )
}
