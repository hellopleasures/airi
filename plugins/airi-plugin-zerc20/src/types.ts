import type { Address, Chain } from 'viem'

export interface Zerc20Config {
  wsUrl?: string
  wsToken?: string
  privateKey?: string
  defaultChainId?: number
}

export interface Zerc20Token {
  symbol: string
  name: string
  address: Address
  underlyingSymbol: string
  underlyingAddress: Address
  liquidityManagerAddress: Address
  decimals: number
  chainId: number
  chain: Chain
}

export interface TokenBalance {
  token: Zerc20Token
  balance: bigint
  formattedBalance: string
}

export interface WrapQuote {
  token: Zerc20Token
  amount: bigint
  rewardAmount: bigint
  estimatedOut: bigint
}

export interface UnwrapQuote {
  token: Zerc20Token
  amount: bigint
  feeAmount: bigint
  estimatedOut: bigint
}

export interface PrivateSendPreparation {
  burnAddress: Address
  recipientAddress: Address
  recipientChainId: number
  secret: string
}
