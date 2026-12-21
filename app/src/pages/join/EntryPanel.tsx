import { Icon } from "../../components/Icon"
import { Usdc } from "../../components/Usdc"
import { BUDGET, FAUCETS, LEAGUES, NAME_MAX_BYTES, PICKS_PER_ENTRY, SEATS, SESSION_TOP_UP_LAMPORTS } from "../../constants"
import { formatFee, formatUsdc, tableLabel } from "../../format"
import type { Table } from "../../solana/accounts"
import type { AppView } from "./AppGrid"
import type { MyEntry } from "./useJoin"
import s from "./EntryPanel.module.css"

export type Cta =
  | { kind: "locked" }
  | { kind: "busy"; label: string }
  | { kind: "connect" }
  | { kind: "submit"; label: string; reason: string | null; disabled: boolean }

type Props = {
  league: number
  table: Table | null
  tableIndex: number
  mine: MyEntry | null
  picked: AppView[]
  readOnly: boolean
  name: string
  onName: (name: string) => void
  balance: bigint | null
  cta: Cta
  hint: string | null
  onRemove: (app: AppView) => void
  onSubmit: () => void
  onConnect: () => void
}

const bytes = (s: string) => new TextEncoder().encode(s).length
const SOL_TOP_UP = SESSION_TOP_UP_LAMPORTS / 1e9

export function EntryPanel(p: Props) {
  const info = LEAGUES[p.league]
  const filled = p.table?.players.length ?? 0
  const lowBalance = !p.mine && p.balance !== null && p.balance < info.fee
  const nameBytes = bytes(p.name)

  return (
    <aside className={`card ${s.panel}`} aria-label="Your entry">
      <div className={s.sec}>
        <div className={s.head}>
          <span className={s.tier} style={{ background: `var(${info.tierVar})` }} aria-hidden="true">
            {info.name[0]}
          </span>
          <div>
            <b>{info.name}</b>
            <span className={s.sub}>
              {/* Changed: table number only when the league has more than one table */}
              {tableLabel(p.tableIndex)}
              <span className="num">{filled}</span> of <span className="num">{SEATS}</span> seats
              {p.mine ? " · you’re in" : ""}
            </span>
          </div>
          <span role="img" aria-label={p.mine ? "Your seat is taken" : "Your seat, waiting for you"}>
            <SeatPreview filled={filled} mySeat={p.mine?.seat ?? null} tierVar={info.tierVar} />
          </span>
        </div>
      </div>

      <div className={`${s.sec} ${s.desk}`}>
        <Meter picked={p.picked} />
      </div>

      <div className={s.sec}>
        <h2 className="sr-only">Your picks</h2>
        <div className={s.slots}>
          {Array.from({ length: PICKS_PER_ENTRY }, (_, i) => {
            const app = p.picked[i]
            if (!app) {
              return (
                <div key={i} className={`${s.slot} ${s.open}`}>
                  <Icon name="ticket" />
                  Pick {i + 1}
                </div>
              )
            }
            return (
              <div key={app.index} className={s.slot}>
                <span className={s.mark} style={{ background: app.info.color }} aria-hidden="true">
                  {app.info.ticker.slice(0, 4)}
                </span>
                <span className={s.slotName}>{app.info.ticker}</span>
                <span className={`num ${s.slotCost}`}>{app.cost}&nbsp;cr</span>
                {p.readOnly ? (
                  <span className={s.lockIcon}>
                    <Icon name="lock" />
                  </span>
                ) : (
                  <button className={s.remove} onClick={() => p.onRemove(app)} aria-label={`Remove ${app.info.ticker}`}>
                    <Icon name="x" />
                  </button>
                )}
              </div>
            )
          })}
        </div>
      </div>

      <div className={`${s.sec} ${s.field}`}>
        <label htmlFor="name-input">
          Your name at the table <span className="t-sub">(optional)</span>
        </label>
        <input
          id="name-input"
          type="text"
          autoComplete="nickname"
          spellCheck={false}
          placeholder={p.mine ? "Blank: shows your short address" : "e.g. ada_on_chain"}
          value={p.name}
          readOnly={p.readOnly || p.mine !== null}
          onChange={(e) => p.onName(e.target.value)}
          aria-describedby="name-help"
        />
        <div className={s.help} id="name-help">
          <span>
            {p.mine ? "Names can't be changed after joining." : "Shown to the other 4 players. Leave blank to show your short address."}
          </span>
          {!p.mine && (
            <span className={`num ${s.count} ${nameBytes >= NAME_MAX_BYTES - 4 ? s.near : ""}`}>
              {nameBytes}/{NAME_MAX_BYTES} bytes
            </span>
          )}
        </div>
      </div>

      <div className={s.sec}>
        <dl className={s.sum}>
          <div>
            <dt>Entry fee</dt>
            <dd>{p.mine ? <span className="t-sub">Paid</span> : <Usdc amount={info.fee} />}</dd>
          </div>
          <div>
            <dt>Pot now</dt>
            <dd>
              <Usdc amount={p.table?.pot ?? 0n} />
            </dd>
          </div>
        </dl>
        {!p.mine && (
          <p className={s.note}>
            Plus a small network fee and account rent in SOL, and {SOL_TOP_UP} SOL that pays for your quick edits.
            {filled === 0 && " You’re first at this table, so you also pay rent for the table and its vault."}
            {filled === 1 && " Refunded in full if the table has under 2 players at lock."}
          </p>
        )}
        {lowBalance && p.balance !== null && (
          <div className={s.alert} role="alert">
            <Icon name="alert" />
            <span>
              Balance <b className="num">{formatUsdc(p.balance)}</b> tUSDC. {info.name} needs{" "}
              <b className="num">{formatFee(info.fee)}</b>.{" "}
              <a href={FAUCETS.usdc} target="_blank" rel="noopener noreferrer">
                Get test USDC
              </a>{" "}
              or pick a cheaper league.
            </span>
          </div>
        )}
      </div>

      <div className={`${s.sec} ${s.cta} ${s.desk}`}>
        <CtaButton cta={p.cta} onSubmit={p.onSubmit} onConnect={p.onConnect} idSuffix="panel" />
        {p.hint && (
          <p className={s.hint}>
            <Icon name={p.mine ? "zap" : "lock"} />
            {p.hint}
          </p>
        )}
      </div>
    </aside>
  )
}

