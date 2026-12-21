import { useWallet } from "@solana/wallet-adapter-react"
import { useWalletModal } from "@solana/wallet-adapter-react-ui"
import { useQueryClient } from "@tanstack/react-query"
import { useEffect, useRef, useState, type KeyboardEvent } from "react"
import { Link, useSearchParams } from "react-router"
import { Icon } from "../../components/Icon"
import { useToast } from "../../components/toast-context"
import { LEAGUES } from "../../constants"
import { formatUsdc } from "../../format"
import { useNotifications } from "../../notifications"
import { classifyTxError } from "../../solana/errors"
import { explorerTx } from "../../solana/explorer"
import { usePayout } from "../../solana/payout"
import { walletIntent } from "../../solana/wallet-intent"
import { useNow } from "../../useNow"
import { EntryRow } from "./EntryRow"
import { Stats } from "./Stats"
import { deriveItems, sortItems, useEntriesData, type EntryItem } from "./useEntries"
import s from "./Entries.module.css"

type Tab = "active" | "past"

export function Entries() {
  const { publicKey } = useWallet()
  const { setVisible } = useWalletModal()
  const [params, setParams] = useSearchParams()
  const tab: Tab = params.get("tab") === "past" ? "past" : "active"
  const now = useNow()
  const toast = useToast()
  const queryClient = useQueryClient()
  const { data, error, isPending, refetch } = useEntriesData()
  const { events } = useNotifications()
  const payout = usePayout()

  const items = data && publicKey ? deriveItems(data, now, publicKey) : []
  const active = items.filter((i) => i.active)
  const past = items.filter((i) => !i.active)
  const shown = sortItems(tab === "active" ? active : past, tab)

  const { moves, flashes, announcement } = useRowChanges(items)

  useEffect(() => {
    if (error) console.error(error)
  }, [error])

  const setTab = (next: Tab) => setParams(next === "past" ? { tab: "past" } : {}, { replace: true })
  const tabRefs = useRef<Record<Tab, HTMLButtonElement | null>>({ active: null, past: null })
  const onTabKey = (e: KeyboardEvent) => {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return
    e.preventDefault()
    const next = tab === "active" ? "past" : "active"
    setTab(next)
    tabRefs.current[next]?.focus()
  }

  const payoutSig = (item: EntryItem) =>
    events?.find((e) => (e.type === "paid" || e.type === "refunded") && e.table_addr === item.tableAddress.toBase58())?.sig ??
    null
  const lastPayoutAt = events?.find((e) => e.type === "paid" || e.type === "refunded")?.created_at ?? null

  const onPayout = async (item: EntryItem) => {
    if (!data || item.amount === null) return
    const kind = item.status === "won" ? "claim" : "refund"
    try {
      const result = await payout.run({
        key: item.key,
        kind,
        series: item.series,
        roundId: item.round.id,
        league: item.league,
        table: item.tableAddress,
        usdcMint: data.usdcMint,
        tokenProgram: data.tokenProgram,
      })
      if (result.status === "already") toast.show("Already paid. It’s in your wallet.", "check")
      else
        toast.show(`${kind === "claim" ? "Winnings" : "Refund"} of ${formatUsdc(item.amount)} tUSDC sent to your wallet.`, "check", {
          href: explorerTx(result.signature),
          label: "View on Explorer",
        })
    } catch (err) {
      const failure = classifyTxError(err, 0)
      if (failure.kind === "cancelled") toast.show("Cancelled in your wallet. Nothing was sent.", "info")
      else if (failure.kind === "no-sol") toast.error("Not enough devnet SOL for the network fee.", err)
      else toast.error("It didn’t go through. It will still be sent automatically.", err)
    } finally {
      await queryClient.invalidateQueries({ queryKey: ["entries"] })
    }
  }

  return (
    <>
      <section className={s.hero}>
        <div>
          <h1 className={s.title}>
            <span className="sr-only">My entries: </span>Your <span className={s.lean}>seats.</span>
          </h1>
          <p className={s.sub}>Winnings and refunds are sent automatically.</p>
        </div>
        <div className={s.tabs} role="tablist" aria-label="Entries" onKeyDown={onTabKey}>
          {(["active", "past"] as const).map((t) => {
            const count = t === "active" ? active.length : past.length
            return (
              <button
                key={t}
                ref={(el) => {
                  tabRefs.current[t] = el
                }}
                role="tab"
                id={`tab-${t}`}
                aria-controls="entries-panel"
                aria-selected={tab === t}
                tabIndex={tab === t ? 0 : -1}
                onClick={() => setTab(t)}
              >
                {t === "active" ? "Active" : "Past"}
                {data && count > 0 && <span className="num">{count}</span>}
              </button>
            )
          })}
        </div>
      </section>

      {publicKey && data && (
        <Stats items={items} stats={data.stats} lastPayoutAt={lastPayoutAt} now={now} />
      )}

      <section id="entries-panel" role="tabpanel" aria-labelledby={`tab-${tab}`}>
        {!publicKey ? (
          <div className="card empty">
            <div className="empty-icon">
              <Icon name="wallet" large />
            </div>
            <h2>Connect a wallet to see your seats</h2>
            <p>Entries, winnings and refunds are tied to your wallet.</p>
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
        ) : isPending ? (
          <ListSkeleton />
        ) : !data ? (
          <div className="banner banner-error" role="alert">
            <Icon name="alert" />
            <div>
              <b>Couldn’t load your entries.</b> Your entries and winnings are safe on-chain. Check your connection, then
              try again.
            </div>
            <button className="btn btn-secondary" onClick={() => refetch()}>
              <Icon name="refresh" />
              Try again
            </button>
          </div>
        ) : shown.length === 0 ? (
          <div className="card empty">
            <div className="empty-icon">
              <Icon name={tab === "active" ? "ticket" : "clock"} large />
            </div>
            <h2>{tab === "active" ? "No seats yet" : "Nothing here yet"}</h2>
            <p>
              {tab === "active"
                ? "Pick 3 tokens and pull up a seat. Your entries show here until they pay out."
                : "Finished rounds land here once they pay out."}
            </p>
            {tab === "active" && (
              <Link className="btn btn-primary btn-lg" to="/">
                Go to the lobby
              </Link>
            )}
          </div>
        ) : (
          <div className={`card ${s.list}`} role="table" aria-label={tab === "active" ? "Active entries" : "Past entries"}>
            <div className={s.thead} role="row">
              <span role="columnheader">Entry</span>
              <span role="columnheader">Picks</span>
              <span role="columnheader">Score</span>
              <span role="columnheader">Rank</span>
              <span role="columnheader">Status</span>
              <span role="columnheader" className={s.right}>
                Action
              </span>
            </div>
            {shown.map((item) => (
              <EntryRow
                key={item.key}
                item={item}
                now={now}
                move={moves.get(item.key) ?? 0}
                flash={flashes.has(item.key)}
                payoutSig={payoutSig(item)}
                busy={payout.busy === item.key}
                onPayout={onPayout}
              />
            ))}
          </div>
        )}
      </section>

      <div className="sr-only" aria-live="polite">
        {announcement}
      </div>
    </>
  )
}

