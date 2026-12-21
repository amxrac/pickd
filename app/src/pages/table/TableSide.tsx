import { LEAGUES, SEATS, SERIES } from "../../constants"
import { formatUsdc } from "../../format"
import { BoostTag, TickValue } from "./Standings"
import type { View } from "./view"
import s from "./TableSide.module.css"

export function TableSide({ view, series, league }: { view: View; series: number; league: number }) {
  const ranked = view.phase !== "waiting" && view.phase !== "refund"
  const staleSecs = SERIES[series].staleSecs
  let column = ""
  if (view.phase === "live") column = "live"
  else if (view.endPrices) column = "final"

  return (
    <aside className={s.side} aria-label="Table and prices">
      <div className={`card ${s.tableCard}`}>
        <SeatRing view={view} tierVar={LEAGUES[league].tierVar} ranked={ranked} />
        <p className={s.cap}>{ranked ? "Numbers show each player's rank. You're violet. The ringed seat is in the lead." : "Seats fill as players join."}</p>
      </div>

      <div className={`card ${s.prices}`}>
        <h3>
          Price change since start <span>{column}</span>
        </h3>
        {view.apps.map((p) => {
          const shown = p.staleZero ? 0n : p.changeBps
          return (
            <div key={p.index} className={s.px}>
              <span className={s.mark} style={{ background: p.app.color }} aria-hidden="true">
                {p.app.ticker.slice(0, 3)}
              </span>
              <span>{p.app.ticker}</span>
              {p.boosted && <BoostTag pick={p} view={view} />}
              {p.paused && <span className={s.note}>paused</span>}
              {p.staleZero && <span className={s.note}>0% · stale</span>}
              {p.voided && <span className={s.note}>no start price</span>}
              <span className={s.value}>{shown === null ? <span className="num t-sub">—</span> : <TickValue bps={shown} />}</span>
            </div>
          )
        })}
        <p className={s.rule}>
          Raw change of each app’s token price. In the score, each pick counts at most ±100%. The boosted app counts ×2
          only if it ends up. An app whose price doesn’t update in the last {staleSecs < 60 ? `${staleSecs} s` : `${staleSecs / 60} min`}{" "}
          of the round scores 0%.
        </p>
      </div>
    </aside>
  )
}

const R = 56
const C = 90

function SeatRing({ view, tierVar, ranked }: { view: View; tierVar: string; ranked: boolean }) {
  const bySeat = new Map(view.rows.map((r) => [r.seat, r]))
  return (
    <svg
      width="180"
      height="180"
      viewBox="0 0 180 180"
      role="img"
      aria-label={`Table seats: ${view.rows.length} of ${SEATS} filled${ranked ? ", numbers show rank" : ""}`}
    >
      <circle cx={C} cy={C} r={R} fill="var(--c-well)" stroke="var(--c-line)" />
      <circle cx={C} cy={C} r={R - 8} fill="none" stroke={`var(${tierVar})`} strokeWidth="3" />
      <text x={C} y={C - 4} textAnchor="middle" className={s.potText}>
        {formatUsdc(view.pot)}
      </text>
      <text x={C} y={C + 14} textAnchor="middle" className={s.potLabel}>
        tUSDC pot
      </text>
      {Array.from({ length: SEATS }, (_, seat) => {
        const a = -Math.PI / 2 + (seat * 2 * Math.PI) / SEATS
        const x = C + Math.cos(a) * (R + 22)
        const y = C + Math.sin(a) * (R + 22)
        const row = bySeat.get(seat)
        if (!row) {
          return <circle key={seat} cx={x} cy={y} r="14" fill="var(--c-card)" stroke="var(--c-control-border)" strokeDasharray="3 3" />
        }
        return (
          <g key={seat}>
            <circle cx={x} cy={y} r="16" fill={row.you ? "var(--c-accent)" : "var(--c-ink-strong)"} />
            {ranked && row.rank === 1 && <circle cx={x} cy={y} r="20" fill="none" stroke="var(--c-accent)" strokeWidth="2" />}
            <text x={x} y={y + 4.5} textAnchor="middle" className={row.you ? s.seatTextYou : s.seatText}>
              {ranked && row.rank ? row.rank : row.named ? row.name.slice(0, 1).toUpperCase() : ""}
            </text>
          </g>
        )
      })}
    </svg>
  )
}
