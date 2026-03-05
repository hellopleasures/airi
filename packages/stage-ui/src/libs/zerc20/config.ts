import type { Address } from 'viem'
import type { Zerc20Token } from './types'
import { bsc } from 'viem/chains'

export const BSC_CHAIN = bsc

export const BSC_CHAIN_ID = 56

// zBNB token on BSC — address overridable via env var
export const ZERC20_TOKEN: Zerc20Token = {
  symbol: 'zBNB',
  name: 'zERC20 BNB',
  address: (import.meta.env.VITE_ZERC20_TOKEN_ADDRESS ?? '0x0000000000000000000000000000000000000000') as Address,
  decimals: 18,
  chainId: BSC_CHAIN_ID,
}

// Whether the token address is a placeholder (enables dev/mock mode)
export const IS_DEV_MODE = ZERC20_TOKEN.address === '0x0000000000000000000000000000000000000000'
