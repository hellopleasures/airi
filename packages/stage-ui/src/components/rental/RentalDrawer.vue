<script setup lang="ts">
import { useResizeObserver, useScreenSafeArea } from '@vueuse/core'
import { DrawerContent, DrawerHandle, DrawerOverlay, DrawerPortal, DrawerRoot } from 'vaul-vue'
import { ref, watch } from 'vue'
import { toast } from 'vue-sonner'
import { Button } from '@proj-airi/ui'

import { useWallet } from '../../composables/use-wallet'
import { useZerc20Payment } from '../../composables/use-zerc20-payment'
import { useAuthStore } from '../../stores/auth'
import { useRentalStore } from '../../stores/rental'
import { Steppers } from '../misc/steppers'

const open = defineModel<boolean>('open', { required: true })

const screenSafeArea = useScreenSafeArea()
useResizeObserver(document.documentElement, () => screenSafeArea.update())

const authStore = useAuthStore()
const store = useRentalStore()
const { connect, switchNetwork } = useWallet()
const { pay, submitAgentConfig, RENTAL_CONFIG, IS_DEV_MODE } = useZerc20Payment()

const steps = [
  { id: 'auth', title: 'Sign In', description: 'Authenticate to continue' },
  { id: 'connect-wallet', title: 'Connect Wallet', description: 'Connect your BSC wallet' },
  { id: 'payment', title: 'Payment', description: 'Pay zERC20 to rent an agent' },
  { id: 'configure', title: 'Configure Agent', description: 'Set up your prediction agent' },
  { id: 'success', title: 'Success', description: 'Your agent is ready' },
]

const stepIndex = ref(0)

watch(() => store.currentStep, (step) => {
  const idx = steps.findIndex(s => s.id === step)
  if (idx >= 0)
    stepIndex.value = idx
}, { immediate: true })

watch(stepIndex, (idx) => {
  store.currentStep = steps[idx].id as any
})

// Auto-advance past auth if already authenticated
watch(() => authStore.isAuthenticated, (authed) => {
  if (authed && store.currentStep === 'auth') {
    store.currentStep = 'connect-wallet'
  }
}, { immediate: true })

// If rental already active, jump to success
watch(open, (isOpen) => {
  if (isOpen && store.hasActiveRental) {
    store.currentStep = 'success'
  }
})

async function handleConnect() {
  await connect()
  if (store.walletStatus === 'connected') {
    store.currentStep = 'payment'
  }
}

async function handleSwitchNetwork() {
  await switchNetwork()
  if (store.walletStatus === 'connected') {
    store.currentStep = 'payment'
  }
}

async function handlePay() {
  try {
    await pay()
    toast.success('Payment confirmed!')
    store.currentStep = 'configure'
  }
  catch {
    toast.error(store.paymentError ?? 'Payment failed')
  }
}

async function handleSubmitConfig() {
  try {
    await submitAgentConfig()
    toast.success('Agent activated!')
    store.currentStep = 'success'
  }
  catch (error: any) {
    toast.error(error?.message ?? 'Activation failed')
  }
}

function handleDone() {
  open.value = false
}

function shortenAddress(addr: string): string {
  return `${addr.slice(0, 6)}...${addr.slice(-4)}`
}
</script>

