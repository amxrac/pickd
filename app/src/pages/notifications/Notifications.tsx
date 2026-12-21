import { useWalletModal } from "@solana/wallet-adapter-react-ui"
import { useState } from "react"
import { Link } from "react-router"
import { Icon } from "../../components/Icon"
import { localTime } from "../../format"
import { walletIntent } from "../../solana/wallet-intent"
import { useNotificationRows, type Row } from "./useNotificationRows"
import s from "./Notifications.module.css"

export function Notifications() {
  const { setVisible } = useWalletModal()
  const n = useNotificationRows()
  const [announcement, setAnnouncement] = useState("")

  const loaded = n.connected && !n.loading && !n.failed && n.groups.length > 0

  return (
    <>
      <section className={s.hero}>
        <div>
          <p className={s.eyebrow} aria-hidden="true">
            Notifications
          </p>
          <h1 className={s.title}>
            <span className="sr-only">Notifications: </span>What you <span className={s.lean}>missed.</span>
          </h1>
          {loaded && (
            <p className={s.sub}>
              {n.newCount > 0 ? (
                <span className={s.pill}>
                  <i aria-hidden="true" />
                  <span className="num">{n.newCount}</span> new
                </span>
              ) : (
                <>
                  <Icon name="check" />
                  All caught up
                </>
              )}
            </p>
          )}
        </div>
        {loaded && (
          <button
            className={`btn btn-secondary ${s.markAll}`}
            aria-disabled={n.newCount === 0}
            onClick={() => {
              if (n.newCount === 0) return
              n.markAllRead()
              setAnnouncement("All notifications marked as read.")
            }}
          >
            <Icon name="check" />
            Mark all as read
          </button>
        )}
      </section>

      <section aria-label="Notifications" className={s.list}>
        {!n.connected ? (
          <div className="card empty">
            <div className="empty-icon">
              <Icon name="wallet" large />
            </div>
            <h2>Connect to see your alerts.</h2>
            <p>Payouts, refunds and results are tied to your wallet.</p>
            <button
              className="btn btn-primary btn-lg"
              onClick={() => {
                walletIntent.userInitiated = true
                setVisible(true)
              }}
            >
              Connect wallet
            </button>
          </div>
        ) : n.loading ? (
          <div className={`card ${s.card}`} aria-busy="true" aria-label="Loading notifications">
            {Array.from({ length: 6 }, (_, i) => (
              <div key={i} className={s.row}>
                <span className={`sk ${s.skIcon}`} />
                <span className={s.text}>
                  <span className={`sk ${s.skTitle}`} />
                  <span className={`sk ${s.skSub}`} />
                </span>
                <span className={`sk ${s.skTime}`} />
              </div>
            ))}
          </div>
        ) : n.failed ? (
          <div className="banner banner-error" role="alert">
            <Icon name="alert" />
            <div>
              <b>Your alerts didn’t load.</b> Payouts still arrive. Check your connection, then try again.
            </div>
            <button className="btn btn-secondary" onClick={n.retry}>
              <Icon name="refresh" />
              Try again
            </button>
          </div>
        ) : n.groups.length === 0 ? (
          <div className="card empty">
            <div className="empty-icon">
              <Icon name="bell" large />
            </div>
            <h2>All quiet.</h2>
            <p>Payouts, refunds and results will show up here.</p>
            <Link className="btn btn-primary btn-lg" to="/">
              Go to the lobby
            </Link>
          </div>
        ) : (
          <>
            {n.refreshFailed && <p className={s.stale}>Couldn’t refresh. Retrying.</p>}
            {n.groups.map((g) => (
              <section key={g.label} className={s.group} aria-label={g.label}>
                <h2 className={s.groupLabel}>{g.label}</h2>
                <div className={`card ${s.card}`}>
                  {g.rows.map((row) => (
                    <NotificationRow key={row.id} row={row} />
                  ))}
                </div>
              </section>
            ))}
          </>
        )}
      </section>
      <div className="sr-only" aria-live="polite">
        {announcement}
      </div>
    </>
  )
}

function NotificationRow({ row }: { row: Row }) {
  const time = localTime(row.createdAt)
  const opens = row.href.startsWith("/entries") ? "My entries" : "the table"
  return (
    <Link
      to={row.href}
      className={`${s.row} ${s[row.tone]} ${row.isNew ? s.isNew : ""}`}
      aria-label={`${row.isNew ? "New. " : ""}${row.title}. ${row.detail}. ${time}. Opens ${opens}.`}
    >
      <span className={s.tile} aria-hidden="true">
        <Icon name={row.icon} large />
      </span>
      <span className={s.text}>
        <span className={s.rowTitle}>{row.title}</span>
        <span className={s.detail}>{row.detail}</span>
      </span>
      <span className={s.meta} aria-hidden="true">
        <span className={s.time}>{time}</span>
        <span className={`${s.dot} ${row.isNew ? "" : s.off}`} />
        <span className={s.chev}>
          <Icon name="chev" />
        </span>
      </span>
    </Link>
  )
}
