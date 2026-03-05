import type { Address, Chain } from 'viem'
import type { Zerc20Token } from './types'
import { arbitrum, base, bsc, mainnet } from 'viem/chains'

export const SUPPORTED_CHAINS: Record<number, Chain> = {
  1: mainnet,
  42161: arbitrum,
  8453: base,
  56: bsc,
}

// zERC20 contract addresses per chain
// These are the mainnet addresses as of Feb 2026 launch
// Update these if contracts are redeployed
export const ZERC20_TOKENS: Zerc20Token[] = [
  // Ethereum
  {
    symbol: 'zUSDC',
    name: 'zERC20 USDC',
    address: '0x0000000000000000000000000000000000000000' as Address, // TODO: fill with real address
    underlyingSymbol: 'USDC',
    underlyingAddress: '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48' as Address,
    liquidityManagerAddress: '0x0000000000000000000000000000000000000000' as Address, // TODO
    decimals: 6,
    chainId: 1,
    chain: mainnet,
  },
  // Arbitrum
  {
    symbol: 'zUSDC',
    name: 'zERC20 USDC (Arbitrum)',
    address: '0x0000000000000000000000000000000000000000' as Address, // TODO
    underlyingSymbol: 'USDC',
    underlyingAddress: '0xaf88d065e77c8cC2239327C5EDb3A432268e5831' as Address,
    liquidityManagerAddress: '0x0000000000000000000000000000000000000000' as Address, // TODO
    decimals: 6,
    chainId: 42161,
    chain: arbitrum,
  },
  // Base
  {
    symbol: 'zUSDC',
    name: 'zERC20 USDC (Base)',
    address: '0x0000000000000000000000000000000000000000' as Address, // TODO
    underlyingSymbol: 'USDC',
    underlyingAddress: '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913' as Address,
    liquidityManagerAddress: '0x0000000000000000000000000000000000000000' as Address, // TODO
    decimals: 6,
    chainId: 8453,
    chain: base,
  },
  // BNB Chain
  {
    symbol: 'zBNB',
    name: 'zERC20 BNB',
    address: '0x0000000000000000000000000000000000000000' as Address, // TODO
    underlyingSymbol: 'BNB',
    underlyingAddress: '0x0000000000000000000000000000000000000000' as Address, // native
    liquidityManagerAddress: '0x0000000000000000000000000000000000000000' as Address, // TODO
    decimals: 18,
    chainId: 56,
    chain: bsc,
  },
]

export function getTokensByChain(chainId: number): Zerc20Token[] {
  return ZERC20_TOKENS.filter(t => t.chainId === chainId)
}

export function getToken(symbol: string, chainId: number): Zerc20Token | undefined {
  return ZERC20_TOKENS.find(t => t.symbol === symbol && t.chainId === chainId)
}

export function getChain(chainId: number): Chain | undefined {
  return SUPPORTED_CHAINS[chainId]
}
