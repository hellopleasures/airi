import type { Client } from '@proj-airi/server-sdk'
import { ContextUpdateStrategy } from '@proj-airi/server-sdk'
import { nanoid } from 'nanoid'
import { formatUnits } from 'viem'
import { getAddress, getAllBalances, getZerc20Balance, getUnderlyingBalance } from './wallet'
import { getToken, SUPPORTED_CHAINS, ZERC20_TOKENS } from './config'
import { quoteWrap, quoteUnwrap, wrap, unwrap, transfer, getTokenStats } from './zerc20'

const CONTEXT_ID = 'zerc20'

function sendContext(client: Client, text: string) {
  client.send({
    type: 'context:update',
    data: {
      id: nanoid(),
      contextId: CONTEXT_ID,
      strategy: ContextUpdateStrategy.ReplaceSelf,
      text,
      destinations: ['character'],
    },
  })
}

function sendNotify(client: Client, headline: string, note?: string) {
  client.send({
    type: 'spark:notify',
    data: {
      id: nanoid(),
      eventId: nanoid(),
      kind: 'ping',
      urgency: 'immediate',
      headline,
      note,
      destinations: ['character'],
    },
  })
}

/**
 * Parse user input for zERC20 commands and execute them
 */
export async function handleInput(client: Client, text: string): Promise<boolean> {
  const lower = text.toLowerCase().trim()

  // Balance commands
  if (lower.includes('zerc20 balance') || lower.includes('ztoken balance') || lower.includes('z balance')) {
    await handleBalances(client)
    return true
  }

  // Wrap command: "wrap 100 USDC on arbitrum"
  const wrapMatch = lower.match(/wrap\s+([\d.]+)\s+(\w+)\s+(?:on\s+)?(\w+)/i)
  if (wrapMatch) {
    await handleWrap(client, wrapMatch[1], wrapMatch[2], wrapMatch[3])
    return true
  }

  // Unwrap command: "unwrap 100 zUSDC on arbitrum"
  const unwrapMatch = lower.match(/unwrap\s+([\d.]+)\s+(\w+)\s+(?:on\s+)?(\w+)/i)
  if (unwrapMatch) {
    await handleUnwrap(client, unwrapMatch[1], unwrapMatch[2], unwrapMatch[3])
    return true
  }

  // Transfer command: "send 50 zUSDC to 0x... on arbitrum"
  const transferMatch = lower.match(/(?:send|transfer)\s+([\d.]+)\s+(\w+)\s+to\s+(0x[\da-f]+)\s+(?:on\s+)?(\w+)/i)
  if (transferMatch) {
    await handleTransfer(client, transferMatch[1], transferMatch[2], transferMatch[3], transferMatch[4])
    return true
  }

  // Stats command
  if (lower.includes('zerc20 stats') || lower.includes('ztoken stats')) {
    await handleStats(client)
    return true
  }

  // Quote commands
  const quoteWrapMatch = lower.match(/quote\s+wrap\s+([\d.]+)\s+(\w+)\s+(?:on\s+)?(\w+)/i)
  if (quoteWrapMatch) {
    await handleQuoteWrap(client, quoteWrapMatch[1], quoteWrapMatch[2], quoteWrapMatch[3])
    return true
  }

  const quoteUnwrapMatch = lower.match(/quote\s+unwrap\s+([\d.]+)\s+(\w+)\s+(?:on\s+)?(\w+)/i)
  if (quoteUnwrapMatch) {
    await handleQuoteUnwrap(client, quoteUnwrapMatch[1], quoteUnwrapMatch[2], quoteUnwrapMatch[3])
    return true
  }

  // Wallet address
  if (lower.includes('my wallet') || lower.includes('my address') || lower.includes('zerc20 wallet')) {
    const address = getAddress()
    sendContext(client, address ? `Wallet address: ${address}` : 'No wallet configured')
    return true
  }

  // Help
  if (lower.includes('zerc20 help') || lower.includes('ztoken help')) {
    sendContext(client, [
      'zERC20 Plugin Commands:',
      '- "zerc20 balance" — Check all zToken balances',
      '- "wrap 100 USDC on arbitrum" — Wrap underlying to zToken',
      '- "unwrap 100 zUSDC on arbitrum" — Unwrap zToken to underlying',
      '- "send 50 zUSDC to 0x... on arbitrum" — Transfer zTokens',
      '- "quote wrap 100 USDC on arbitrum" — Get wrap quote',
      '- "quote unwrap 100 zUSDC on arbitrum" — Get unwrap quote',
      '- "zerc20 stats" — View token contract stats',
      '- "my wallet" — Show wallet address',
    ].join('\n'))
    return true
  }

  return false
}

function resolveChainId(chainName: string): number | null {
  const map: Record<string, number> = {
    ethereum: 1, eth: 1, mainnet: 1,
    arbitrum: 42161, arb: 42161,
    base: 8453,
    bsc: 56, bnb: 56, binance: 56,
  }
  return map[chainName.toLowerCase()] ?? null
}

async function handleBalances(client: Client) {
  try {
    const balances = await getAllBalances()
    if (balances.length === 0) {
      sendContext(client, 'No zERC20 tokens configured yet. Contract addresses need to be set in config.')
      return
    }

    const lines = balances.map(b =>
      `${b.token.symbol} (${b.token.chain.name}): ${b.formattedBalance}`
    )
    sendContext(client, `zERC20 Balances:\n${lines.join('\n')}`)
  }
  catch (error) {
    sendContext(client, `Failed to fetch balances: ${(error as Error).message}`)
  }
}