export function Dock({ picked, cta, onSubmit, onConnect }: Pick<Props, "picked" | "cta" | "onSubmit" | "onConnect">) {
  return (
    <div className={s.dock}>
      <div className={s.dockSlots} aria-hidden="true">
        {Array.from({ length: PICKS_PER_ENTRY }, (_, i) => {
          const app = picked[i]
          return app ? (
            <span key={i} className={s.dockSlot}>
              <span className={`${s.mark} ${s.markSm}`} style={{ background: app.info.color }}>
                {app.info.ticker.slice(0, 3)}
              </span>
              <span>{app.info.ticker}</span>
            </span>
          ) : (
            <span key={i} className={`${s.dockSlot} ${s.open}`}>
              Pick {i + 1}
            </span>
          )
        })}
      </div>
      <Meter picked={picked} />
      <CtaButton cta={cta} onSubmit={onSubmit} onConnect={onConnect} idSuffix="dock" />
    </div>
  )
}

function Meter({ picked }: { picked: AppView[] }) {
  const used = picked.reduce((sum, a) => sum + a.cost, 0)
  const left = PICKS_PER_ENTRY - picked.length
  let status
  if (used === BUDGET) {
    status = (
      <span className="badge b-open">
        <Icon name="check" />
        Spot on · all {BUDGET} credits used
      </span>
    )
  } else if (left === 0) {
    status = (
      <span>
        3 picks · <span className="num">{BUDGET - used}</span> credits unused
      </span>
    )
  } else {
    status = (
      <span>
        <span className="num">{BUDGET - used}</span> credits left · {left} pick{left > 1 ? "s" : ""} to go
      </span>
    )
  }

  return (
    <div>
      <div className={s.meterHead}>
        <span className={s.meterKey}>Credits</span>
        <span className={`num ${s.meterValue}`}>
          {used}
          <span className="unit"> / {BUDGET}</span>
        </span>
      </div>
      <div className={s.meter} role="meter" aria-valuemin={0} aria-valuemax={BUDGET} aria-valuenow={used} aria-label="Credits used">
        {picked.map((a) => (
          <span key={a.index} style={{ width: `${(a.cost / BUDGET) * 100}%`, background: a.info.color }} />
        ))}
      </div>
      <div className={s.meterStatus}>{status}</div>
    </div>
  )
}

