import { useLayoutEffect, useRef, useState } from "react"
import { Icon } from "../../components/Icon"
import { Usdc } from "../../components/Usdc"
import { SEATS } from "../../constants"
import { formatBps } from "../../scoring"
import type { PickView, PlayerRow, View } from "./view"
import s from "./Standings.module.css"

export function Standings({ view }: { view: View }) {
  const moves = useRankMoves(view.rows, view.phase === "live")
  const listRef = useFlip(view.rows.map((r) => r.key).join())
  const openSeats = view.seatsOpen ? SEATS - view.rows.length : 0

  return (
    <section aria-labelledby="standings-heading">
      <div className={s.head}>
        <h2 id="standings-heading">Table</h2>
        <span>Score = sum of 3 picks, each capped at ±100%</span>
      </div>
      <div className={`card ${s.list}`} role="list" ref={listRef}>
        {view.rows.map((row) => (
          <Row key={row.key} row={row} view={view} move={moves.get(row.key) ?? 0} />
        ))}
        {Array.from({ length: openSeats }, (_, i) => (
          <div key={`open-${i}`} className={s.openSeat}>
            <Icon name="ticket" />
            Open seat
          </div>
        ))}
      </div>
    </section>
  )
}

function Row({ row, view, move }: { row: PlayerRow; view: View; move: number }) {
  const classes = [s.row, row.you && s.you, row.winner && s.win, view.phase === "refund" && !row.you && s.dim]
  const label = [row.rank && `Rank ${row.rank}`, row.you ? "you" : row.name, row.score !== null && `score ${formatBps(row.score)}`]
    .filter(Boolean)
    .join(", ")

  return (
    <div className={classes.filter(Boolean).join(" ")} data-key={row.key} role="listitem" aria-label={label}>
      <div className={s.rank}>
        <span className={`${s.rankN} ${row.rank === 1 ? s.first : ""}`}>{row.rank ?? "–"}</span>
        {move !== 0 && (
          <span className={`${s.move} ${move > 0 ? "t-up" : "t-down"}`}>
            <Icon name={move > 0 ? "up" : "down"} />
            {Math.abs(move)}
          </span>
        )}
      </div>
      <div className={s.who}>
        <b>{row.name}</b>
        {row.you && <span className="badge b-accent">You</span>}
      </div>
      <div className={s.picks}>
        {row.picks.map((p) => (
          <PickChip key={p.index} pick={p} view={view} />
        ))}
      </div>
      <div className={s.score}>
        <span className={`num ${s.scoreV} ${row.score !== null && row.score < 0n ? "t-down" : ""}`} title={row.score === null ? undefined : `${row.score} bps`}>
          {row.score === null ? "—" : formatBps(row.score)}
        </span>
        <Payout row={row} view={view} />
      </div>
    </div>
  )
}

function Payout({ row, view }: { row: PlayerRow; view: View }) {
  switch (view.phase) {
    case "refund":
      return (
        <span className={s.po}>
          {row.claimed ? "Refunded " : "Refunding "}
          <Usdc amount={view.fee} />
        </span>
      )
    case "settled":
      return row.winner ? (
        <span className={`${s.po} ${s.poWin}`}>
          {view.winnerCount > 1 ? "Split" : "Wins"} +<Usdc amount={view.payoutEach} />
        </span>
      ) : (
        <span className={s.po}>No payout</span>
      )
    case "live":
      return <span className={s.po}>Live</span>
    case "ending":
      return <span className={s.po}>{view.endPrices ? "Final" : "Ending…"}</span>
    case "waiting":
      return null
  }
}

export function PickChip({ pick, view }: { pick: PickView; view: View }) {
  const classes = [s.pick, pick.boosted && s.pickBoost, (pick.paused || pick.staleZero) && s.pickStale]
  const shown = pick.staleZero ? 0n : pick.changeBps

  let note = null
  if (pick.voided) note = "no start price · counts 0%"
  else if (pick.staleZero) note = "stale feed · 0%"
  else if (pick.paused) note = "paused"
  else if (pick.capped && pick.changeBps !== null) note = `counts ${pick.changeBps > 0n ? "+" : "\u2212"}100%`

  return (
    <span className={classes.filter(Boolean).join(" ")}>
      <span className={s.mark} style={{ background: pick.app.color }} aria-hidden="true">
        {pick.app.ticker.slice(0, 3)}
      </span>
      {pick.app.ticker}
      {shown === null ? <span className="num t-sub">—</span> : <TickValue bps={shown} />}
      {note && (
        <span className={s.note}>
          <Icon name={pick.paused || pick.staleZero ? "pause" : pick.capped ? "cap" : "info"} />
          {note}
        </span>
      )}
      {pick.boosted && <BoostTag pick={pick} view={view} />}
    </span>
  )
}

export function BoostTag({ pick, view }: { pick: PickView; view: View }) {
  if (!view.endPrices) {
    return (
      <span className={s.boostTag}>
        <Icon name="zap" />
        ×2 if up
      </span>
    )
  }
  return pick.scoreBps > 0n ? (
    <span className={s.boostTag}>
      <Icon name="zap" />
      ×2 applied
    </span>
  ) : (
    <span className={`${s.boostTag} ${s.boostDown}`}>
      <Icon name="zap" />
      Boost · ended down
    </span>
  )
}

export function TickValue({ bps }: { bps: bigint }) {
  const [prev, setPrev] = useState(bps)
  const [dir, setDir] = useState<"up" | "down" | null>(null)
  if (bps !== prev) {
    setPrev(bps)
    setDir(bps > prev ? "up" : "down")
  }
  const color = bps < 0n ? "t-down" : bps > 0n ? "t-up" : "t-sub"
  const flash = dir === "up" ? s.tickUp : dir === "down" ? s.tickDown : ""
  return (
    <span key={bps.toString()} className={`num ${s.value} ${color} ${flash}`} title={`${bps} bps`}>
      {formatBps(bps)}
    </span>
  )
}

function useRankMoves(rows: PlayerRow[], live: boolean): Map<string, number> {
  const ranks = rows.map((r) => `${r.key}:${r.rank}`).join()
  const [state, setState] = useState({ ranks, prev: new Map(rows.map((r) => [r.key, r.rank])), moves: new Map<string, number>() })
  if (ranks !== state.ranks) {
    const moves = new Map<string, number>()
    for (const r of rows) {
      const before = state.prev.get(r.key)
      if (live && r.rank !== null && before != null && before !== r.rank) moves.set(r.key, before - r.rank)
    }
    setState({ ranks, prev: new Map(rows.map((r) => [r.key, r.rank])), moves })
  }
  return state.moves
}

function useFlip(order: string) {
  const ref = useRef<HTMLDivElement>(null)
  const offsets = useRef(new Map<string, number>())

  useLayoutEffect(() => {
    const list = ref.current
    if (!list) return
    const rows = Array.from(list.querySelectorAll<HTMLElement>('[data-key]'))
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches
    for (const row of rows) {
      const key = row.dataset.key ?? ""
      const before = offsets.current.get(key)
      offsets.current.set(key, row.offsetTop)
      if (reduce || before === undefined || before === row.offsetTop) continue
      row.animate([{ transform: `translateY(${before - row.offsetTop}px)` }, { transform: "none" }], {
        duration: 450,
        easing: "cubic-bezier(0.23, 1, 0.32, 1)",
      })
    }
  }, [order])

  return ref
}
