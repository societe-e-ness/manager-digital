import { useEffect, useState } from "react";
import {
  AdminNav,
  api,
  CopyLink,
  InvitationForm,
  Modal,
  sendJson,
  UserStatus,
  type InvitationValues,
  type UserSummary,
} from "./administration.tsx";

/** La modale : l'invitation d'un collègue (puis son lien à copier), ou la consultation d'un Utilisateur agence. */
type Action =
  | { kind: "invite"; values: InvitationValues }
  | { kind: "invited"; user: UserSummary; link: string }
  | { kind: "view"; user: UserSummary; link?: string }; // `link` : après « Renvoyer le lien »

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
    const r = await api<{ user: UserSummary; link: string }>(
      "/admin/agency-users",
      sendJson("POST", values),
    );
    if ("error" in r) return setModalError(r.error);
    await reload();
    openAction({ kind: "invited", ...r.data });
  }

  async function resendLink(user: UserSummary) {
    const r = await api<{ link: string }>(`/admin/users/${user.id}/magic-link`, {
      method: "POST",
    });
    if ("error" in r) return setModalError(r.error);
    openAction({ kind: "view", user, link: r.data.link });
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
          <>
            <p className="rs-notice rs-notice-ok">
              Invitation faite : {open.user.email} a toutes les
              Fonctionnalités, sur tous les Sites. Transmettez-lui ce lien de
              connexion : il est valable 15 minutes et ne sert qu'une fois. La
              personne peut aussi se connecter par le SSO.
            </p>
            <CopyLink link={open.link} />
          </>
        )}

        {open.kind === "view" && (
          <>
            <div className="rs-card-head">
              <UserStatus user={open.user} />
              <div className="rs-actions">
                <button type="button" onClick={() => resendLink(open.user)}>
                  Renvoyer le lien
                </button>
              </div>
            </div>
            {open.link && (
              <>
                <p className="rs-notice rs-notice-ok">
                  Nouveau lien pour {open.user.email} : valable 15 minutes, il
                  ne sert qu'une fois.
                </p>
                <CopyLink link={open.link} />
              </>
            )}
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
