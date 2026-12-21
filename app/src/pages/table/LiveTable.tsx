import { useWallet } from "@solana/wallet-adapter-react"
import { useEffect, useRef, useState, type CSSProperties } from "react"
import { Link, useSearchParams } from "react-router"
import { Icon } from "../../components/Icon"
import { useToast } from "../../components/toast-context"
import { Usdc } from "../../components/Usdc"
import { LEAGUES, SEATS, SERIES } from "../../constants"
import { formatClock, spokenDuration } from "../../format"
import { useNotifications } from "../../notifications"
import { formatBps } from "../../scoring"
import { explorerTx } from "../../solana/explorer"
import type { Round } from "../../solana/accounts"
import { useNow } from "../../useNow"
import { NotFound } from "../NotFound"
import { Standings } from "./Standings"
import { TableSide } from "./TableSide"
import {
  isFinal,
  parseTableParams,
  tablePhase,
  useLiveRound,
  useTableState,
  type TableParams,
} from "./useTable"
import { buildView, type View } from "./view"
import s from "./LiveTable.module.css"
import type { Origin } from "./useTable"

function backLink(from: Origin, seriesKey: string): { to: string; label: string } {
  switch (from) {
    case "entries":
      return { to: "/entries", label: "My entries" }
    case "notifications":
      return { to: "/notifications", label: "Notifications" }
    case "lobby":
      return { to: `/?series=${seriesKey}`, label: "Lobby" }
  }
}

export function LiveTable() {
  const [params] = useSearchParams()
  const parsed = parseTableParams(params)
  if (!parsed) return <NotFound />
  return <TableScreen key={params.toString()} params={parsed} />
}

function TableScreen({ params }: { params: TableParams }) {
  const { publicKey } = useWallet()
  const now = useNow()
  const [final, setFinal] = useState(false)
  const roundQuery = useLiveRound(params, final)
  const tableQuery = useTableState(params, final)

  const round = roundQuery.data?.round
  const state = tableQuery.data
  const phase = round && state ? tablePhase(round, state.table, now) : null
  const view = round && state && phase ? buildView(round, state, phase, now, publicKey, params.series, params.league) : null

  const nowFinal = Boolean(phase && state && isFinal(phase, state.table, state.entries))
  if (nowFinal !== final) setFinal(nowFinal)

  const error = roundQuery.error ?? tableQuery.error
  useEffect(() => {
    if (error) console.error(error)
  }, [error])

  const series = SERIES[params.series]
  const back = backLink(params.from, series.key)

  let body
  if (roundQuery.isPending || tableQuery.isPending) body = <TableSkeleton />
  else if (!view || !round || !state) {
    const missing = roundQuery.data === null || tableQuery.data === null
    body = (
      <div className="banner banner-error" role="alert">
        <Icon name="alert" />
        <div>
          {missing ? (
            <>
              <b>This table doesn’t exist.</b> Nobody sat down at table {params.index + 1} in this round.
            </>
          ) : (
            <>
              <b>Couldn’t load this table.</b> Your entry is safe on-chain. Check your connection, then try again.
            </>
          )}
        </div>
        {!missing && (
          <button
            className="btn btn-secondary"
            onClick={() => {
              void roundQuery.refetch()
              void tableQuery.refetch()
            }}
          >
            <Icon name="refresh" />
            Try again
          </button>
        )}
      </div>
    )
  } else {
    body = (
      <>
        <Hero view={view} params={params} now={now} round={round} />
        <Strips view={view} params={params} />
        <div className={s.grid}>
          <div>
            <Standings view={view} />
            <ResultCard view={view} tableAddress={state.table.address.toBase58()} />
          </div>
          <TableSide view={view} series={params.series} league={params.league} />
        </div>
        <RankAnnouncer view={view} />
      </>
    )
  }

  return (
    <>
      <Link className={s.back} to={back.to}>
        <Icon name="left" />
        {back.label}
      </Link>
      {body}
    </>
  )
}

type HeroProps = { view: View; params: TableParams; now: number; round: Round }

