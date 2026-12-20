import { useWalletModal } from "@solana/wallet-adapter-react-ui"
import { useEffect, useRef } from "react"
import { walletIntent } from "../solana/wallet-intent"

type Props = {
  open: boolean
  title: string
  description: string
  cancelLabel?: string
  onClose: () => void
}

export function ConnectDialog({ open, title, description, cancelLabel = "Keep browsing", onClose }: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  const { setVisible } = useWalletModal()

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (open && !dialog.open) {
      dialog.returnValue = ""
      dialog.showModal()
    }
    if (!open && dialog.open) dialog.close()
  }, [open])

  const handleClose = () => {
    if (ref.current?.returnValue === "connect") {
      walletIntent.userInitiated = true
      setVisible(true)
    }
    onClose()
  }

  return (
    <dialog ref={ref} aria-labelledby="connect-title" aria-describedby="connect-desc" onClose={handleClose}>
      <form method="dialog" className="dialog-body">
        <h2 id="connect-title">{title}</h2>
        <p id="connect-desc">{description}</p>
        <div className="dialog-actions">
          <button className="btn btn-secondary" value="cancel">
            {cancelLabel}
          </button>
          <button className="btn btn-primary" value="connect" autoFocus>
            Connect wallet
          </button>
        </div>
      </form>
    </dialog>
  )
}
