import type { Address } from 'viem'

import { useLocalStorage } from '@vueuse/core'
import { defineStore } from 'pinia'
import { computed, ref } from 'vue'

export interface RentalSession {
  txHash: string
  address: string
  paidAt: number
  expiresAt: number
  agentApiKey?: string
  agentMarketId?: string
}

export type WalletStatus = 'disconnected' | 'connecting' | 'connected' | 'wrong-network'

export type PaymentStep = 'auth' | 'connect-wallet' | 'payment' | 'configure' | 'success'

export const useRentalStore = defineStore('rental', () => {
  // Drawer visibility
  const isRentalOpen = ref(false)

  // Wallet state
  const walletAddress = ref<Address>()
  const walletStatus = ref<WalletStatus>('disconnected')
  const chainId = ref<number>()
  const balance = ref<string>()
  const balanceRaw = ref<bigint>()

  // Payment flow
  const currentStep = ref<PaymentStep>('auth')
  const isPaying = ref(false)
  const txHash = ref<string>()
  const paymentError = ref<string>()

  // Agent config
  const agentApiKey = ref('')
  const agentMarketId = ref('')

  // Persisted rental session
  const rentalSession = useLocalStorage<RentalSession | null>('milady-rental-session', null)

  const isConnected = computed(() => walletStatus.value === 'connected')
  const hasActiveRental = computed(() => {
    if (!rentalSession.value)
      return false
    return rentalSession.value.expiresAt > Date.now()
  })

  function reset() {
    walletAddress.value = undefined
    walletStatus.value = 'disconnected'
    chainId.value = undefined
    balance.value = undefined
    balanceRaw.value = undefined
    currentStep.value = 'auth'
    isPaying.value = false
    txHash.value = undefined
    paymentError.value = undefined
    agentApiKey.value = ''
    agentMarketId.value = ''
  }

  return {
    isRentalOpen,
    walletAddress,
    walletStatus,
    chainId,
    balance,
    balanceRaw,
    currentStep,
    isPaying,
    txHash,
    paymentError,
    agentApiKey,
    agentMarketId,
    rentalSession,
    isConnected,
    hasActiveRental,
    reset,
  }
})
