import type { Address } from 'viem'
import type { Zerc20Token, WrapQuote, UnwrapQuote } from './types'
import { parseUnits } from 'viem'
import { getPublicClient, getWalletClient, getAddress } from './wallet'
import { zerc20Abi, liquidityManagerAbi, erc20Abi } from './abi'
import { getToken } from './config'

/**
 * Get a quote for wrapping underlying tokens into zERC20
 */
export async function quoteWrap(token: Zerc20Token, amount: string): Promise<WrapQuote> {
  const client = getPublicClient(token.chainId)
  if (!client) throw new Error(`No client for chain ${token.chainId}`)

  const parsedAmount = parseUnits(amount, token.decimals)

  const rewardAmount = await client.readContract({
    address: token.liquidityManagerAddress,
    abi: liquidityManagerAbi,
    functionName: 'quoteWrapReward',
    args: [parsedAmount],
  }) as bigint

  return {
    token,
    amount: parsedAmount,
    rewardAmount,
    estimatedOut: parsedAmount + rewardAmount,
  }
}

/**
 * Get a quote for unwrapping zERC20 back to underlying tokens
 */
export async function quoteUnwrap(token: Zerc20Token, amount: string): Promise<UnwrapQuote> {
  const client = getPublicClient(token.chainId)
  if (!client) throw new Error(`No client for chain ${token.chainId}`)

  const parsedAmount = parseUnits(amount, token.decimals)

  const feeAmount = await client.readContract({
    address: token.liquidityManagerAddress,
    abi: liquidityManagerAbi,
    functionName: 'quoteUnwrapFee',
    args: [parsedAmount],
  }) as bigint

  return {
    token,
    amount: parsedAmount,
    feeAmount,
    estimatedOut: parsedAmount - feeAmount,
  }
}

/**
 * Wrap underlying tokens into zERC20
 * 1. Approve LiquidityManager to spend underlying
 * 2. Call wrap()
 */
export async function wrap(
  token: Zerc20Token,
  amount: string,
): Promise<`0x${string}`> {
  const wallet = getWalletClient(token.chainId)
  const address = getAddress()
  if (!wallet || !address) throw new Error('Wallet not initialized')

  const parsedAmount = parseUnits(amount, token.decimals)

  // For non-native tokens, approve first
  if (token.underlyingAddress !== '0x0000000000000000000000000000000000000000') {
    const approveTx = await wallet.writeContract({
      address: token.underlyingAddress,
      abi: erc20Abi,
      functionName: 'approve',
      args: [token.liquidityManagerAddress, parsedAmount],
    })

    // Wait for approval
    const client = getPublicClient(token.chainId)
    if (client) {
      await client.waitForTransactionReceipt({ hash: approveTx })
    }
  }

  // Wrap
  const wrapTx = await wallet.writeContract({
    address: token.liquidityManagerAddress,
    abi: liquidityManagerAbi,
    functionName: 'wrap',
    args: [parsedAmount, address],
    value: token.underlyingAddress === '0x0000000000000000000000000000000000000000' ? parsedAmount : 0n,
  })

  return wrapTx
}

/**
 * Unwrap zERC20 back to underlying tokens
 */
export async function unwrap(
  token: Zerc20Token,
  amount: string,
): Promise<`0x${string}`> {
  const wallet = getWalletClient(token.chainId)
  const address = getAddress()
  if (!wallet || !address) throw new Error('Wallet not initialized')

  const parsedAmount = parseUnits(amount, token.decimals)

  const unwrapTx = await wallet.writeContract({
    address: token.liquidityManagerAddress,
    abi: liquidityManagerAbi,
    functionName: 'unwrap',
    args: [parsedAmount, address],
  })

  return unwrapTx
}

/**
 * Standard (non-private) zERC20 transfer
 */
export async function transfer(
  token: Zerc20Token,
  to: Address,
  amount: string,
): Promise<`0x${string}`> {
  const wallet = getWalletClient(token.chainId)
  if (!wallet) throw new Error('Wallet not initialized')

  const parsedAmount = parseUnits(amount, token.decimals)

  const tx = await wallet.writeContract({
    address: token.address,
    abi: zerc20Abi,
    functionName: 'transfer',
    args: [to, parsedAmount],
  })

  return tx
}

/**
 * Get zERC20 contract stats (total supply, teleported, index)
 */
export async function getTokenStats(token: Zerc20Token) {
  const client = getPublicClient(token.chainId)
  if (!client) throw new Error(`No client for chain ${token.chainId}`)

  const [totalSupply, totalTeleported, currentIndex] = await Promise.all([
    client.readContract({
      address: token.address,
      abi: zerc20Abi,
      functionName: 'totalSupply',
    }),
    client.readContract({
      address: token.address,
      abi: zerc20Abi,
      functionName: 'totalTeleported',
    }),
    client.readContract({
      address: token.address,
      abi: zerc20Abi,
      functionName: 'index',
    }),
  ])

  return {
    token,
    totalSupply: totalSupply as bigint,
    totalTeleported: totalTeleported as bigint,
    currentIndex: currentIndex as bigint,
  }
}
