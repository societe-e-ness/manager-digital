import { useEffect, useId, useState } from "react";
import { Icon } from "../Layout.tsx";
import {
  AdminHeader,
  api,
  Avatar,
  btnPrimary,
  btnSecondary,
  cardClass,
  ConnectionPill,
  DisableButtons,
  DOTS,
  iconButton,
  InvitationForm,
  Notice,
  pageClass,
  Panel,
  SentLinkNotice,
  sendJson,
  tdClass,
  thClass,
  UserStatus,
  type InvitationValues,
  type SentLink,
  type UserSummary,
} from "./administration.tsx";

/** Le panneau : l'invitation d'un collègue (puis son lien à copier), ou la gestion d'un Utilisateur agence. */
type PanelState =
  | { kind: "invite"; values: InvitationValues }
  | { kind: "invited"; user: UserSummary; sent: SentLink }
  | { kind: "view"; userId: number; sent?: SentLink }; // `sent` : après « Renvoyer le lien »

/**
 * Administration, page Équipe agence. Tous ses membres sont au même niveau ; un collègue invité reçoit
 * toutes les Fonctionnalités, sur tous les Sites.
 */
export function AgencePage() {
  const [users, setUsers] = useState<UserSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [panel, setPanel] = useState<PanelState | null>(null);
  const [panelError, setPanelError] = useState<string | null>(null);
  const formId = useId();

  async function reload() {
    const r = await api<UserSummary[]>("/admin/agency-users");
    if ("data" in r) setUsers(r.data);
    else setError(r.error);
  }

  useEffect(() => {
    reload();
  }, []);

  function openPanel(next: PanelState | null) {
    setPanel(next);
    setPanelError(null);
  }

  async function invite(values: InvitationValues) {
    const r = await api<SentLink & { user: UserSummary }>("/admin/agency-users", sendJson("POST", values));
    if ("error" in r) return setPanelError(r.error);
    await reload();
    const { user, ...sent } = r.data;
    openPanel({ kind: "invited", user, sent });
  }

  async function resendLink(user: UserSummary) {
    const r = await api<SentLink>(`/admin/users/${user.id}/magic-link`, { method: "POST" });
    if ("error" in r) return setPanelError(r.error);
    openPanel({ kind: "view", userId: user.id, sent: r.data });
  }

  function renderPanel(open: PanelState) {
    const close = () => openPanel(null);
    if (open.kind === "invite") {
      return (
        <Panel
          title="Inviter dans l'équipe agence"
          onClose={close}
          footer={
            <>
              <button type="button" className={btnSecondary} onClick={close}>
                Annuler
              </button>
              <button type="submit" form={formId} className={`${btnPrimary} !min-h-[42px]`}>
                Inviter
              </button>
            </>
          }
        >
          {panelError && <Notice>{panelError}</Notice>}
          <InvitationForm id={formId} values={open.values} onChange={(values) => setPanel({ ...open, values })} onSubmit={() => invite(open.values)} />
        </Panel>
      );
    }
    if (open.kind === "invited") {
      return (
        <Panel title={open.user.name ?? open.user.email} onClose={close}>
          <SentLinkNotice
            intro={`Invitation faite : ${open.user.email} a toutes les Fonctionnalités, sur tous les Sites. La personne peut aussi se connecter par le SSO.`}
            email={open.user.email}
            sent={open.sent}
          />
        </Panel>
      );
    }
    // relu dans la liste à jour (après une désactivation, par exemple)
    const user = users?.find((u) => u.id === open.userId);
    if (!user) return null;
    return (
      <Panel
        title={
          <>
            {user.name ?? user.email} <span className="block text-[13px] font-normal text-muted">{user.email}</span>
          </>
        }
        onClose={close}
      >
        {panelError && <Notice>{panelError}</Notice>}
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
        </div>
        {open.sent && <SentLinkNotice intro="Nouveau lien de connexion." email={user.email} sent={open.sent} />}
      </Panel>
    );
  }

  return (
    <main className={pageClass}>
      <AdminHeader
        action={
          <button type="button" className={btnPrimary} onClick={() => openPanel({ kind: "invite", values: { email: "", name: "" } })}>
            <Icon d="M12 5v14M5 12h14" size={16} />
            Inviter un collègue
          </button>
        }
      />

      {error && <Notice>{error}</Notice>}

      <section className={cardClass}>
        <div className="border-b border-line px-5 py-4">
          <h2 className="m-0 text-[15px] font-semibold">Équipe agence</h2>
          <div className="text-[13px] text-muted">Un collègue invité a toutes les Fonctionnalités, sur tous les sites et tous les clients.</div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[600px] border-collapse">
            <thead>
              <tr>
                <th className={thClass}>Utilisateur</th>
                <th className={thClass}>Connexion</th>
                <th className={thClass}>Accès</th>
                <th className={thClass}>
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {users === null &&
                !error &&
                [0, 1].map((i) => (
                  <tr key={i}>
                    <td colSpan={4} className={tdClass}>
                      <div className="h-[34px] animate-pulse rounded-lg bg-line-soft" />
                    </td>
                  </tr>
                ))}
              {users?.map((user) => (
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
                  <td className={tdClass}>
                    <UserStatus user={user} />
                  </td>
                  <td className={`${tdClass} text-right`}>
                    <button type="button" aria-label={`Gérer ${user.name ?? user.email}`} className={iconButton} onClick={() => openPanel({ kind: "view", userId: user.id })}>
                      <Icon d={DOTS} size={18} className="[stroke-linecap:round] [stroke-width:3.5]" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {panel && renderPanel(panel)}
    </main>
  );
}
