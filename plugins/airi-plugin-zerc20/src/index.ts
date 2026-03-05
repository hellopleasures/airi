import { Client } from '@proj-airi/server-sdk'
import { useLogg } from '@guiiai/logg'
import { nanoid } from 'nanoid'
import { initWallet, getAddress } from './wallet'
import { handleInput } from './handlers'

const PLUGIN_NAME = 'proj-airi:plugin-zerc20'
const logger = useLogg(PLUGIN_NAME).useGlobalConfig()

function createIdentity() {
  return {
    kind: 'plugin' as const,
    plugin: {
      id: PLUGIN_NAME,
      version: '0.1.0',
    },
    id: nanoid(),
    labels: {
      runtime: 'node',
      category: 'blockchain',
    },
  }
}

async function main() {
  const wsUrl = process.env.AIRI_WS_URL ?? 'ws://localhost:6121/ws'
  const wsToken = process.env.AIRI_WS_TOKEN
  const privateKey = process.env.ZERC20_PRIVATE_KEY

  logger.log(`Starting zERC20 plugin...`)
  logger.log(`Connecting to: ${wsUrl}`)

  // Initialize wallet if private key is provided
  if (privateKey) {
    try {
      initWallet(privateKey)
      logger.log(`Wallet initialized: ${getAddress()}`)
    }
    catch (error) {
      logger.error('Failed to initialize wallet:', error)
    }
  }
  else {
    logger.warn('No ZERC20_PRIVATE_KEY set — wallet operations will be read-only')
  }

  const client = new Client({
    name: PLUGIN_NAME,
    url: wsUrl,
    token: wsToken,
    identity: createIdentity(),
    possibleEvents: ['context:update', 'spark:notify'],
    autoConnect: true,
    autoReconnect: true,
    maxReconnectAttempts: -1,
    onError: (error) => {
      logger.error('WebSocket error:', error)
    },
    onClose: () => {
      logger.log('Disconnected from server')
    },
  })

  // Listen for text input and check for zERC20 commands
  client.onEvent('input:text', async (event) => {
    const text = event.data.text
    try {
      const handled = await handleInput(client, text)
      if (handled) {
        logger.log(`Handled command: ${text.slice(0, 50)}`)
      }
    }
    catch (error) {
      logger.error('Error handling input:', error)
    }
  })

  // Also listen for voice transcriptions
  client.onEvent('input:text:voice', async (event) => {
    const text = event.data.transcription
    try {
      await handleInput(client, text)
    }
    catch (error) {
      logger.error('Error handling voice input:', error)
    }
  })

  logger.log('zERC20 plugin ready. Commands available via "zerc20 help"')

  // Graceful shutdown
  process.on('SIGINT', () => {
    logger.log('Shutting down...')
    client.close()
    process.exit(0)
  })

  process.on('SIGTERM', () => {
    client.close()
    process.exit(0)
  })
}

main().catch((error) => {
  logger.error('Fatal error:', error)
  process.exit(1)
})

export { initWallet, getAddress } from './wallet'
export { handleInput } from './handlers'
export * from './types'
export * from './config'
export * from './zerc20'
