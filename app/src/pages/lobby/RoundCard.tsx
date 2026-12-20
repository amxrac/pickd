import { Link } from "react-router"
import { Icon } from "../../components/Icon"
import { LEAGUES, SERIES } from "../../constants"
import { formatClock, localTime, spokenDuration } from "../../format"
import type { LobbySeries, Phase, StartState } from "./useLobby"
import s from "./RoundCard.module.css"

const KEEPER_GRACE_SECS = 90

type Props = {
  series: number
  data: LobbySeries
  phase: Phase
  now: number
  canOpenRounds: boolean
  startState: StartState
  onStart: () => void
}

const BADGES: Record<Exclude<Phase, "none">, { className: string; label: string }> = {
  open: { className: "badge b-open", label: "Open" },
  soon: { className: "badge b-live", label: "Locking soon" },
  locking: { className: "badge b-neutral", label: "Locking…" },
}

export function RoundCard({ series, data, phase, now, canOpenRounds, startState, onStart }: Props) {
  const info = SERIES[series]

  if (phase === "none" || !data.open) {
    return (
      <>
        <div className="card empty">
          <div className="empty-icon">
            <Icon name="clock" large />
          </div>
          <h2 id="round-heading">No {info.name.toLowerCase()} round is open</h2>
          <p>
            Anyone can start round <span className="num">#{data.nextRoundId.toString()}</span> from their wallet. Tables
            open as soon as it starts.
          </p>
          <StartButton
            label={`Start round #${data.nextRoundId}`}
            canOpenRounds={canOpenRounds}
            state={startState}
            onStart={onStart}
          />
        </div>
        <LiveStrip series={series} data={data} now={now} />
      </>
    )
  }

  const open = data.open
  const remaining = open.lockTs - now
  const stuck = phase === "locking" && now - open.lockTs >= KEEPER_GRACE_SECS
  const badge = BADGES[phase]
  const notes: Record<Exclude<Phase, "none">, string> = {
    open: "Pick 3 apps within 50 credits. Your picks stay editable until lock.",
    soon: "Picks become read-only at lock. Tables with fewer than 2 players are refunded in full.",
    locking: "Picks are locked. The round goes live once it’s locked on-chain.",
  }

  return (
    <>
      <div className={`card ${s.round}`}>
        <div className={s.main}>
          <div className={s.title}>
            <h2 id="round-heading">
              {info.name} round <span className="num">#{open.id.toString()}</span>
            </h2>
            <span className={badge.className}>
              {phase === "open" ? <span className="dot" /> : <Icon name={phase === "soon" ? "clock" : "lock"} />}
              {badge.label}
            </span>
          </div>
          <div className={s.rules}>
            <span className={s.rule}>
              <Icon name="ticket" />3 picks
            </span>
            <span className={s.rule}>
              <Icon name="wallet" />
              <span className="num">50</span>&nbsp;credits
            </span>
            <span className={`${s.rule} ${s.boost}`}>
              <Icon name="zap" />1 boosted app, ×2 if it ends up
            </span>
            <span className={s.rule}>
              <Icon name="trophy" />
              Top score wins
            </span>
          </div>
          <p className={s.note}>
            <b>{info.timing}.</b> {notes[phase]}
          </p>
          {stuck && (
            <StartButton
              label={`Lock and start round #${data.nextRoundId}`}
              canOpenRounds={canOpenRounds}
              state={startState}
              onStart={onStart}
            />
          )}
        </div>
        <div className={`${s.side} ${phase === "soon" ? s.isSoon : ""}`}>
          <div className={s.cdLabel}>
            <Icon name="lock" />
            {phase === "locking" ? "Picks locked" : "Picks lock in"}
          </div>
          <div
            className={`${s.cd} ${phase === "soon" ? s.cdSoon : ""}`}
            role="timer"
            aria-label={`Picks lock in ${spokenDuration(remaining)}`}
          >
            {formatClock(remaining)}
          </div>
          <div className={s.bar} aria-hidden="true">
            <span style={{ transform: `scaleX(${Math.min(1, Math.max(0, 1 - remaining / info.joinSecs))})` }} />
          </div>
          <div className={s.meta}>
            <span>
              Locks at <span className="num">{localTime(open.lockTs)}</span>
            </span>
          </div>
        </div>
      </div>
      <LiveStrip series={series} data={data} now={now} />
    </>
  )
}

function StartButton({
  label,
  canOpenRounds,
  state,
  onStart,
}: {
  label: string
  canOpenRounds: boolean
  state: StartState
  onStart: () => void
}) {
  if (!canOpenRounds) {
    return (
      <>
        <button className="btn btn-primary btn-lg" aria-disabled="true" aria-describedby="start-reason">
          <Icon name="play" />
          {label}
        </button>
        <span id="start-reason" className={s.reason}>
          <Icon name="info" />
          The app list is being updated. Rounds open again once it’s done.
        </span>
      </>
    )
  }
  if (state.kind !== "idle") {
    return (
      <button className="btn btn-primary btn-lg" aria-busy="true" aria-disabled="true">
        <span className="spinner" aria-hidden="true" />
        {state.kind === "signing" ? "Waiting for signature…" : "Starting on devnet…"}
      </button>
    )
  }
  return (
    <button className="btn btn-primary btn-lg" onClick={onStart}>
      <Icon name="play" />
      {label}
    </button>
  )
}

function LiveStrip({ series, data, now }: { series: number; data: LobbySeries; now: number }) {
  const live = data.live
    if (!live || live.status === "settled") return null

  const id = `#${live.id}`
  let text: string
  switch (live.status) {
    case "live":
      text = now < live.endTs ? `Round ${id} is live · ends in ${formatClock(live.endTs - now)}` : `Round ${id} is ending`
      break
    case "ended":
      text = `Round ${id} ended · payouts and refunds are sent automatically`
      break
    case "refundable":
    case "aborted":
      text = `Round ${id} didn’t run · entries are refunded automatically`
      break
    default:
      text = `Round ${id} is starting`
  }

  return (
    <div className={s.strip}>
      {live.status === "live" && <span className="dot dot-live" aria-hidden="true" />}
      <span className={s.stripText}>{text}</span>
      {data.myLiveTables.map((t) => (
        <Link
          key={t.league}
          className="btn btn-secondary"
          to={`/table?series=${SERIES[series].key}&round=${live.id}&league=${LEAGUES[t.league].key}&index=${t.tableIndex}`}
        >
          <Icon name="eye" />
          Watch your {LEAGUES[t.league].name} table
        </Link>
      ))}
    </div>
  )
}