async function handleWrap(client: Client, amount: string, tokenSymbol: string, chainName: string) {
  const chainId = resolveChainId(chainName)
  if (!chainId) {
    sendContext(client, `Unknown chain: ${chainName}. Supported: ethereum, arbitrum, base, bsc`)
    return
  }

  // Find token by underlying symbol
  const token = ZERC20_TOKENS.find(t =>
    t.underlyingSymbol.toLowerCase() === tokenSymbol.toLowerCase() && t.chainId === chainId
  )
  if (!token) {
    sendContext(client, `No zERC20 token found for ${tokenSymbol} on chain ${chainName}`)
    return
  }

  try {
    sendNotify(client, `Wrapping ${amount} ${tokenSymbol} → ${token.symbol}...`)
    const txHash = await wrap(token, amount)
    sendContext(client, `Wrapped ${amount} ${tokenSymbol} → ${token.symbol}\nTx: ${txHash}`)
  }
  catch (error) {
    sendContext(client, `Wrap failed: ${(error as Error).message}`)
  }
}

async function handleUnwrap(client: Client, amount: string, tokenSymbol: string, chainName: string) {
  const chainId = resolveChainId(chainName)
  if (!chainId) {
    sendContext(client, `Unknown chain: ${chainName}`)
    return
  }

  const token = ZERC20_TOKENS.find(t =>
    t.symbol.toLowerCase() === tokenSymbol.toLowerCase() && t.chainId === chainId
  )
  if (!token) {
    sendContext(client, `No zERC20 token found: ${tokenSymbol} on ${chainName}`)
    return
  }

  try {
    sendNotify(client, `Unwrapping ${amount} ${token.symbol} → ${token.underlyingSymbol}...`)
    const txHash = await unwrap(token, amount)
    sendContext(client, `Unwrapped ${amount} ${token.symbol} → ${token.underlyingSymbol}\nTx: ${txHash}`)
  }
  catch (error) {
    sendContext(client, `Unwrap failed: ${(error as Error).message}`)
  }
}

async function handleTransfer(client: Client, amount: string, tokenSymbol: string, to: string, chainName: string) {
  const chainId = resolveChainId(chainName)
  if (!chainId) {
    sendContext(client, `Unknown chain: ${chainName}`)
    return
  }

  const token = ZERC20_TOKENS.find(t =>
    t.symbol.toLowerCase() === tokenSymbol.toLowerCase() && t.chainId === chainId
  )
  if (!token) {
    sendContext(client, `No zERC20 token found: ${tokenSymbol} on ${chainName}`)
    return
  }

  try {
    sendNotify(client, `Sending ${amount} ${token.symbol} to ${to.slice(0, 8)}...`)
    const txHash = await transfer(token, to as `0x${string}`, amount)
    sendContext(client, `Sent ${amount} ${token.symbol} to ${to}\nTx: ${txHash}`)
  }
  catch (error) {
    sendContext(client, `Transfer failed: ${(error as Error).message}`)
  }
}

async function handleQuoteWrap(client: Client, amount: string, tokenSymbol: string, chainName: string) {
  const chainId = resolveChainId(chainName)
  if (!chainId) { sendContext(client, `Unknown chain: ${chainName}`); return }

  const token = ZERC20_TOKENS.find(t =>
    t.underlyingSymbol.toLowerCase() === tokenSymbol.toLowerCase() && t.chainId === chainId
  )
  if (!token) { sendContext(client, `No zERC20 for ${tokenSymbol} on ${chainName}`); return }

  try {
    const quote = await quoteWrap(token, amount)
    sendContext(client, [
      `Wrap Quote: ${amount} ${tokenSymbol} → ${token.symbol}`,
      `Reward: ${formatUnits(quote.rewardAmount, token.decimals)} ${token.symbol}`,
      `Est. output: ${formatUnits(quote.estimatedOut, token.decimals)} ${token.symbol}`,
    ].join('\n'))
  }
  catch (error) {
    sendContext(client, `Quote failed: ${(error as Error).message}`)
  }
}

async function handleQuoteUnwrap(client: Client, amount: string, tokenSymbol: string, chainName: string) {
  const chainId = resolveChainId(chainName)
  if (!chainId) { sendContext(client, `Unknown chain: ${chainName}`); return }

  const token = ZERC20_TOKENS.find(t =>
    t.symbol.toLowerCase() === tokenSymbol.toLowerCase() && t.chainId === chainId
  )
  if (!token) { sendContext(client, `No token ${tokenSymbol} on ${chainName}`); return }

  try {
    const quote = await quoteUnwrap(token, amount)
    sendContext(client, [
      `Unwrap Quote: ${amount} ${token.symbol} → ${token.underlyingSymbol}`,
      `Fee: ${formatUnits(quote.feeAmount, token.decimals)} ${token.underlyingSymbol}`,
      `Est. output: ${formatUnits(quote.estimatedOut, token.decimals)} ${token.underlyingSymbol}`,
    ].join('\n'))
  }
  catch (error) {
    sendContext(client, `Quote failed: ${(error as Error).message}`)
  }
}

async function handleStats(client: Client) {
  const configured = ZERC20_TOKENS.filter(t => t.address !== '0x0000000000000000000000000000000000000000')
  if (configured.length === 0) {
    sendContext(client, 'No tokens configured yet.')
    return
  }

  try {
    const stats = await Promise.all(configured.map(getTokenStats))
    const lines = stats.map(s => [
      `${s.token.symbol} (${s.token.chain.name}):`,
      `  Supply: ${formatUnits(s.totalSupply, s.token.decimals)}`,
      `  Teleported: ${formatUnits(s.totalTeleported, s.token.decimals)}`,
      `  Transfer index: ${s.currentIndex.toString()}`,
    ].join('\n'))
    sendContext(client, `zERC20 Stats:\n${lines.join('\n\n')}`)
  }
  catch (error) {
    sendContext(client, `Failed to fetch stats: ${(error as Error).message}`)
  }
}