<template>
  <DrawerRoot v-model:open="open" should-scale-background>
    <DrawerPortal>
      <DrawerOverlay class="fixed inset-0 z-1000 bg-black/40" />
      <DrawerContent
        class="fixed bottom-0 left-0 right-0 z-1001 max-h-[85vh] flex flex-col rounded-t-3xl bg-white outline-none dark:bg-neutral-900"
        :style="{ paddingBottom: `${Math.max(Number.parseFloat(screenSafeArea.bottom.value.replace('px', '')), 24)}px` }"
      >
        <div class="overflow-y-auto px-6 pt-2">
          <DrawerHandle class="mb-4" />

          <div class="mb-4 text-center">
            <div class="text-xl font-bold">
              Rent AI Prediction Agent
            </div>
            <p class="mt-0.5 text-xs text-neutral-500 dark:text-neutral-400">
              Milady Predict — powered by zERC20 on BSC
            </p>
            <p v-if="IS_DEV_MODE" class="mt-0.5 text-xs text-amber-500">
              Dev mode — mock payments enabled
            </p>
          </div>

          <Steppers v-model="stepIndex" :steps="steps">
            <template #step="{ step }">
              <!-- Step: Auth -->
              <div v-if="step.id === 'auth'" class="flex flex-col items-center gap-3 py-3">
                <div class="i-lucide-log-in text-2xl text-neutral-400" />
                <p class="text-sm text-neutral-600 dark:text-neutral-300">
                  Please sign in to continue with your rental.
                </p>
                <Button class="w-full max-w-xs" @click="authStore.isLoginOpen = true; open = false">
                  Sign In
                </Button>
              </div>

              <!-- Step: Connect Wallet -->
              <div v-else-if="step.id === 'connect-wallet'" class="flex flex-col items-center gap-3 py-3">
                <div class="i-lucide-wallet text-2xl text-neutral-400" />

                <template v-if="store.walletStatus === 'disconnected'">
                  <p class="text-sm text-neutral-600 dark:text-neutral-300">
                    Connect a BSC-compatible wallet to proceed.
                  </p>
                  <Button class="w-full max-w-xs" @click="handleConnect">
                    Connect Wallet
                  </Button>
                </template>

                <template v-else-if="store.walletStatus === 'connecting'">
                  <p class="text-sm text-neutral-500">
                    Connecting...
                  </p>
                </template>

                <template v-else-if="store.walletStatus === 'wrong-network'">
                  <p class="text-sm text-amber-600 dark:text-amber-400">
                    Please switch to BNB Smart Chain.
                  </p>
                  <Button class="w-full max-w-xs" @click="handleSwitchNetwork">
                    Switch to BSC
                  </Button>
                </template>

                <template v-else-if="store.walletStatus === 'connected'">
                  <p class="text-sm text-green-600 dark:text-green-400">
                    Connected: {{ shortenAddress(store.walletAddress!) }}
                  </p>
                  <p v-if="store.balance" class="text-xs text-neutral-500">
                    Balance: {{ store.balance }} zBNB
                  </p>
                  <Button class="w-full max-w-xs" @click="store.currentStep = 'payment'">
                    Continue
                  </Button>
                </template>

                <p v-if="store.paymentError" class="text-xs text-red-500">
                  {{ store.paymentError }}
                </p>
              </div>

              <!-- Step: Payment -->
              <div v-else-if="step.id === 'payment'" class="flex flex-col items-center gap-3 py-3">
                <div class="i-lucide-credit-card text-2xl text-neutral-400" />

                <div class="w-full max-w-xs rounded-lg bg-neutral-100 p-3 dark:bg-neutral-800">
                  <div class="flex justify-between text-sm">
                    <span class="text-neutral-500">Amount</span>
                    <span class="font-medium text-neutral-900 dark:text-neutral-100">{{ RENTAL_CONFIG.paymentAmount }} zBNB</span>
                  </div>
                  <div class="mt-1.5 flex justify-between text-sm">
                    <span class="text-neutral-500">Duration</span>
                    <span class="font-medium text-neutral-900 dark:text-neutral-100">30 days</span>
                  </div>
                  <div class="mt-1.5 flex justify-between text-sm">
                    <span class="text-neutral-500">From</span>
                    <span class="font-mono text-xs text-neutral-900 dark:text-neutral-100">{{ shortenAddress(store.walletAddress!) }}</span>
                  </div>
                  <div v-if="store.balance" class="mt-1.5 flex justify-between text-sm">
                    <span class="text-neutral-500">Balance</span>
                    <span class="text-neutral-900 dark:text-neutral-100">{{ store.balance }} zBNB</span>
                  </div>
                </div>

                <Button
                  class="w-full max-w-xs"
                  :loading="store.isPaying"
                  :disabled="store.isPaying"
                  @click="handlePay"
                >
                  {{ store.isPaying ? 'Confirming...' : 'Confirm Payment' }}
                </Button>

                <p v-if="store.paymentError" class="text-xs text-red-500">
                  {{ store.paymentError }}
                </p>
              </div>

              <!-- Step: Configure Agent -->
              <div v-else-if="step.id === 'configure'" class="flex flex-col items-center gap-3 py-3">
                <div class="i-lucide-settings text-2xl text-neutral-400" />

                <p class="text-sm text-neutral-600 dark:text-neutral-300">
                  Configure your prediction market agent (optional).
                </p>

                <div class="w-full max-w-xs flex flex-col gap-2">
                  <div>
                    <label class="mb-1 block text-xs text-neutral-500">API Key</label>
                    <input
                      v-model="store.agentApiKey"
                      type="text"
                      placeholder="Your API key (optional)"
                      class="w-full rounded-lg border border-neutral-200 bg-white px-3 py-2 text-sm outline-none dark:border-neutral-700 dark:bg-neutral-800 focus:border-primary-500"
                    >
                  </div>
                  <div>
                    <label class="mb-1 block text-xs text-neutral-500">Market ID</label>
                    <input
                      v-model="store.agentMarketId"
                      type="text"
                      placeholder="Prediction market ID (optional)"
                      class="w-full rounded-lg border border-neutral-200 bg-white px-3 py-2 text-sm outline-none dark:border-neutral-700 dark:bg-neutral-800 focus:border-primary-500"
                    >
                  </div>
                </div>

                <Button class="w-full max-w-xs" @click="handleSubmitConfig">
                  Activate Agent
                </Button>
              </div>

              <!-- Step: Success -->
              <div v-else-if="step.id === 'success'" class="flex flex-col items-center gap-3 py-3">
                <div class="i-lucide-check-circle text-2xl text-green-500" />

                <p class="text-lg font-medium text-green-600 dark:text-green-400">
                  Agent Activated!
                </p>

                <div v-if="store.rentalSession" class="w-full max-w-xs rounded-lg bg-neutral-100 p-3 text-sm dark:bg-neutral-800">
                  <div class="flex justify-between">
                    <span class="text-neutral-500">TX</span>
                    <span class="font-mono text-xs text-neutral-900 dark:text-neutral-100">{{ shortenAddress(store.rentalSession.txHash) }}</span>
                  </div>
                  <div class="mt-1.5 flex justify-between">
                    <span class="text-neutral-500">Expires</span>
                    <span class="text-neutral-900 dark:text-neutral-100">{{ new Date(store.rentalSession.expiresAt).toLocaleDateString() }}</span>
                  </div>
                </div>

                <Button class="w-full max-w-xs" @click="handleDone">
                  Done
                </Button>
              </div>
            </template>

            <template #back-button>
              <span />
            </template>
            <template #next-button>
              <span />
            </template>
          </Steppers>
        </div>
      </DrawerContent>
    </DrawerPortal>
  </DrawerRoot>
</template>
