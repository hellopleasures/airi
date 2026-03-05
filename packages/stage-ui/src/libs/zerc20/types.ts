import type { Address } from 'viem'

export interface Zerc20Token {
  symbol: string
  name: string
  address: Address
  decimals: number
  chainId: number
}

export interface TokenBalance {
  token: Zerc20Token
  balance: bigint
  formattedBalance: string
}
