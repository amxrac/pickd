import { useAnchorWallet } from "@solana/wallet-adapter-react"
import { useEffect, useRef, useState, type CSSProperties } from "react"
import { Link, useSearchParams } from "react-router"
import { appInfo } from "../../apps"
import { ConnectDialog } from "../../components/ConnectDialog"
import { Icon } from "../../components/Icon"
import { useToast } from "../../components/toast-context"
import { BUDGET, FAUCETS, LEAGUES, NAME_MAX_BYTES, PICKS_PER_ENTRY, SERIES } from "../../constants"
import { formatClock, formatFee, formatUsdc, spokenDuration } from "../../format"
import { classifyTxError } from "../../solana/errors"
import { explorerTx } from "../../solana/explorer"
import { useNow } from "../../useNow"
import { NotFound } from "../NotFound"
import { AppGrid, type AppView } from "./AppGrid"
import { Dock, EntryPanel, type Cta } from "./EntryPanel"
import {
  parseJoinParams,
  RoundNotFoundError,
  useJoinActions,
  useJoinData,
  type JoinData,
  type JoinParams,
  type TxState,
} from "./useJoin"
import s from "./Join.module.css"

export function Join() {
  const [params] = useSearchParams()
  const parsed = parseJoinParams(params)
  if (!parsed) return <NotFound />
  return <JoinRound key={`${parsed.series}:${parsed.roundId}`} params={parsed} />
}

