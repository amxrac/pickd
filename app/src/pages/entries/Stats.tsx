import { Icon } from "../../components/Icon"
import { Usdc } from "../../components/Usdc"
import type { PlayerStats } from "../../solana/accounts"
import type { EntryItem } from "./useEntries"
import s from "./Entries.module.css"

type Props = {
  items: EntryItem[]
  stats: PlayerStats[]
  lastPayoutAt: number | null
  now: number
}

export function Stats({ items, stats, lastPayoutAt, now }: Props) {
  const won = stats.reduce((sum, st) => sum + st.totalWon, 0n)
  const wins = stats.reduce((sum, st) => sum + st.wins, 0)
  const played = stats.reduce((sum, st) => sum + st.played, 0)
  const live = items.filter((i) => i.status === "live").length
  const owed = items.filter((i) => (i.status === "won" || i.status === "refund") && !i.paid && i.amount !== null)
  const owedSum = owed.reduce((sum, i) => sum + (i.amount ?? 0n), 0n)

  return (
    <section aria-label="Your totals" className={`card ${s.stats}`}>
      <div>
        <span className={s.statKey}>
          <Icon name="trophy" />
          Won
        </span>
        <span className={s.statValue}>
          <Usdc amount={won} />
        </span>
        <span className={s.statFoot}>
          {wins} win{wins === 1 ? "" : "s"} from {played} table{played === 1 ? "" : "s"}
        </span>
      </div>
      <div>
        <span className={s.statKey}>
          <span className="dot dot-live" aria-hidden="true" />
          Live now
        </span>
        <span className={`${s.statValue} num`}>{live}</span>
        <span className={s.statFoot}>table{live === 1 ? "" : "s"} scoring</span>
      </div>
      <div>
        <span className={s.statKey}>
          <Icon name="refresh" />
          On the way
        </span>
        <span className={`${s.statValue} ${owed.length ? "" : "t-sub"}`}>
          <Usdc amount={owedSum} />
        </span>
        <span className={s.statFoot}>
          {owed.length
            ? `${owed.length} payout${owed.length > 1 ? "s" : ""} being sent`
            : `Nothing pending${lastPayoutAt ? ` · last payout ${ago(now - lastPayoutAt)}` : ""}`}
        </span>
      </div>
    </section>
  )
}

function ago(secs: number): string {
  if (secs < 60) return "just now"
  if (secs < 3_600) return `${Math.floor(secs / 60)} min ago`
  if (secs < 86_400) return `${Math.floor(secs / 3_600)}h ago`
  return `${Math.floor(secs / 86_400)}d ago`
}
