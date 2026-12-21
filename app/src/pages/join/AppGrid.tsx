import { useState } from "react"
import { Icon } from "../../components/Icon"
import type { AppInfo } from "../../apps"
import s from "./AppGrid.module.css"

export type AppView = {
  index: number
  info: AppInfo
  cost: number
  lastShare: number | null
}

type Props = {
  apps: AppView[]
  picks: number[]
  flat: boolean
  readOnly: boolean
  whyNot: (index: number) => string | null
  onToggle: (app: AppView) => void
}

type Sort = "popular" | "cost"

function popularityText(share: number | null): string {
  if (share === null) return "No picks last round"
  if (share === 0) return "Not picked last round"
  return `${Math.round(share * 100)}% picked last round`
}

export function AppGrid({ apps, picks, flat, readOnly, whyNot, onToggle }: Props) {
  const [sort, setSort] = useState<Sort>("popular")
  const maxShare = Math.max(...apps.map((a) => a.lastShare ?? 0))

  const sorted = [...apps].sort((a, b) =>
    sort === "cost" ? b.cost - a.cost : (b.lastShare ?? 0) - (a.lastShare ?? 0) || b.cost - a.cost,
  )

  return (
    <section aria-labelledby="apps-heading">
      <div className={s.head}>
        <h2 id="apps-heading">
          Tokens this round <span className="num t-sub">{apps.length}</span>
        </h2>
        <div className={s.seg} role="group" aria-label="Sort apps">
          <button aria-pressed={sort === "popular"} onClick={() => setSort("popular")}>
            Popular
          </button>
          <button aria-pressed={sort === "cost"} onClick={() => setSort("cost")}>
            Cost
          </button>
        </div>
      </div>

      {flat && (
        <p className={s.flatNote}>
          <span className="badge b-neutral num">{apps[0]?.cost} cr</span>
          Every token costs the same this round.
        </p>
      )}

      <div className={s.apps}>
        {sorted.map((app) => {
          const selected = picks.includes(app.index)
          const reason = selected ? null : whyNot(app.index)
          const off = !selected && (readOnly || reason !== null)
          const pickedText = popularityText(app.lastShare)
          const label = [
            `${app.info.ticker}, ${app.info.name}, ${app.cost} credits`,
            pickedText,
            selected && "selected",
            !readOnly && reason,
          ]
            .filter(Boolean)
            .join(". ")

          return (
            <button
              key={app.index}
              className={s.card}
              aria-pressed={selected}
              aria-disabled={off || undefined}
              aria-label={label}
              onClick={() => onToggle(app)}
            >
              {selected && (
                <span className={s.check} aria-hidden="true">
                  <Icon name="check" />
                </span>
              )}
              <span className={`${s.top} ${s.dim}`}>
                <span className={s.mark} style={{ background: app.info.color }} aria-hidden="true">
                  {app.info.ticker.slice(0, 4)}
                </span>
                <span className={s.name}>{app.info.ticker}</span>
                {!flat && (
                  <span className={s.cost}>
                    <span className="num">{app.cost}</span>
                    <span className="unit">cr</span>
                  </span>
                )}
              </span>
              {reason && !readOnly && picks.length < 3 ? (
                <span className={s.why}>
                  <Icon name="info" />
                  {reason}
                </span>
              ) : (
                <span className={`${s.pop} ${s.dim}`}>
                  <span className={s.track}>
                    <span style={{ transform: `scaleX(${maxShare ? (app.lastShare ?? 0) / maxShare : 0})` }} />
                  </span>
                  <span>
                    {app.lastShare ? (
                      <>
                        <span className="num">{Math.round(app.lastShare * 100)}%</span> picked last round
                      </>
                    ) : (
                      pickedText
                    )}
                  </span>
                </span>
              )}
            </button>
          )
        })}
      </div>
    </section>
  )
}
