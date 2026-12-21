import type { CSSProperties, MouseEvent } from "react"
import { Link, useNavigate } from "react-router"
import { Icon } from "../../components/Icon"
import { Usdc } from "../../components/Usdc"
import { LEAGUES, SERIES } from "../../constants"
import { formatClock } from "../../format"
import { bpsTone, formatBps } from "../../scoring"
import { explorerTx } from "../../solana/explorer"
import type { PickView } from "../table/view"
import type { EntryItem } from "./useEntries"
import s from "./Entries.module.css"

type Props = {
  item: EntryItem
  now: number
  move: number
  flash: boolean
  payoutSig: string | null
  busy: boolean
  onPayout: (item: EntryItem) => void
}

export function EntryRow({ item, now, move, flash, payoutSig, busy, onPayout }: Props) {
  const navigate = useNavigate()
  const league = LEAGUES[item.league]
  const series = SERIES[item.series]
  const tablePath = `/table?series=${series.key}&round=${item.round.id}&league=${league.key}&index=${item.tableIndex}&from=entries`
  const owed = (item.status === "won" || item.status === "refund") && !item.paid
  const played = item.status !== "refund" && item.status !== "refunded"
  const score = played ? item.me.score : null

  const onRowClick = (e: MouseEvent) => {
    if ((e.target as HTMLElement).closest("a, button")) return
    navigate(tablePath)
  }

  return (
    <div
      className={`${s.row} ${s.clickable} ${owed ? s.attn : ""} ${flash ? s.flash : ""}`}
      role="row"
      onClick={onRowClick}
    >
      <Link className={s.entry} to={tablePath} role="cell">
        <span className={s.entryTop}>
          <span className={s.series}>{series.name}</span>
          <span className={s.roundNo}>#{item.round.id.toString()}</span>
        </span>
        <span className={s.league} style={{ "--tier": `var(${league.tierVar})` } as CSSProperties}>
          <span className={s.ring} aria-hidden="true" />
          {league.name}
          {item.tableIndex > 0 && (
            <span className="t-sub">
              · table <span className="num">{item.tableIndex + 1}</span>
            </span>
          )}
        </span>
      </Link>

      <div className={s.picks} role="cell" aria-label="Picks">
        {item.me.picks.map((p) => (
          <Pick key={p.index} pick={p} started={score !== null} final={item.view.endPrices} />
        ))}
      </div>

      <div className={s.score} role="cell">
        <span className="sr-only">Score </span>
        {score === null ? (
          <span className={`${s.scoreValue} t-sub`}>—</span>
        ) : (
          <span className={`${s.scoreValue} ${bpsTone(score) === "t-down" ? "t-down" : ""}`} title={`${score} bps`}>
            {formatBps(score)}
          </span>
        )}
        <span className={s.scoreSub}>{scoreSub(item, score !== null)}</span>
      </div>

      <div className={s.rank} role="cell">
        <span className="sr-only">Rank </span>
        <span key={item.me.rank ?? "none"} className={move ? s.bump : undefined}>
          <span className={s.rankValue}>{item.me.rank ?? "—"}</span>
          <span className={s.rankOf}>/{item.players}</span>
        </span>
        {move !== 0 && (
          <span className={`${s.move} ${move > 0 ? "t-up" : "t-down"}`}>
            <Icon name={move > 0 ? "up" : "down"} />
            {move > 0 ? "up" : "down"} {Math.abs(move)}
          </span>
        )}
      </div>

      <div className={s.statusCol} role="cell">
        <StatusBadge item={item} />
        {item.refundWhy && <span className={s.why}>{item.refundWhy}</span>}
      </div>

      <div className={s.actions} role="cell">
        <Action item={item} now={now} payoutSig={payoutSig} busy={busy} onPayout={onPayout} />
      </div>
    </div>
  )
}

function scoreSub(item: EntryItem, scored: boolean): string {
  if (scored) return item.status === "live" ? "Live" : "Final"
  return item.status === "taking" || item.status === "starting" ? "Not started" : "Not played"
}

