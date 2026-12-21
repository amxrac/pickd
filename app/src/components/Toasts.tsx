import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Icon, type IconName } from './Icon'
import { ToastContext, type ToastAlert, type ToastApi, type ToastLink } from './toast-context'
import s from './Toasts.module.css'

type Toast = { id: number } & (
  | { kind: 'plain'; message: string; icon: IconName; link?: ToastLink }
  | { kind: 'alert'; alert: ToastAlert }
)

const LIFETIME_MS = { plain: 5000, alert: 6000 }
const AFTER_HOVER_MS = 2500

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([])
  const nextId = useRef(0)

  const api = useMemo<ToastApi>(() => {
    const show = (message: string, icon: IconName = 'info', link?: ToastLink) =>
      setToasts((list) => [...list, { id: nextId.current++, kind: 'plain', message, icon, link }])
    return {
      show,
      error: (message, raw, link) => {
        console.error(raw)
        show(message, 'alert', link)
      },
      alert: (alert) => setToasts((list) => [...list, { id: nextId.current++, kind: 'alert', alert }]),
    }
  }, [])

  const dismiss = useCallback((id: number) => setToasts((list) => list.filter((t) => t.id !== id)), [])

  return (
    <ToastContext value={api}>
      {children}
      <div className={s.wrap} role="status" aria-live="polite">
        {toasts.map((t) => (
          <ToastItem key={t.id} toast={t} onDone={dismiss} />
        ))}
      </div>
    </ToastContext>
  )
}

function ToastItem({ toast, onDone }: { toast: Toast; onDone: (id: number) => void }) {
  const timer = useRef<number | undefined>(undefined)

  useEffect(() => {
    timer.current = window.setTimeout(() => onDone(toast.id), LIFETIME_MS[toast.kind])
    return () => window.clearTimeout(timer.current)
  }, [toast.id, toast.kind, onDone])

  const pause = () => window.clearTimeout(timer.current)
  const resume = () => {
    timer.current = window.setTimeout(() => onDone(toast.id), AFTER_HOVER_MS)
  }

  if (toast.kind === 'alert') {
    const { alert } = toast
    return (
      <div
        className={`${s.alert} ${s[alert.tone]}`}
        onMouseEnter={pause}
        onMouseLeave={resume}
        onFocus={pause}
        onBlur={resume}
      >
        <span className={s.tile}>
          <Icon name={alert.icon} />
        </span>
        <span className={s.text}>
          <span className={s.title}>{alert.title}</span>
          <span className={s.detail}>{alert.detail}</span>
        </span>
        <a
          className={s.link}
          href={alert.href}
          onClick={(e) => {
            if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return
            e.preventDefault()
            onDone(toast.id)
            alert.onOpen()
          }}
        >
          View
        </a>
      </div>
    )
  }

  return (
    <div className={s.toast} onMouseEnter={pause} onMouseLeave={resume} onFocus={pause} onBlur={resume}>
      <Icon name={toast.icon} />
      <span>
        {toast.message}
        {toast.link && (
          <>
            {' '}
            <a className={s.link} href={toast.link.href} target="_blank" rel="noopener noreferrer">
              {toast.link.label}
            </a>
          </>
        )}
      </span>
    </div>
  )
}
