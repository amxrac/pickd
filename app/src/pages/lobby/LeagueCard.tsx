import type { PublicKey } from "@solana/web3.js"
import { useState, type CSSProperties } from "react"
import { Link } from "react-router"
import { Icon } from "../../components/Icon"
import { Usdc } from "../../components/Usdc"
import { LEAGUES, SEATS, SERIES } from "../../constants"
import type { Entry, Round, Table } from "../../solana/accounts"
import type { Phase } from "./useLobby"
import s from "./LeagueCard.module.css"

type Props = {
  series: number
  league: number
  round: Round
  phase: Exclude<Phase, "none">
  table: Table | null
  myEntry: Entry | null
  player: PublicKey | null
  onConnect: () => void
}

export function LeagueCard({ series, league, round, phase, table, myEntry, player, onConnect }: Props) {
  const info = LEAGUES[league]
  const filled = table?.players.length ?? 0
  const tableIndex = round.openTable[league]
  const mySeat = player && table ? table.players.findIndex((p) => p.equals(player)) : -1
  const joinable = phase !== "locking"
  const pop = useSeatPop(filled)
  const joinPath = `/join?series=${SERIES[series].key}&round=${round.id}&league=${info.key}`

  let status = null
  if (!joinable) {
    status = (
      <span className={s.t2}>
        <Icon name="lock" />
        Picks locked
      </span>
    )
  } else if (filled === 1) {
    status = (
      <span className={`${s.t2} ${s.warn}`}>
        <Icon name="alert" />
        Needs 1 more player. Refunded in full if no one joins by lock.
      </span>
    )
  } else if (filled === SEATS) {
    status = (
      <span className={s.t2}>
        Full. Joining opens table <span className="num">{tableIndex + 2}</span>.
      </span>
    )
  }

  let action
  if (!joinable) {
    action = (
      <>
        <button className="btn btn-secondary btn-block" aria-disabled="true" aria-describedby={`reason-${info.key}`}>
          {myEntry ? "Edit picks" : `Join ${info.name} · ${formatFee(info.fee)} tUSDC`}
        </button>
        <span className={s.reason} id={`reason-${info.key}`}>
          <Icon name="info" />
          {myEntry ? "Picks are locked for this round." : "Joining opens with the next round."}
        </span>
      </>
    )
  } else if (myEntry) {
    action = (
      <Link className="btn btn-accent-outline btn-block" to={`${joinPath}&edit=1`}>
        Edit picks
      </Link>
    )
  } else if (!player) {
    action = (
      <button className={`btn btn-accent-outline btn-block ${s.join}`} onClick={onConnect}>
        Join {info.name} · {formatFee(info.fee)} tUSDC
      </button>
    )
  } else {
    action = (
      <Link className={`btn btn-accent-outline btn-block ${s.join}`} to={joinPath}>
        Join {info.name} · {formatFee(info.fee)} tUSDC
      </Link>
    )
  }

  const seatsLabel = `${filled} of ${SEATS} seats filled${mySeat >= 0 ? ", including you" : ""}`

  return (
    <article
      className={`card ${s.league} ${myEntry ? s.mine : ""}`}
      style={{ "--tier": `var(${info.tierVar})` } as CSSProperties}
      aria-labelledby={`league-${info.key}`}
    >
      <div className={s.top}>
        <span className={s.tier} aria-hidden="true">
          {info.name[0]}
        </span>
        <div>
          <h3 className={s.name} id={`league-${info.key}`}>
            {info.name}
          </h3>
          {myEntry && (
            <span className="badge b-accent">
              <Icon name="check" />
              You’re in
            </span>
          )}
        </div>
        <div className={s.fee}>
          Entry
          <span className={`num ${s.feeBig}`}>
            {formatFee(info.fee)}
            <span className="unit">&nbsp;tUSDC</span>
          </span>
        </div>
      </div>
      <div className={s.mid}>
        <div role="img" aria-label={seatsLabel}>
          <SeatRing filled={filled} mySeat={mySeat} open={joinable} pop={pop} />
        </div>
        <div className={s.table}>
          <span className={s.t1}>
            Table <span className="num">{tableIndex + 1}</span> · <span className="num">{filled}</span> of{" "}
            <span className="num">{SEATS}</span> seats
          </span>
          {status}
        </div>
      </div>
      <dl className={s.stats}>
        <div>
          <dt>Pot now</dt>
          <dd>
            <Usdc amount={table?.pot ?? 0n} />
          </dd>
        </div>
        <div>
          <dt>Pot if full</dt>
          <dd>
            <Usdc amount={info.fee * BigInt(SEATS)} />
          </dd>
        </div>
      </dl>
      <div className={s.foot}>{action}</div>
    </article>
  )
}

const formatFee = (fee: bigint) => (fee / 1_000_000n).toString()

function useSeatPop(filled: number): number | null {
  const [prev, setPrev] = useState(filled)
  const [pop, setPop] = useState<number | null>(null)
  if (filled !== prev) {
    setPrev(filled)
    setPop(filled > prev ? filled - 1 : null)
  }
  return pop
}

const R = 30
const C = 52

function SeatRing({ filled, mySeat, open, pop }: { filled: number; mySeat: number; open: boolean; pop: number | null }) {
  return (
    <svg width="104" height="104" viewBox="0 0 104 104" overflow="visible" aria-hidden="true" className={s.ring}>
      <circle cx={C} cy={C} r={R} fill="var(--c-well)" stroke="var(--c-line)" />
      <circle cx={C} cy={C} r={R - 6} fill="none" stroke="var(--tier)" strokeWidth="2.5" />
      {Array.from({ length: SEATS }, (_, i) => {
        const a = -Math.PI / 2 + (i * 2 * Math.PI) / SEATS
        const taken = i < filled
        const next = open && i === filled
        let fill = "var(--c-card)"
        if (i === mySeat) fill = "var(--c-accent)"
        else if (taken) fill = "var(--c-ink-strong)"
        return (
          <circle
            key={i === pop ? `pop-${i}` : i}
            className={`${s.seat} ${i === pop ? s.seatPop : ""} ${next ? s.next : ""}`}
            cx={(C + Math.cos(a) * (R + 11)).toFixed(1)}
            cy={(C + Math.sin(a) * (R + 11)).toFixed(1)}
            r="6.5"
            fill={fill}
            stroke={taken ? "none" : "var(--c-control-border)"}
            strokeWidth="1.25"
          />
        )
      })}
    </svg>
  )
}