function Hero({ view, params, now, round }: HeroProps) {
  const league = LEAGUES[params.league]
  const { lockTs, endTs, status } = round
  const headlines: Record<View["phase"], [string, string]> = {
    waiting: ["The room is", "filling."],
    live: ["The room is", "hot."],
    ending: ["Counting the", "cards."],
    settled: ["Cards on the", "table."],
    refund: view.refundReason === "aborted" ? ["Called", "off."] : ["Empty", "chairs."],
  }
  const [lead, lean] = headlines[view.phase]

  let clock = null
  if (view.phase === "waiting" && status === "open") {
    clock = (
      <div className={s.clock}>
        <div className={s.clockLabel}>Picks lock in</div>
        <div className={`num ${s.clockTime}`} role="timer" aria-label={`Picks lock in ${spokenDuration(lockTs - now)}`}>
          {formatClock(lockTs - now)}
        </div>
        <div className={s.clockSub}>
          {view.rows.length} of {SEATS} seats
        </div>
      </div>
    )
  } else if (view.phase === "waiting") {
    clock = (
      <div className={s.clock}>
        <div className={s.clockLabel}>Starting…</div>
        <div className={`num ${s.clockTime} ${s.muted}`}>--:--</div>
      </div>
    )
  } else if (view.phase === "live") {
    clock = (
      <div className={s.clock}>
        <div className={s.clockLabel}>Ends in</div>
        <div className={`num ${s.clockTime}`} role="timer" aria-label={`Ends in ${spokenDuration(endTs - now)}`}>
          {formatClock(endTs - now)}
        </div>
        <Freshness newest={view.newestPriceTs} now={now} staleSecs={SERIES[params.series].staleSecs} />
      </div>
    )
  }

  return (
    <section className={s.hero}>
      <div>
        <p className={s.eyebrow}>
          {SERIES[params.series].name} round #{params.roundId.toString()} ·{" "}
          <span className={s.ring} style={{ "--tier": `var(${league.tierVar})` } as CSSProperties} aria-hidden="true" />
          {league.name}
          {params.index > 0 && <> · table {params.index + 1}</>}
        </p>
        <h1 className={s.title}>
          <span className="sr-only">Live table: </span>
          {lead} <span className={s.lean}>{lean}</span>
        </h1>
        <div className={s.meta}>
          <PhaseBadge view={view} />
          <span>
            Pot <Usdc amount={view.pot} />
          </span>
        </div>
      </div>
      {clock}
    </section>
  )
}

function PhaseBadge({ view }: { view: View }) {
  switch (view.phase) {
    case "waiting":
      return <span className="badge b-neutral">Waiting to start</span>
    case "live":
      return (
        <span className="badge b-live">
          <span className="dot dot-live" />
          Live
        </span>
      )
    case "ending":
      return <span className="badge b-accent">Ended · settling</span>
    case "settled":
      return (
        <span className="badge b-open">
          <Icon name="check" />
          Settled
        </span>
      )
    case "refund":
      return (
        <span className="badge b-accent">
          <Icon name="refresh" />
          Not played · refunding
        </span>
      )
  }
}

function Freshness({ newest, now, staleSecs }: { newest: number | null; now: number; staleSecs: number }) {
  if (newest === null) return <div className={s.clockSub}>Waiting for the first prices</div>
  const age = Math.max(0, now - newest)
  const ago = age < 60 ? `${age}s` : `${Math.floor(age / 60)} min`
  if (age > staleSecs / 2) {
    return (
      <div className={`${s.clockSub} t-live`}>
        Prices updated <span className="num">{ago}</span> ago · waiting for the next update
      </div>
    )
  }
  return (
    <div className={s.clockSub}>
      Prices updated <span className="num">{ago}</span> ago
    </div>
  )
}