function JoinRound({ params }: { params: JoinParams }) {
  const [, setParams] = useSearchParams()
  const wallet = useAnchorWallet()
  const now = useNow()
  const toast = useToast()
  const { tx, join, save, hasSession } = useJoinActions(params)
  const { data, error, isPending, refetch } = useJoinData(params, tx.kind !== "idle")
  const [connectOpen, setConnectOpen] = useState(false)
  const [name, setName] = useState("")
  const [draft, setDraft] = useState<{ key: string; picks: number[] } | null>(null)

  const series = SERIES[params.series]
  const league = LEAGUES[params.league]
  const mine = data?.mine[params.league] ?? null
  const draftKey = mine ? `entry:${mine.entry.address.toBase58()}` : "new"
  const picks = draft?.key === draftKey ? draft.picks : (mine?.entry.picks ?? [])
  const setPicks = (next: number[]) => setDraft({ key: draftKey, picks: next })

  const open = data ? data.isCurrent && data.round.status === "open" && now < data.round.lockTs : false
  const soon = open && data !== undefined && data.round.lockTs - now <= series.soonSecs
  const readOnly = !open || tx.kind !== "idle"

  useLockToasts(open, soon, data !== undefined)

  useEffect(() => {
    if (error) console.error(error)
  }, [error])

  if (isPending) return <JoinSkeleton />
  if (!data) {
    return (
      <div className="banner banner-error" role="alert">
        <Icon name="alert" />
        <div>
          {error instanceof RoundNotFoundError ? (
            <>
              <b>Round #{params.roundId.toString()} doesn’t exist.</b> Pick a round from the lobby.
            </>
          ) : (
            <>
              <b>Couldn’t load the round.</b> Check your connection, then try again. Nothing was charged.
            </>
          )}
        </div>
        <button className="btn btn-secondary" onClick={() => refetch()}>
          <Icon name="refresh" />
          Try again
        </button>
      </div>
    )
  }

  const apps: AppView[] = data.round.apps.map((a, index) => ({
    index,
    info: appInfo(a.mint, index),
    cost: a.cost,
    lastShare: data.lastPicked ? (data.lastPicked.get(a.mint.toBase58()) ?? 0) : null,
  }))
  const picked = picks.flatMap((i) => (apps[i] ? [apps[i]] : []))
  const used = picked.reduce((sum, a) => sum + a.cost, 0)
  const flat = apps.length > 0 && apps.every((a) => a.cost === apps[0].cost)

  const whyNot = (index: number): string | null => {
    const left = BUDGET - used
    const need = PICKS_PER_ENTRY - picks.length
    if (need <= 0) return "You have 3 picks. Remove one to swap."
    const cost = apps[index].cost
    const others = apps.filter((a) => a.index !== index && !picks.includes(a.index)).map((a) => a.cost)
    const cheapest = others.length ? Math.min(...others) : 0
    if (cost + cheapest * (need - 1) <= left) return null
    if (need === 1) return `Needs ${cost} · ${left} left`
    return `Leaves ${Math.max(0, left - cost)} for ${need - 1} more pick${need > 2 ? "s" : ""} (min ${cheapest} each)`
  }

  const onToggle = (app: AppView) => {
    if (readOnly) return toast.show(open ? "Wait for the transaction to finish." : "Picks are locked.", "lock")
    if (picks.includes(app.index)) return setPicks(picks.filter((i) => i !== app.index))
    const reason = whyNot(app.index)
    if (reason) return toast.show(reason, "info")
    setPicks([...picks, app.index])
  }

  const onName = (value: string) => {
    const chars = Array.from(value)
    while (new TextEncoder().encode(chars.join("")).length > NAME_MAX_BYTES) chars.pop()
    setName(chars.join(""))
  }

  const unchanged = mine !== null && [...picks].sort().join() === [...mine.entry.picks].sort().join()
  const lowBalance = !mine && data.balance !== null && data.balance < league.fee

  let cta: Cta
  if (!open) cta = { kind: "locked" }
  else if (tx.kind !== "idle") cta = { kind: "busy", label: busyLabel(tx) }
  else if (!wallet) cta = { kind: "connect" }
  else {
    const missing = PICKS_PER_ENTRY - picks.length
    let reason: string | null = null
    if (missing > 0) reason = `Pick ${missing} more app${missing > 1 ? "s" : ""}.`
    else if (unchanged) reason = "No changes to save."
    else if (lowBalance && data.balance !== null)
      reason = `Your balance is ${formatUsdc(data.balance)} tUSDC. ${league.name} needs ${formatFee(league.fee)}.`
    cta = { kind: "submit", label: mine ? "Save picks" : `Join ${league.name} · ${formatFee(league.fee)} tUSDC`, reason }
  }

  let hint: string | null = null
  if (open && mine) hint = hasSession(data.round.address) ? "Quick edits on until lock" : "Each save asks your wallet to approve"
  else if (open) hint = "Editable until lock"

  const onSubmit = async () => {
    try {
      if (mine) {
        const { signature, usedSession } = await save(data, picks)
        toast.show(usedSession ? "Picks saved." : "Picks saved. Free to change until lock.", "check", {
          href: explorerTx(signature),
          label: "View on Explorer",
        })
      } else {
        const { signature, tableIndex } = await join(data, picks, name)
        toast.show(`You’re in. ${league.name} · table ${tableIndex + 1}.`, "check", {
          href: explorerTx(signature),
          label: "View on Explorer",
        })
      }
    } catch (err) {
      reportTxError(err, Boolean(mine), toast)
    }
  }

  const onLeague = (index: number) =>
    setParams(
      { series: series.key, round: params.roundId.toString(), league: LEAGUES[index].key },
      { replace: true },
    )

  const table = mine?.table ?? data.tables[params.league]
  const tableIndex = mine?.table.index ?? data.round.openTable[params.league]

  return (
    <>
      <div>
        <Link className={s.back} to={`/?series=${series.key}`}>
          <Icon name="left" />
          Lobby
        </Link>
        <section className={s.hero}>
          <div>
            <p className={s.eyebrow}>
              {series.name} round #{params.roundId.toString()}
            </p>
            <h1 className={s.title}>
              <span className="sr-only">Join a table: </span>Pick your <span className={s.lean}>three.</span>
            </h1>
            <p className={s.sub}>
              {flat
                ? "Every app costs the same this round. Costs follow popularity once people start picking."
                : `Spend up to ${BUDGET} credits on 3 apps. Apps cost 25, 15, 10 or 5 credits, by how often they were picked last round. Your score is their combined % move.`}
            </p>
          </div>
          <LockTile open={open} soon={soon} remaining={data.round.lockTs - now} />
        </section>
      </div>

      <fieldset className={s.leagues} disabled={tx.kind !== "idle"}>
        <legend className="sr-only">League</legend>
        {LEAGUES.map((l, i) => (
          <label key={l.key} className={s.leagueOpt} style={{ "--tier": `var(${l.tierVar})` } as CSSProperties}>
            <input
              type="radio"
              name="league"
              className="sr-only"
              checked={i === params.league}
              onChange={() => onLeague(i)}
            />
            <span className={s.ring} aria-hidden="true" />
            {l.name}
            <span className="num">{formatFee(l.fee)}&nbsp;tUSDC</span>
            {data.mine[i] && <span className="sr-only">, you’re in</span>}
          </label>
        ))}
      </fieldset>

      <Banners data={data} params={params} tx={tx} open={open} session={hasSession(data.round.address)} />

      <div className={s.builder}>
        {apps.length ? (
          <AppGrid apps={apps} picks={picks} flat={flat} readOnly={readOnly} whyNot={whyNot} onToggle={onToggle} />
        ) : (
          <div className="card empty">
            <div className="empty-icon">
              <Icon name="ticket" large />
            </div>
            <h2>No apps listed for round #{params.roundId.toString()}</h2>
            <p>The app list is set when the round opens.</p>
            <Link className="btn btn-secondary btn-lg" to="/">
              Back to the lobby
            </Link>
          </div>
        )}
        <EntryPanel
          league={params.league}
          table={table}
          tableIndex={tableIndex}
          mine={mine}
          picked={picked}
          readOnly={readOnly}
          name={mine ? mine.table.names[mine.seat] ?? "" : name}
          onName={onName}
          balance={data.balance}
          cta={cta}
          hint={hint}
          onRemove={(app) => setPicks(picks.filter((i) => i !== app.index))}
          onSubmit={onSubmit}
          onConnect={() => setConnectOpen(true)}
        />
      </div>
      <Dock picked={picked} cta={cta} onSubmit={onSubmit} onConnect={() => setConnectOpen(true)} />

      <ConnectDialog
        open={connectOpen}
        title="Connect a wallet to join"
        description="Your picks stay as they are. Joining pays the entry fee in tUSDC (test USDC)."
        cancelLabel="Keep picking"
        onClose={() => setConnectOpen(false)}
      />
    </>
  )
}