function StatusBadge({ item }: { item: EntryItem }) {
  switch (item.status) {
    case "taking":
      return (
        <span className="badge b-open">
          <span className="dot" />
          Taking entries
        </span>
      )
    case "starting":
      return <span className="badge b-neutral">Starting</span>
    case "live":
      return (
        <span className="badge b-live">
          <span className="dot dot-live" />
          Live
        </span>
      )
    case "settling":
      return <span className="badge b-accent">Settling on-chain</span>
    case "won":
      return (
        <span className="badge b-open">
          <Icon name="trophy" />
          Won{item.view.winnerCount > 1 ? " · tie, split" : ""}
        </span>
      )
    case "lost":
      return <span className="badge b-neutral">Lost</span>
    case "refund":
      return (
        <span className="badge b-accent">
          <Icon name="refresh" />
          Refund
        </span>
      )
    case "refunded":
      return (
        <span className="badge b-neutral">
          <Icon name="refresh" />
          Refunded
        </span>
      )
  }
}

function Action({ item, now, payoutSig, busy, onPayout }: Omit<Props, "move" | "flash">) {
  const league = LEAGUES[item.league]
  if (item.status === "taking") {
    return (
      <>
        <span className={s.txt}>
          Locks in <span className="num">{formatClock(item.round.lockTs - now)}</span>
        </span>
        <Link
          className="btn btn-secondary"
          to={`/join?series=${SERIES[item.series].key}&round=${item.round.id}&league=${league.key}`}
        >
          Edit picks
        </Link>
      </>
    )
  }
  if (item.status === "starting") return <span className={s.txt}>Starting…</span>
  if (item.status === "live") {
    return (
      <span className={s.txt}>
        Ends in <span className="num">{formatClock(item.round.endTs - now)}</span>
      </span>
    )
  }
  if (item.status === "settling") {
    return (
      <span className={s.txt}>
        <span className="spinner" aria-hidden="true" />
        Results being finalised
      </span>
    )
  }
  if (item.amount === null) return <span className={s.txt}>No payout</span>

  const win = item.status === "won"
  if (!item.paid) {
    return (
      <span className={s.sending} role="status">
        <span className={s.nowrap}>
          {win ? "Sending" : "Refunding"} <Usdc amount={item.amount} />
        </span>
        <span className={s.sendingSub}>
          Sent automatically ·{" "}
          {busy ? (
            <span className={s.inlineBusy}>
              <span className="spinner" aria-hidden="true" />
              Sending…
            </span>
          ) : (
            <button className={s.linkButton} onClick={() => onPayout(item)}>
              {win ? "Claim now" : "Refund now"}
            </button>
          )}
        </span>
      </span>
    )
  }
  return (
    <span className={s.paid}>
      <span className={s.ok}>
        <Icon name="check" />
        <span className={s.nowrap}>
          {win ? "Paid" : "Refunded"} <Usdc amount={item.amount} />
        </span>
      </span>
      {payoutSig && (
        <a href={explorerTx(payoutSig)} target="_blank" rel="noopener noreferrer">
          View transaction <Icon name="external" />
        </a>
      )}
    </span>
  )
}

function Pick({ pick, started, final }: { pick: PickView; started: boolean; final: boolean }) {
  const change = pick.staleZero ? 0n : pick.changeBps
  const tone = change === null ? "t-sub" : bpsTone(change)
  return (
    <span className={`${s.pick} ${pick.boosted && started ? s.pickBoost : ""}`}>
      <span className={s.mark} style={{ background: pick.app.color }} aria-hidden="true">
        {pick.app.ticker.slice(0, 3)}
      </span>
      {pick.app.ticker}
      {started && change !== null && <span className={`num ${tone}`}>{formatBps(change)}</span>}
      {pick.boosted && started && <BoostTag scoreUp={pick.scoreBps > 0n} final={final} />}
    </span>
  )
}

function BoostTag({ scoreUp, final }: { scoreUp: boolean; final: boolean }) {
  if (!final) {
    return (
      <span className={s.boostTag}>
        <Icon name="zap" />×2 if up
      </span>
    )
  }
  return scoreUp ? (
    <span className={s.boostTag}>
      <Icon name="zap" />×2 applied
    </span>
  ) : (
    <span className={`${s.boostTag} ${s.boostDown}`}>
      <Icon name="zap" />
      Boost · ended down
    </span>
  )
}
