import type { PublicClient } from 'viem'
import { onMounted, onUnmounted, ref } from 'vue'
import { BSC_CHAIN_ID } from '../libs/zerc20/config'
import {
  connectWallet,
  createBscPublicClient,
  getChainId,
  getZerc20Balance,
  hasInjectedProvider,
  switchToBSC,
} from '../libs/zerc20/wallet'
import { useRentalStore } from '../stores/rental'

export function useWallet() {
  const store = useRentalStore()
  const publicClient = ref<PublicClient>()

  async function connect() {
    if (!hasInjectedProvider()) {
      store.paymentError = 'No wallet detected. Please install MetaMask.'
      return
    }

    store.walletStatus = 'connecting'
    store.paymentError = undefined

    try {
      const address = await connectWallet()
      store.walletAddress = address

      const chain = await getChainId()
      store.chainId = chain

      if (chain !== BSC_CHAIN_ID) {
        store.walletStatus = 'wrong-network'
        return
      }

      store.walletStatus = 'connected'
      publicClient.value = createBscPublicClient()
      await loadBalance()
    }
    catch (error: any) {
      store.walletStatus = 'disconnected'
      store.paymentError = error?.message ?? 'Failed to connect wallet'
    }
  }

  async function switchNetwork() {
    store.paymentError = undefined
    try {
      await switchToBSC()
      store.chainId = BSC_CHAIN_ID
      store.walletStatus = 'connected'
      publicClient.value = createBscPublicClient()
      await loadBalance()
    }
    catch (error: any) {
      store.paymentError = error?.message ?? 'Failed to switch network'
    }
  }

  async function loadBalance() {
    if (!store.walletAddress || !publicClient.value)
      return

    try {
      const { balance, formatted } = await getZerc20Balance(publicClient.value, store.walletAddress)
      store.balanceRaw = balance
      store.balance = formatted
    }
    catch (error: any) {
      store.paymentError = error?.message ?? 'Failed to load balance'
    }
  }

  // EIP-1193 event handlers
  function handleAccountsChanged(accounts: unknown) {
    const accs = accounts as string[]
    if (!accs.length) {
      store.reset()
      return
    }
    store.walletAddress = accs[0] as `0x${string}`
    loadBalance()
  }

  function handleChainChanged(chainIdHex: unknown) {
    const newChainId = Number.parseInt(chainIdHex as string, 16)
    store.chainId = newChainId
    if (newChainId !== BSC_CHAIN_ID) {
      store.walletStatus = 'wrong-network'
    }
    else {
      store.walletStatus = 'connected'
      publicClient.value = createBscPublicClient()
      loadBalance()
    }
  }

  onMounted(() => {
    if (!hasInjectedProvider())
      return

    window.ethereum!.on('accountsChanged', handleAccountsChanged)
    window.ethereum!.on('chainChanged', handleChainChanged)

    // Auto-reconnect if previously connected
    window.ethereum!.request({ method: 'eth_accounts' }).then((accounts) => {
      const accs = accounts as string[]
      if (accs.length) {
        connect()
      }
    }).catch(() => {})
  })

  onUnmounted(() => {
    if (!hasInjectedProvider())
      return

    window.ethereum!.removeListener('accountsChanged', handleAccountsChanged)
    window.ethereum!.removeListener('chainChanged', handleChainChanged)
  })

  return {
    connect,
    switchNetwork,
    loadBalance,
    publicClient,
  }
}
