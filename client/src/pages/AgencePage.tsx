import { useEffect, useState } from "react";
import {
  AdminNav,
  api,
  DisableButtons,
  InvitationForm,
  Modal,
  SentLinkNotice,
  sendJson,
  UserStatus,
  type InvitationValues,
  type SentLink,
  type UserSummary,
} from "./administration.tsx";

/** La modale : l'invitation d'un collègue (puis son lien à copier), ou la consultation d'un Utilisateur agence. */
type Action =
  | { kind: "invite"; values: InvitationValues }
  | { kind: "invited"; user: UserSummary; sent: SentLink }
  | { kind: "view"; user: UserSummary; sent?: SentLink }; // `sent` : après « Renvoyer le lien »

/**
 * Administration, page Agence : l'équipe agence. Tous ses membres sont au même niveau ; un collègue
 * invité reçoit toutes les Fonctionnalités, sur tous les Sites.
 */
export function AgencePage() {
  const [users, setUsers] = useState<UserSummary[] | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [action, setAction] = useState<Action | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);

  async function reload() {
    const r = await api<UserSummary[]>("/admin/agency-users");
    if ("data" in r) setUsers(r.data);
    else setNotice(r.error);
  }

  useEffect(() => {
    reload();
  }, []);

  function openAction(next: Action | null) {
    setAction(next);
    setModalError(null);
  }

  async function invite(values: InvitationValues) {
    const r = await api<SentLink & { user: UserSummary }>(
      "/admin/agency-users",
      sendJson("POST", values),
    );
    if ("error" in r) return setModalError(r.error);
    await reload();
    const { user, ...sent } = r.data;
    openAction({ kind: "invited", user, sent });
  }

  async function resendLink(user: UserSummary) {
    const r = await api<SentLink>(`/admin/users/${user.id}/magic-link`, {
      method: "POST",
    });
    if ("error" in r) return setModalError(r.error);
    openAction({ kind: "view", user, sent: r.data });
  }

  function modal(open: Action) {
    const close = () => openAction(null);
    return (
      <Modal
        title={
          open.kind === "invite" ? (
            <>
              Inviter <span className="rs-muted">dans l'équipe agence</span>
            </>
          ) : (
            <>
              {open.user.name ?? open.user.email}{" "}
              <span className="rs-muted">{open.user.email}</span>
            </>
          )
        }
        onClose={close}
      >
        {modalError && (
          <p className="rs-notice rs-notice-error">{modalError}</p>
        )}

        {open.kind === "invite" && (
          <InvitationForm
            values={open.values}
            onChange={(values) => setAction({ ...open, values })}
            onSubmit={() => invite(open.values)}
            onCancel={close}
          />
        )}

        {open.kind === "invited" && (
          <SentLinkNotice
            intro={`Invitation faite : ${open.user.email} a toutes les Fonctionnalités, sur tous les Sites. La personne peut aussi se connecter par le SSO.`}
            email={open.user.email}
            sent={open.sent}
          />
        )}

        {open.kind === "view" && (
          <>
            <div className="rs-card-head">
              <UserStatus user={open.user} />
              <div className="rs-actions">
                {!open.user.disabled_at && (
                  <button type="button" onClick={() => resendLink(open.user)}>
                    Renvoyer le lien
                  </button>
                )}
                <DisableButtons
                  user={open.user}
                  onDone={async (user) => {
                    await reload();
                    openAction({ kind: "view", user });
                  }}
                  onError={setModalError}
                />
              </div>
            </div>
            {open.sent && <SentLinkNotice intro="Nouveau lien de connexion." email={open.user.email} sent={open.sent} />}
          </>
        )}
      </Modal>
    );
  }

  return (
    <main className="rs">
      <AdminNav />
      {notice && <p className="rs-notice rs-notice-error">{notice}</p>}

      {users && (
        <section className="rs-card">
          <div className="rs-card-head">
            <h2>Équipe agence</h2>
            <div className="rs-actions">
              <button
                type="button"
                onClick={() =>
                  openAction({ kind: "invite", values: { email: "", name: "" } })
                }
              >
                Inviter
              </button>
            </div>
          </div>
          <p className="rs-details">
            Un collègue invité a toutes les Fonctionnalités, sur tous les Sites
            et tous les Clients.
          </p>
          <ul className="rs-list">
            {users.map((user) => (
              <li key={user.id} className="rs-row">
                <button
                  type="button"
                  onClick={() => openAction({ kind: "view", user })}
                >
                  <strong>{user.name ?? user.email}</strong>
                  <span className="rs-muted">{user.email}</span>
                  <UserStatus user={user} />
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {action && modal(action)}
    </main>
  );
}
