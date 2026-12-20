import { useWallet } from '@solana/wallet-adapter-react'
import { useWalletModal } from '@solana/wallet-adapter-react-ui'
import { useRef } from 'react'
import { explorerAddress } from '../solana/explorer'
import { walletIntent } from '../solana/wallet-intent'
import { Icon } from './Icon'
import { useToast } from './toast-context'
import s from './WalletButton.module.css'

const MENU_ID = 'wallet-menu'

export function WalletButton() {
  const { publicKey, connecting, disconnect } = useWallet()
  const { setVisible } = useWalletModal()
  const toast = useToast()
  const menu = useRef<HTMLDivElement>(null)

  if (connecting) {
    return (
      <button className={s.wallet} aria-busy="true" disabled>
        <span className="spinner" aria-hidden="true" />
        Connecting…
      </button>
    )
  }

  if (!publicKey) {
    return (
      <button
        className={`${s.wallet} ${s.disconnected}`}
        onClick={() => {
          walletIntent.userInitiated = true
          setVisible(true)
        }}
      >
        <Icon name="wallet" />
        Connect wallet
      </button>
    )
  }

  const address = publicKey.toBase58()
  const short = `${address.slice(0, 4)}…${address.slice(-4)}`

  const copy = async () => {
    menu.current?.hidePopover()
    try {
      await navigator.clipboard.writeText(address)
      toast.show('Address copied', 'check')
    } catch (err) {
      toast.error('Couldn’t copy the address. Select it from the explorer instead.', err)
    }
  }

  const signOut = async () => {
    menu.current?.hidePopover()
    try {
      await disconnect()
    } catch (err) {
      toast.error('Couldn’t disconnect. Try again from your wallet.', err)
    }
  }

  return (
    <>
      <button className={s.wallet} popoverTarget={MENU_ID} aria-label={`Wallet ${short}. Open wallet menu`}>
        <span className={s.avatar} aria-hidden="true" />
        <span className="num">{short}</span>
        <span className={s.net}>· Solana</span>
      </button>
      <div id={MENU_ID} ref={menu} popover="auto" className={s.menu}>
        <button className={s.item} onClick={copy}>
          <Icon name="copy" />
          Copy address
        </button>
        <a
          className={s.item}
          href={explorerAddress(address)}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => menu.current?.hidePopover()}
        >
          <Icon name="external" />
          View on Explorer
        </a>
        <button className={s.item} onClick={signOut}>
          <Icon name="logout" />
          Disconnect
        </button>
      </div>
    </>
  )
}