function CtaButton({
  cta,
  onSubmit,
  onConnect,
  idSuffix,
}: {
  cta: Cta
  onSubmit: () => void
  onConnect: () => void
  idSuffix: string
}) {
  switch (cta.kind) {
    case "locked":
      return (
        <p className={s.hint}>
          <Icon name="lock" />
          Picks are read-only after lock.
        </p>
      )
    case "busy":
      return (
        <button className="btn btn-primary btn-lg btn-block" aria-disabled="true" aria-busy="true">
          <span className="spinner" aria-hidden="true" />
          {cta.label}
        </button>
      )
    case "connect":
      return (
        <button className="btn btn-primary btn-lg btn-block" onClick={onConnect}>
          <Icon name="wallet" />
          Connect wallet to join
        </button>
      )
    case "submit": {
      const reasonId = `cta-why-${idSuffix}`
      return (
        <>
          <button
            className="btn btn-primary btn-lg btn-block"
            aria-disabled={cta.disabled ? "true" : undefined}
            aria-describedby={cta.reason ? reasonId : undefined}
            onClick={cta.disabled ? undefined : onSubmit}
          >
            {cta.label}
          </button>
          {cta.reason && (
            <p className={s.reason} id={reasonId}>
              <Icon name="info" />
              {cta.reason}
            </p>
          )}
        </>
      )
    }
  }
}

function SeatPreview({ filled, mySeat, tierVar }: { filled: number; mySeat: number | null; tierVar: string }) {
  const R = 18
  const C = 32
  return (
    <svg width="64" height="64" viewBox="0 0 64 64" overflow="visible" aria-hidden="true">
      <circle cx={C} cy={C} r={R} fill="var(--c-well)" stroke="var(--c-line)" />
      <circle cx={C} cy={C} r={R - 5} fill="none" stroke={`var(${tierVar})`} strokeWidth="2" />
      {Array.from({ length: SEATS }, (_, i) => {
        const a = -Math.PI / 2 + (i * 2 * Math.PI) / SEATS
        const cx = (C + Math.cos(a) * (R + 8)).toFixed(1)
        const cy = (C + Math.sin(a) * (R + 8)).toFixed(1)
        if (i === mySeat) return <circle key={i} className={s.youSeat} cx={cx} cy={cy} r="5" fill="var(--c-accent)" />
        if (mySeat === null && i === filled) {
          return (
            <circle key={i} cx={cx} cy={cy} r="5" fill="none" stroke="var(--c-accent)" strokeWidth="1.5" strokeDasharray="2.5 2" />
          )
        }
        const taken = i < filled
        return (
          <circle
            key={i}
            cx={cx}
            cy={cy}
            r="5"
            fill={taken ? "var(--c-ink-strong)" : "var(--c-card)"}
            stroke={taken ? "none" : "var(--c-control-border)"}
            strokeWidth="1.25"
          />
        )
      })}
    </svg>
  )
}