function Strips({ view, params }: { view: View; params: TableParams }) {
  const toast = useToast()
  const strips = []
  const staleSecs = SERIES[params.series].staleSecs
  const windowText = staleSecs < 60 ? `${staleSecs} seconds` : `${staleSecs / 60} minute${staleSecs > 60 ? "s" : ""}`
  const playing = view.phase !== "waiting" && view.phase !== "refund"

  const [revealed, setRevealed] = useState(false)
  const boostIndex = view.boost?.index ?? null
  const seen = useRef<number | null | undefined>(undefined)
  useEffect(() => {
    const before = seen.current
    seen.current = boostIndex
    if (before === null && boostIndex !== null && view.boost) {
      setRevealed(true)
      toast.show(`Boost revealed: ${view.boost.app.ticker}. It scores ×2 if it ends the round up.`, "zap")
    }
  }, [boostIndex, view.boost, toast])

  if (playing) {
    if (view.boost) {
      const pickedHere = view.rows.some((r) => r.picks.some((p) => p.index === view.boost!.index))
      let tail = "scores ×2 if it ends the round up."
      if (!pickedHere) tail = "is this round’s boosted app. Nobody at this table picked it."
      else if (view.endPrices) tail = view.boost.scoreBps > 0n ? "ended up, so its change counted twice." : "ended down, so it counted once."
      strips.push(
        <div key="boost" className={`${s.boost} ${s.boostOn} ${revealed ? s.reveal : ""}`}>
          <span className={s.chip}>
            <Icon name="zap" />
            Boost
          </span>
          <span>
            <span className={s.boostApp}>
              <span className={s.mark} style={{ background: view.boost.app.color }} aria-hidden="true">
                {view.boost.app.ticker.slice(0, 3)}
              </span>
              {view.boost.app.ticker}
            </span>{" "}
            <span className={s.boostSub}>{tail}</span>
          </span>
        </div>,
      )
    } else if (view.endPrices || view.phase === "settled") {
      strips.push(
        <div key="boost" className={`${s.boost} ${s.boostMissed}`}>
          <Icon name="info" />
          <span>
            <b>No boost this round.</b> The random draw didn’t arrive before the round ended, so every pick counts once.
          </span>
        </div>,
      )
    } else {
      strips.push(
        <div key="boost" className={`${s.boost} ${s.boostPending}`} role="status">
          <span className="spinner" aria-hidden="true" />
          <span>
            <b>Drawing the boost…</b> One app will score ×2 if it ends the round up.
          </span>
        </div>,
      )
    }

    const paused = view.apps.filter((p) => p.paused)
    if (paused.length) {
      strips.push(
        <div key="paused" className="banner banner-live" role="status">
          <Icon name="pause" />
          <div>
            <b>{paused.map((p) => p.app.ticker).join(", ")}: price hasn’t updated recently.</b> A price that doesn’t update in
            the last {windowText} of the round scores 0%.
          </div>
        </div>,
      )
    }
    const stale = view.apps.filter((p) => p.staleZero)
    if (stale.length) {
      strips.push(
        <div key="stale" className="banner banner-neutral">
          <Icon name="pause" />
          <div>
            <b>{stale.map((p) => p.app.ticker).join(", ")} scored 0%.</b> The price didn’t update in the last {windowText} of
            the round.
          </div>
        </div>,
      )
    }
    const capped = view.apps.filter((p) => p.capped && p.changeBps !== null)
    for (const p of capped) {
      strips.push(
        <div key={`cap-${p.index}`} className="banner banner-neutral">
          <Icon name="cap" />
          <div>
            <b>
              {p.app.ticker} is {p.changeBps! > 0n ? "up" : "down"} <span className="num">{formatBps(p.changeBps!)}</span>.
            </b>{" "}
            Each pick counts at most <span className="num">±100%</span>.
          </div>
        </div>,
      )
    }
  }

  if (view.phase === "ending") {
    strips.push(
      <div key="ending" className="banner banner-accent" role="status">
        <span className="spinner" aria-hidden="true" />
        <div>{view.endPrices ? "Final scores are in. Settling on-chain…" : "The round has ended. Waiting for final prices…"}</div>
      </div>,
    )
  }
  if (view.phase === "waiting") {
    strips.push(
      <div key="waiting" className="banner banner-neutral">
        <Icon name="info" />
        <div>
          {view.rows.length} of {SEATS} seats filled.
        </div>
      </div>,
    )
  }
  return strips.length ? <div className={s.strips}>{strips}</div> : null
}

