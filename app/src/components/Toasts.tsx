import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Icon, type IconName } from './Icon'
import { ToastContext, type ToastApi, type ToastLink } from './toast-context'
import s from './Toasts.module.css'

type Toast = { id: number; message: string; icon: IconName; link?: ToastLink }

const LIFETIME_MS = 5000
const AFTER_HOVER_MS = 2500

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([])
  const nextId = useRef(0)

  const api = useMemo<ToastApi>(() => {
    const show = (message: string, icon: IconName = 'info', link?: ToastLink) =>
      setToasts((list) => [...list, { id: nextId.current++, message, icon, link }])
    return {
      show,
      error: (message, raw, link) => {
        console.error(raw)
        show(message, 'alert', link)
      },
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
    timer.current = window.setTimeout(() => onDone(toast.id), LIFETIME_MS)
    return () => window.clearTimeout(timer.current)
  }, [toast.id, onDone])

  return (
    <div
      className={s.toast}
      onMouseEnter={() => window.clearTimeout(timer.current)}
      onMouseLeave={() => {
        timer.current = window.setTimeout(() => onDone(toast.id), AFTER_HOVER_MS)
      }}
    >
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
