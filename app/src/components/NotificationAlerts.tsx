import { useWallet } from "@solana/wallet-adapter-react"
import { useEffect, useRef } from "react"
import { useNavigate } from "react-router"
import { describeEvent, loadTables } from "../notificationRows"
import { useNotifications } from "../notifications"
import { useToast } from "./toast-context"

const MAX_ALERTS = 3

export function NotificationAlerts() {
  const { events, wallet } = useNotifications()
  const { publicKey } = useWallet()
  const toast = useToast()
  const navigate = useNavigate()
  const seen = useRef<{ wallet: string; newestId: number } | null>(null)

  useEffect(() => {
    if (!wallet || !publicKey) {
      seen.current = null
      return
    }
    if (!events) return
    const newestId = events[0]?.id ?? 0
    if (seen.current?.wallet !== wallet) {
      seen.current = { wallet, newestId }
      return
    }
    const fresh = events.filter((e) => e.id > seen.current!.newestId)
    if (fresh.length === 0) return
    seen.current = { wallet, newestId }

    const shown = fresh.slice(0, MAX_ALERTS)
    loadTables(shown.map((e) => e.table_addr))
      .catch((error: unknown) => {
        console.error(error)
        return new Map()
      })
      .then((tables) => {
        if (seen.current?.wallet !== wallet) return
        for (const e of shown) {
          const display = describeEvent(e, tables.get(e.table_addr), publicKey)
          toast.alert({ ...display, onOpen: () => navigate(display.href) })
        }
        const more = fresh.length - shown.length
        if (more > 0) toast.show(`${more} more alert${more === 1 ? "" : "s"} in Notifications`, "bell")
      })
  }, [events, wallet, publicKey, toast, navigate])

  return null
}