function busyLabel(tx: Exclude<TxState, { kind: "idle" }>): string {
  if (tx.kind === "signing") return tx.reseat ? "Approve the new seat…" : "Waiting for signature…"
  return "Confirming…"
}

function reportTxError(err: unknown, saving: boolean, toast: ReturnType<typeof useToast>) {
  const failure = classifyTxError(err, saving ? 0 : 1)
  if (failure.kind === "cancelled") {
    console.warn("cancelled in wallet:", err)
    return toast.show("Cancelled in your wallet. Nothing was sent.", "info")
  }
  if (failure.kind === "no-sol") {
    return toast.error("Not enough devnet SOL for fees and rent.", err, { href: FAUCETS.sol, label: "Get devnet SOL" })
  }
  const messages: Record<string, string> = {
    RoundNotOpen: "This round just locked. Joining reopens with the next round.",
    OverBudget: `Those picks cost more than ${BUDGET} credits. Swap one and try again.`,
    DuplicatePick: "Pick 3 different apps.",
    InvalidPick: "One of your picks isn’t in this round’s list. Reload and pick again.",
    NameTooLong: `That name is over ${NAME_MAX_BYTES} bytes. Shorten it.`,
    StaleTable: "Tables kept filling up while you signed. Try again.",
    TableFull: "Tables kept filling up while you signed. Try again.",
    Unauthorized: "Your quick-edit key isn’t valid any more. Save again to approve in your wallet.",
  }
  const fallback = saving
    ? "Your picks weren’t saved. If you used quick edits, save again to approve in your wallet."
    : "You weren’t seated. Nothing was charged."
  toast.error(failure.kind === "program" ? (messages[failure.name] ?? fallback) : fallback, err)
}