function useRowChanges(items: EntryItem[]) {
  const signature = items.map((i) => `${i.key}:${i.me.rank}:${i.paid}`).join("|")
  const [prev, setPrev] = useState<{ signature: string; ranks: Map<string, number | null>; paid: Set<string> } | null>(null)
  const [moves, setMoves] = useState(new Map<string, number>())
  const [flashes, setFlashes] = useState(new Set<string>())
  const [announcement, setAnnouncement] = useState("")

  if (items.length && prev?.signature !== signature) {
    const ranks = new Map(items.map((i) => [i.key, i.me.rank]))
    const paid = new Set(items.filter((i) => i.paid).map((i) => i.key))
    if (prev) {
      const nextMoves = new Map<string, number>()
      const said: string[] = []
      for (const i of items) {
        const before = prev.ranks.get(i.key)
        if (i.status === "live" && before && i.me.rank && before !== i.me.rank) {
          nextMoves.set(i.key, before - i.me.rank)
          said.push(
            `${LEAGUES[i.league].name} table: you moved ${before > i.me.rank ? "up" : "down"} to rank ${i.me.rank} of ${i.players}.`,
          )
        }
      }
      setMoves(nextMoves)
      setFlashes(new Set([...paid].filter((k) => !prev.paid.has(k))))
      if (said.length) setAnnouncement(said.join(" "))
    }
    setPrev({ signature, ranks, paid })
  }

  return { moves, flashes, announcement }
}

function ListSkeleton() {
  return (
    <div className={`card ${s.list}`} aria-busy="true" aria-label="Loading your entries">
      {Array.from({ length: 4 }, (_, i) => (
        <div key={i} className={s.row}>
          <div className="sk" style={{ height: 36 }} />
          <div className="sk" style={{ height: 28 }} />
          <div className="sk" style={{ height: 28 }} />
          <div className="sk" style={{ height: 28 }} />
          <div className="sk" style={{ height: 20 }} />
          <div className="sk" style={{ height: 32 }} />
        </div>
      ))}
    </div>
  )
}
