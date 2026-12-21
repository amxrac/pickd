import { useWallet } from "@solana/wallet-adapter-react"
import { useWalletModal } from "@solana/wallet-adapter-react-ui"
import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from "react"
import { Link, useSearchParams } from "react-router"
import { Icon } from "../../components/Icon"
import { Usdc } from "../../components/Usdc"
import { LEAGUES, MIN_RANKED_TABLES } from "../../constants"
import { formatFee } from "../../format"
import { walletIntent } from "../../solana/wallet-intent"
import {
  defaultLeague,
  formatTenths,
  gapTenths,
  ratingTenths,
  useLeagueBoard,
  useMyLeagueStats,
  type LeaderRow,
} from "./useLeaderboard"
import s from "./Leaderboard.module.css"

const short = (a: string) => `${a.slice(0, 4)}…${a.slice(-4)}`
const hue = (a: string) => [...a].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 7)
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`

export function Leaderboard() {
  const { publicKey, connecting } = useWallet()
  const { setVisible } = useWalletModal()
  const [params, setParams] = useSearchParams()
  const mine = useMyLeagueStats(publicKey)

  const fromUrl = LEAGUES.findIndex((l) => l.key === params.get("league"))
  const choosing = fromUrl < 0 && (connecting || (publicKey !== null && mine.isPending))
  const league = fromUrl >= 0 ? fromUrl : defaultLeague(mine.data)
  const info = LEAGUES[league]

  useEffect(() => {
    if (fromUrl < 0 && !choosing) setParams({ league: LEAGUES[league].key }, { replace: true })
  }, [fromUrl, choosing, league, setParams])

  const board = useLeagueBoard(choosing ? null : league)
  const [showNew, setShowNew] = useState(false)

  useEffect(() => {
    if (board.error) console.error(board.error)
  }, [board.error])

  const tabRefs = useRef<(HTMLButtonElement | null)[]>([])
  const selectLeague = (i: number) => setParams({ league: LEAGUES[i].key }, { replace: true })
  const onTabKey = (e: KeyboardEvent) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key]
    if (!step) return
    e.preventDefault()
    const next = (league + step + LEAGUES.length) % LEAGUES.length
    selectLeague(next)
    tabRefs.current[next]?.focus()
  }

  const rows = board.data ?? []
  const ranked = rows.filter((r) => !r.isNew)
  const newCount = rows.length - ranked.length
  const shown = showNew ? rows : ranked
  const maxTenths = Math.max(1, ...rows.map((r) => ratingTenths(r.stats)))
  const you = publicKey?.toBase58() ?? null
  const me = rows.find((r) => r.key === you) ?? null

  return (
    <>
      <section className={s.hero}>
        <div>
          <p className={s.eyebrow} aria-hidden="true">
            Leaderboard · all-time
          </p>
          <h1 className={s.title}>
            <span className="sr-only">Leaderboard: </span>Top of the <span className={s.lean}>room.</span>
          </h1>
          <p className={s.sub}>
            Ranked by rating: your win rate, adjusted so a few lucky tables don’t top the list. Rating ={" "}
            <span className={s.formula}>(wins + 1) ÷ (tables + 5)</span>
          </p>
        </div>
        <div className={s.tabs} role="tablist" aria-label="League" onKeyDown={onTabKey}>
          {LEAGUES.map((l, i) => (
            <button
              key={l.key}
              ref={(el) => {
                tabRefs.current[i] = el
              }}
              role="tab"
              id={`league-tab-${l.key}`}
              aria-selected={!choosing && i === league}
              aria-controls="board"
              tabIndex={i === league ? 0 : -1}
              onClick={() => selectLeague(i)}
              style={{ "--tier": `var(${l.tierVar})` } as CSSProperties}
            >
              <span className={s.ring} aria-hidden="true" />
              {l.name}
              <span className={s.fee}>{formatFee(l.fee)} tUSDC</span>
            </button>
          ))}
        </div>
      </section>

      {!publicKey ? (
        <div className={`banner banner-neutral ${s.connect}`}>
          <Icon name="wallet" />
          <div>Connect your wallet to see where you rank.</div>
          <button
            className="btn btn-primary"
            onClick={() => {
              walletIntent.userInitiated = true
              setVisible(true)
            }}
          >
            Connect wallet
          </button>
        </div>
      ) : (
        board.data && <Standing league={league} me={me} ranked={ranked} />
      )}

      <section id="board" role="tabpanel" aria-labelledby={`league-tab-${info.key}`} className={s.boardSection}>
        {board.isPending ? (
          <div className={`card ${s.board}`} aria-busy="true" aria-label="Loading leaderboard">
            {Array.from({ length: 8 }, (_, i) => (
              <div key={i} className={s.row}>
                <span className="sk" />
                <span className="sk" />
                <span className="sk" />
                <span className={`sk ${s.rec}`} />
                <span className="sk" />
              </div>
            ))}
          </div>
        ) : !board.data ? (
          <div className="banner banner-error" role="alert">
            <Icon name="alert" />
            <div>
              <b>The leaderboard didn’t load.</b> Check your connection, then try again.
            </div>
            <button className="btn btn-secondary" onClick={() => board.refetch()}>
              <Icon name="refresh" />
              Try again
            </button>
          </div>
        ) : rows.length === 0 ? (
          <div className="card empty">
            <div className="empty-icon">
              <Icon name="trophy" large />
            </div>
            <h2>No one has played {info.name} yet.</h2>
            <p>Players get a rank after {MIN_RANKED_TABLES} tables.</p>
            <Link className="btn btn-primary btn-lg" to="/">
              Go to the lobby
            </Link>
          </div>
        ) : (
          <>
            <div className={s.toolbar}>
              <h2 className={s.scope}>
                <b>{info.name}</b> · all-time · <span className="num">{ranked.length}</span> ranked
              </h2>
              <label className={s.switch}>
                <input
                  type="checkbox"
                  role="switch"
                  checked={showNew}
                  onChange={(e) => setShowNew(e.target.checked)}
                  className="sr-only"
                />
                <span className={s.track} aria-hidden="true" />
                Show new players{" "}
                <span className={s.hint}>
                  (under {MIN_RANKED_TABLES} tables · <span className="num">{newCount}</span>)
                </span>
              </label>
            </div>
            {shown.length === 0 ? (
              <div className="card empty">
                <div className="empty-icon">
                  <Icon name="trophy" large />
                </div>
                <h2>No one ranked in {info.name} yet.</h2>
                <p>
                  Players get a rank after {MIN_RANKED_TABLES} tables. Turn on “Show new players” to see everyone.
                </p>
              </div>
            ) : (
              <div className={`card ${s.board}`} role="table" aria-label={`${info.name} leaderboard`}>
                <div className={s.head} role="row">
                  <span role="columnheader">Rank</span>
                  <span role="columnheader">Player</span>
                  <span role="columnheader">Rating</span>
                  <span role="columnheader" className={s.recCol}>
                    Record
                  </span>
                  <span role="columnheader" className={s.right}>
                    Total won
                  </span>
                </div>
                {shown.map((r) => (
                  <Row key={r.key} row={r} you={r.key === you} maxTenths={maxTenths} />
                ))}
              </div>
            )}
          </>
        )}
      </section>
    </>
  )
}

function Row({ row, you, maxTenths }: { row: LeaderRow; you: boolean; maxTenths: number }) {
  const tenths = ratingTenths(row.stats)
  return (
    <div className={`${s.row} ${you ? s.you : ""} ${row.isNew ? s.isNew : ""}`} role="row">
      <span className={`${s.rank} ${row.rank === 1 ? s.top : ""}`} role="cell">
        {row.rank ?? <span aria-label="Not ranked">–</span>}
      </span>
      <span className={s.who} role="cell">
        <span className={s.avatar} style={{ background: `oklch(0.52 0.11 ${hue(row.key)})` }} aria-hidden="true">
          {row.key.slice(0, 2)}
        </span>
        <b className="num">{short(row.key)}</b>
        {you && <span className="badge b-accent">You</span>}
        {!you && row.isNew && <span className="badge b-neutral">New</span>}
      </span>
      <span className={s.rate} role="cell">
        <span className={s.rateValue}>{formatTenths(tenths)}%</span>
        <span className={s.bar} aria-hidden="true">
          <i style={{ width: `${(tenths / maxTenths) * 100}%` }} />
        </span>
      </span>
      <span className={s.rec} role="cell">
        <span className="num">{row.stats.wins}</span> {row.stats.wins === 1 ? "win" : "wins"} /{" "}
        <span className="num">{row.stats.played}</span> {row.stats.played === 1 ? "table" : "tables"}
      </span>
      <span className={`${s.won} ${s.right}`} role="cell">
        <Usdc amount={row.stats.totalWon} />
      </span>
    </div>
  )
}

function Standing({ league, me, ranked }: { league: number; me: LeaderRow | null; ranked: LeaderRow[] }) {
  const info = LEAGUES[league]
  const style = { "--tier": `var(${info.tierVar})` } as CSSProperties

  if (!me) {
    return (
      <div className={`card ${s.me}`} style={style}>
        <div className={s.big} aria-hidden="true">
          –
        </div>
        <div>
          <p className={s.k}>Your rank in {info.name}</p>
          <h2>You haven’t played {info.name} yet.</h2>
          <p className={s.gap}>{MIN_RANKED_TABLES} tables gets you a rank.</p>
        </div>
      </div>
    )
  }

  const { stats } = me
  const statsBlock = (
    <div className={s.stats}>
      <div>
        <b>{formatTenths(ratingTenths(stats))}%</b>
        <span>Rating</span>
      </div>
      <div>
        <b>
          {stats.wins}/{stats.played}
        </b>
        <span>Wins / tables</span>
      </div>
      <div>
        <b>
          <Usdc amount={stats.totalWon} />
        </b>
        <span>Total won</span>
      </div>
    </div>
  )

  if (me.rank === null) {
    const left = MIN_RANKED_TABLES - stats.played
    return (
      <div className={`card ${s.me}`} style={style}>
        <div className={s.big} aria-hidden="true">
          –
        </div>
        <div>
          <p className={s.k}>Your rank in {info.name}</p>
          <h2>Not ranked yet</h2>
          <p className={s.gap}>
            {plural(stats.played, "table")} of {MIN_RANKED_TABLES} played. {plural(left, "more table")} to get a rank.
          </p>
          <div className={s.steps} role="img" aria-label={`${stats.played} of ${MIN_RANKED_TABLES} tables played`}>
            {Array.from({ length: MIN_RANKED_TABLES }, (_, i) => (
              <i key={i} className={i < stats.played ? s.on : undefined} />
            ))}
          </div>
        </div>
        {statsBlock}
      </div>
    )
  }

  const rank = me.rank
  const above = ranked.filter((r) => r.rank !== null && r.rank < rank).at(-1)
  let gap: string
  if (!above) gap = `You lead ${info.name}.`
  else {
    const points = gapTenths(above.stats, stats)
    gap =
      points === 0
        ? `Level on rating with #${above.rank} ${short(above.key)}, who has won more.`
        : `${formatTenths(points)} points behind #${above.rank} ${short(above.key)}.`
  }

  return (
    <div className={`card ${s.me}`} style={style}>
      <div className={s.big}>
        #{rank}
        <small>/{ranked.length}</small>
      </div>
      <div>
        <p className={s.k}>Your rank in {info.name}</p>
        <h2>{rank <= 3 ? "On the podium." : "In the running."}</h2>
        <p className={s.gap}>{gap}</p>
      </div>
      {statsBlock}
    </div>
  )
}