function Banners({
  data,
  params,
  tx,
  open,
  session,
}: {
  data: JoinData
  params: JoinParams
  tx: TxState
  open: boolean
  session: boolean
}) {
  const mine = data.mine[params.league]
  const league = LEAGUES[params.league]
  const banners = []

  if (tx.kind !== "idle" && tx.reseat) {
    banners.push(
      <div key="reseat" className="banner banner-live" role="status">
        <span className="spinner" aria-hidden="true" />
        <div>
          <b>
            Table <span className="num">{tx.reseat.from + 1}</span> filled while you signed.
          </b>{" "}
          Seating you at table <span className="num">{tx.reseat.to + 1}</span>. Your wallet will ask you to approve again;
          your picks stay the same.
        </div>
      </div>,
    )
  } else if (tx.kind !== "idle") {
    banners.push(
      <div key="tx" className="banner banner-accent" role="status">
        <span className="spinner" aria-hidden="true" />
        <div>
          {tx.kind === "signing" ? (
            "Approve the transaction in your wallet."
          ) : (
            <>
              Sent. Confirming on devnet
              {tx.signature && (
                <>
                  : <span className="num">{`${tx.signature.slice(0, 4)}…${tx.signature.slice(-4)}`}</span>
                </>
              )}
            </>
          )}
        </div>
      </div>,
    )
  }

  if (!open) {
    banners.push(
      <div key="locked" className="banner banner-neutral">
        <Icon name="lock" />
        <div>
          <b>Picks are locked for this round.</b> {mine ? "Your picks are final." : "Joining reopens with the next round."}
        </div>
        {mine && (
          <Link
            className="btn btn-secondary"
            to={`/table?series=${SERIES[params.series].key}&round=${params.roundId}&league=${league.key}&index=${mine.table.index}`}
          >
            <Icon name="eye" />
            Watch your table
          </Link>
        )}
      </div>,
    )
  } else if (mine && tx.kind === "idle") {
    banners.push(
      <div key="in" className="banner banner-accent">
        <Icon name="seat" />
        <div>
          <b>
            You’re in · {league.name} · table <span className="num">{mine.table.index + 1}</span>.
          </b>{" "}
          Change picks until lock.{" "}
          {session ? "Saves need no wallet popup." : "Each save asks your wallet to approve."}
        </div>
      </div>,
    )
  }

  return banners.length ? <div className={s.banners}>{banners}</div> : null
}

function LockTile({ open, soon, remaining }: { open: boolean; soon: boolean; remaining: number }) {
  if (!open) {
    return (
      <div className={s.lockTile}>
        <div className={s.lockLabel}>
          <Icon name="lock" />
          Picks
        </div>
        <div className={s.lockTime}>Locked</div>
      </div>
    )
  }
  return (
    <div className={`${s.lockTile} ${soon ? s.soon : ""}`}>
      <div className={s.lockLabel}>
        <Icon name={soon ? "clock" : "lock"} />
        Picks lock in
      </div>
      <div className={s.lockTime} role="timer" aria-label={`Picks lock in ${spokenDuration(remaining)}`}>
        {formatClock(remaining)}
      </div>
    </div>
  )
}

function useLockToasts(open: boolean, soon: boolean, loaded: boolean) {
  const toast = useToast()
  const prev = useRef<{ open: boolean; soon: boolean } | null>(null)

  useEffect(() => {
    if (!loaded) return
    const before = prev.current
    prev.current = { open, soon }
    if (!before) return
    if (before.open && !open) toast.show("Picks locked. The round goes live shortly.", "lock")
    else if (!before.soon && soon) toast.show("Picks lock soon. Finish your picks now.", "clock")
  }, [open, soon, loaded, toast])
}

function JoinSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading the round" className={s.skeleton}>
      <div className="sk" style={{ width: "50%", height: 64 }} />
      <div className="sk" style={{ width: 360, height: 40 }} />
      <div className={s.builder}>
        <div className={s.skApps}>
          {Array.from({ length: 9 }, (_, i) => (
            <div key={i} className="sk" style={{ height: 96 }} />
          ))}
        </div>
        <div className="sk" style={{ height: 420 }} />
      </div>
    </div>
  )
}