function ResultCard({ view, tableAddress }: { view: View; tableAddress: string }) {
  const { events } = useNotifications()
  const mine = view.rows.find((r) => r.you)
  const here = events?.filter((e) => e.table_addr === tableAddress) ?? []
  const settleSig = here.find((e) => e.type === "results")?.sig
  const payoutSig = here.find((e) => e.type === "paid" || e.type === "refunded")?.sig

  const chain = settleSig ? (
    <p className={s.chain}>
      <Icon name="link" />
      Settled on-chain by the program ·{" "}
      <a href={explorerTx(settleSig)} target="_blank" rel="noopener noreferrer">
        View on Solana Explorer
      </a>
    </p>
  ) : null

  const payLine = (amount: bigint, kind: "win" | "refund") =>
    mine?.claimed ? (
      <p className={s.pay}>
        <Icon name="check" />
        <span>
          {kind === "win" ? "Paid" : "Refunded"} <Usdc amount={amount} />
          {payoutSig && (
            <>
              {" · "}
              <a href={explorerTx(payoutSig)} target="_blank" rel="noopener noreferrer">
                View transaction
              </a>
            </>
          )}
        </span>
      </p>
    ) : (
      <p className={s.pay} role="status">
        <span className="spinner" aria-hidden="true" />
        <span>
          {kind === "win" ? "Sending" : "Refunding"} <Usdc amount={amount} /> to your wallet automatically.
        </span>
      </p>
    )

  if (view.phase === "refund") {
    return (
      <div className={`card ${s.result} enter`}>
        <div className={s.resultTop}>
          <div>
            <p className={s.resultKey}>Not played</p>
            <h2>{view.refundReason === "aborted" ? "The round didn’t start." : "Not enough players."}</h2>
          </div>
          ...
        <p className={s.breakdown}>
          {view.refundReason === "aborted"
            ? "The round couldn’t start in time, so every fee is refunded in full."
            : "A table needs 2 players at lock to play, so every fee is refunded in full."}
        </p>
          <span className={`num ${s.amount}`}>
            <Usdc amount={view.fee} />
          </span>
        </div>
        <p className={s.breakdown}>A table needs 2 players at lock to play, so every fee is refunded in full.</p>
        {mine && payLine(view.fee, "refund")}
      </div>
    )
  }

  if (view.phase !== "settled") return null
  const winners = view.rows.filter((r) => r.winner)
  const youWin = winners.some((r) => r.you)
  const names = winners.map((r) => (r.you ? "You" : r.name))
  let title = `${names[0]} takes the pot.`
  if (winners.length > 1) title = `${names.join(" and ")} split the pot.`
  else if (youWin) title = "You take the pot."

  return (
    <div className={`card ${s.result} ${youWin ? s.resultWin : ""} enter`}>
      <div className={s.resultTop}>
        <div>
          <p className={s.resultKey}>{winners.length > 1 ? "Shared win" : "Winner"}</p>
          <h2>{title}</h2>
        </div>
        <span className={`num ${s.amount}`}>
          <Usdc amount={view.payoutEach} />
          {winners.length > 1 && <span className="unit"> each</span>}
        </span>
      </div>
      {winners.length > 1 && <p className={s.breakdown}>Same top score, so the pot is split {winners.length} ways.</p>}
      {youWin && payLine(view.payoutEach, "win")}
      {chain}
    </div>
  )
}

function RankAnnouncer({ view }: { view: View }) {
  const you = view.rows.find((r) => r.you)
  const rank = view.phase === "live" ? (you?.rank ?? null) : null
  const [state, setState] = useState<{ rank: number | null; message: string }>({ rank, message: "" })
  if (rank !== state.rank) {
    const message =
      rank !== null && state.rank !== null
        ? `You moved ${rank < state.rank ? "up" : "down"} to rank ${rank} of ${view.rows.length}.`
        : state.message
    setState({ rank, message })
  }
  return (
    <div className="sr-only" aria-live="polite">
      {state.message}
    </div>
  )
}

function TableSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading the table" className={s.skeleton}>
      <div className="sk" style={{ width: "50%", height: 60 }} />
      <div className={s.grid}>
        <div className="card">
          {Array.from({ length: SEATS }, (_, i) => (
            <div key={i} className="sk" style={{ height: 48, margin: 12 }} />
          ))}
        </div>
        <div className="sk" style={{ height: 220 }} />
      </div>
    </div>
  )
}
