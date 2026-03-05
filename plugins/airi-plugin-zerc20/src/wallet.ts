import type { Address, PublicClient, WalletClient } from 'viem'
import type { Zerc20Token, TokenBalance } from './types'
import { createPublicClient, createWalletClient, formatUnits, http } from 'viem'
import { privateKeyToAccount } from 'viem/accounts'
import { SUPPORTED_CHAINS, ZERC20_TOKENS, getTokensByChain } from './config'
import { zerc20Abi, erc20Abi } from './abi'

const publicClients = new Map<number, PublicClient>()
let walletClients = new Map<number, WalletClient>()
let currentAccount: ReturnType<typeof privateKeyToAccount> | null = null

export function initWallet(privateKey: string) {
  currentAccount = privateKeyToAccount(privateKey as `0x${string}`)

  for (const [chainId, chain] of Object.entries(SUPPORTED_CHAINS)) {
    const publicClient = createPublicClient({
      chain,
      transport: http(),
    })
    publicClients.set(Number(chainId), publicClient as PublicClient)

    const walletClient = createWalletClient({
      account: currentAccount,
      chain,
      transport: http(),
    })
    walletClients.set(Number(chainId), walletClient as WalletClient)
  }
}

export function getAddress(): Address | null {
  return currentAccount?.address ?? null
}

export function getPublicClient(chainId: number): PublicClient | undefined {
  return publicClients.get(chainId)
}

export function getWalletClient(chainId: number): WalletClient | undefined {
  return walletClients.get(chainId)
}

export async function getZerc20Balance(token: Zerc20Token): Promise<TokenBalance> {
  const client = publicClients.get(token.chainId)
  if (!client || !currentAccount) {
    return { token, balance: 0n, formattedBalance: '0' }
  }

  const balance = await client.readContract({
    address: token.address,
    abi: zerc20Abi,
    functionName: 'balanceOf',
    args: [currentAccount.address],
  }) as bigint

  return {
    token,
    balance,
    formattedBalance: formatUnits(balance, token.decimals),
  }
}

export async function getUnderlyingBalance(token: Zerc20Token): Promise<TokenBalance> {
  const client = publicClients.get(token.chainId)
  if (!client || !currentAccount) {
    return { token, balance: 0n, formattedBalance: '0' }
  }

  // Native token (BNB)
  if (token.underlyingAddress === '0x0000000000000000000000000000000000000000') {
    const balance = await client.getBalance({ address: currentAccount.address })
    return {
      token,
      balance,
      formattedBalance: formatUnits(balance, 18),
    }
  }

  const balance = await client.readContract({
    address: token.underlyingAddress,
    abi: erc20Abi,
    functionName: 'balanceOf',
    args: [currentAccount.address],
  }) as bigint

  return {
    token,
    balance,
    formattedBalance: formatUnits(balance, token.decimals),
  }
}

export async function getAllBalances(): Promise<TokenBalance[]> {
  const balances: TokenBalance[] = []

  for (const token of ZERC20_TOKENS) {
    // Skip tokens with zero address (not yet configured)
    if (token.address === '0x0000000000000000000000000000000000000000') continue

    try {
      const balance = await getZerc20Balance(token)
      balances.push(balance)
    }
    catch {
      // Skip failed balance checks
    }
  }

  return balances
}

export async function getAllBalancesForChain(chainId: number): Promise<TokenBalance[]> {
  const tokens = getTokensByChain(chainId)
  const balances: TokenBalance[] = []

  for (const token of tokens) {
    if (token.address === '0x0000000000000000000000000000000000000000') continue

    try {
      const balance = await getZerc20Balance(token)
      balances.push(balance)
    }
    catch {
      // Skip failed balance checks
    }
  }

  return balances
}
