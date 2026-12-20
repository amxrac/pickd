import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { WalletNotReadyError, type WalletError } from '@solana/wallet-adapter-base'
import { ConnectionProvider, WalletProvider } from '@solana/wallet-adapter-react'
import { WalletModalProvider } from '@solana/wallet-adapter-react-ui'
import { RouterProvider } from 'react-router'
import { ToastProvider } from './components/Toasts'
import { useToast } from './components/toast-context'
import { config } from './config'
import { router } from './router'
import { walletIntent } from './solana/wallet-intent'

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 2 } },
})

const NO_LEGACY_ADAPTERS: never[] = []

function Wallets() {
  const toast = useToast()

  const onError = (error: WalletError) => {
    const userInitiated = walletIntent.userInitiated
    walletIntent.userInitiated = false
    if (!userInitiated || error instanceof WalletNotReadyError) {
      console.warn('wallet:', error)
      return
    }
    toast.error('Your wallet didn’t connect. Try again.', error)
  }

  return (
    <ConnectionProvider endpoint={config.rpcUrl}>
      <WalletProvider wallets={NO_LEGACY_ADAPTERS} autoConnect onError={onError}>
        <WalletModalProvider>
          <RouterProvider router={router} />
        </WalletModalProvider>
      </WalletProvider>
    </ConnectionProvider>
  )
}

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <Wallets />
      </ToastProvider>
    </QueryClientProvider>
  )
}
