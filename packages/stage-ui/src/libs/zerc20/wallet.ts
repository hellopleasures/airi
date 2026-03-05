import type { Address, PublicClient, WalletClient } from 'viem'
import { createPublicClient, createWalletClient, custom, formatUnits, http } from 'viem'
import { zerc20Abi } from './abi'
import { BSC_CHAIN, BSC_CHAIN_ID, IS_DEV_MODE, ZERC20_TOKEN } from './config'

declare global {
  interface Window {
    ethereum?: {
      request: (args: { method: string, params?: unknown[] }) => Promise<unknown>
      on: (event: string, handler: (...args: unknown[]) => void) => void
      removeListener: (event: string, handler: (...args: unknown[]) => void) => void
      isMetaMask?: boolean
    }
  }
}

export function hasInjectedProvider(): boolean {
  return typeof window !== 'undefined' && !!window.ethereum
}

export async function connectWallet(): Promise<Address> {
  if (!window.ethereum)
    throw new Error('No wallet detected. Please install MetaMask.')

  const accounts = await window.ethereum.request({
    method: 'eth_requestAccounts',
  }) as string[]

  if (!accounts.length)
    throw new Error('No accounts returned from wallet.')

  return accounts[0] as Address
}

export async function getChainId(): Promise<number> {
  if (!window.ethereum)
    throw new Error('No wallet detected.')

  const chainId = await window.ethereum.request({ method: 'eth_chainId' }) as string
  return Number.parseInt(chainId, 16)
}

export async function switchToBSC(): Promise<void> {
  if (!window.ethereum)
    throw new Error('No wallet detected.')

  try {
    await window.ethereum.request({
      method: 'wallet_switchEthereumChain',
      params: [{ chainId: `0x${BSC_CHAIN_ID.toString(16)}` }],
    })
  }
  catch (error: any) {
    // 4902 = chain not added yet
    if (error?.code === 4902) {
      await window.ethereum.request({
        method: 'wallet_addEthereumChain',
        params: [{
          chainId: `0x${BSC_CHAIN_ID.toString(16)}`,
          chainName: 'BNB Smart Chain',
          nativeCurrency: { name: 'BNB', symbol: 'BNB', decimals: 18 },
          rpcUrls: ['https://bsc-dataseed.binance.org/'],
          blockExplorerUrls: ['https://bscscan.com/'],
        }],
      })
    }
    else {
      throw error
    }
  }
}

export function createBscPublicClient(): PublicClient {
  return createPublicClient({
    chain: BSC_CHAIN,
    transport: window.ethereum ? custom(window.ethereum) : http(),
  })
}

export function createBscWalletClient(account: Address): WalletClient {
  if (!window.ethereum)
    throw new Error('No wallet detected.')

  return createWalletClient({
    account,
    chain: BSC_CHAIN,
    transport: custom(window.ethereum),
  })
}

export async function getZerc20Balance(publicClient: PublicClient, account: Address): Promise<{ balance: bigint, formatted: string }> {
  if (IS_DEV_MODE) {
    const mockBalance = 1000000000000000000n // 1.0 token
    return {
      balance: mockBalance,
      formatted: formatUnits(mockBalance, ZERC20_TOKEN.decimals),
    }
  }

  const balance = await publicClient.readContract({
    address: ZERC20_TOKEN.address,
    abi: zerc20Abi,
    functionName: 'balanceOf',
    args: [account],
  }) as bigint

  return {
    balance,
    formatted: formatUnits(balance, ZERC20_TOKEN.decimals),
  }
}

export async function transferZerc20(
  walletClient: WalletClient,
  publicClient: PublicClient,
  from: Address,
  to: Address,
  amount: bigint,
): Promise<`0x${string}`> {
  const hash = await walletClient.writeContract({
    address: ZERC20_TOKEN.address,
    abi: zerc20Abi,
    functionName: 'transfer',
    args: [to, amount],
    chain: BSC_CHAIN,
    account: from,
  })

  await publicClient.waitForTransactionReceipt({ hash })
  return hash
}
