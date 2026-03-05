import type { Address } from 'viem'
import { parseUnits } from 'viem'
import { IS_DEV_MODE, ZERC20_TOKEN } from '../libs/zerc20/config'
import { createBscPublicClient, createBscWalletClient, transferZerc20 } from '../libs/zerc20/wallet'
import { useRentalStore } from '../stores/rental'

export const RENTAL_CONFIG = {
  paymentAddress: (import.meta.env.VITE_RENTAL_PAYMENT_ADDRESS ?? '0x0000000000000000000000000000000000000000') as Address,
  paymentAmount: '0.01', // zBNB amount for rental
  rentalDurationMs: 30 * 24 * 60 * 60 * 1000, // 30 days
  backendUrl: import.meta.env.VITE_SERVER_URL ?? 'https://airi-api.moeru.ai',
}

export function useZerc20Payment() {
  const store = useRentalStore()

  async function pay(): Promise<string> {
    if (!store.walletAddress)
      throw new Error('Wallet not connected')

    store.isPaying = true
    store.paymentError = undefined

    try {
      const amount = parseUnits(RENTAL_CONFIG.paymentAmount, ZERC20_TOKEN.decimals)

      // Dev mode: simulate payment
      if (IS_DEV_MODE) {
        await new Promise(resolve => setTimeout(resolve, 2000))
        const mockHash = `0x${'0'.repeat(63)}1` as `0x${string}`
        store.txHash = mockHash
        return mockHash
      }

      const publicClient = createBscPublicClient()
      const walletClient = createBscWalletClient(store.walletAddress)

      const hash = await transferZerc20(
        walletClient,
        publicClient,
        store.walletAddress,
        RENTAL_CONFIG.paymentAddress,
        amount,
      )

      store.txHash = hash
      return hash
    }
    catch (error: any) {
      store.paymentError = error?.message ?? 'Payment failed'
      throw error
    }
    finally {
      store.isPaying = false
    }
  }

  async function submitAgentConfig(): Promise<void> {
    if (!store.txHash)
      throw new Error('No payment transaction found')

    const now = Date.now()

    // In dev mode, skip backend call
    if (IS_DEV_MODE) {
      store.rentalSession = {
        txHash: store.txHash,
        address: store.walletAddress!,
        paidAt: now,
        expiresAt: now + RENTAL_CONFIG.rentalDurationMs,
        agentApiKey: store.agentApiKey || undefined,
        agentMarketId: store.agentMarketId || undefined,
      }
      return
    }

    const response = await fetch(`${RENTAL_CONFIG.backendUrl}/api/rental/activate`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        txHash: store.txHash,
        walletAddress: store.walletAddress,
        agentApiKey: store.agentApiKey || undefined,
        agentMarketId: store.agentMarketId || undefined,
      }),
    })

    if (!response.ok) {
      const text = await response.text()
      throw new Error(`Activation failed: ${text}`)
    }

    store.rentalSession = {
      txHash: store.txHash,
      address: store.walletAddress!,
      paidAt: now,
      expiresAt: now + RENTAL_CONFIG.rentalDurationMs,
      agentApiKey: store.agentApiKey || undefined,
      agentMarketId: store.agentMarketId || undefined,
    }
  }

  return {
    pay,
    submitAgentConfig,
    RENTAL_CONFIG,
    IS_DEV_MODE,
  }
}
