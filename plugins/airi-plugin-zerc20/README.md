# airi-plugin-zerc20

zERC20 privacy token integration for AIRI. Enables the AI companion to interact with zERC20 tokens — check balances, wrap/unwrap, and transfer across Ethereum, Arbitrum, Base, and BNB Chain.

## Setup

```bash
cp .env.example .env
# Fill in your private key and server URL
```

## Commands

| Command | Description |
|---------|-------------|
| `zerc20 balance` | Check all zToken balances |
| `wrap 100 USDC on arbitrum` | Wrap underlying to zToken |
| `unwrap 100 zUSDC on arbitrum` | Unwrap zToken to underlying |
| `send 50 zUSDC to 0x... on arbitrum` | Transfer zTokens |
| `quote wrap 100 USDC on arbitrum` | Get wrap fee quote |
| `quote unwrap 100 zUSDC on arbitrum` | Get unwrap fee quote |
| `zerc20 stats` | View contract stats |
| `my wallet` | Show wallet address |
| `zerc20 help` | Show all commands |

## Supported Chains

- Ethereum (chainId: 1)
- Arbitrum (chainId: 42161)
- Base (chainId: 8453)
- BNB Chain (chainId: 56)

## TODO

- [ ] Fill in mainnet contract addresses in `src/config.ts`
- [ ] Add private transfer flow (burn address + ICP stealth messaging + teleport)
- [ ] Add cross-chain transfer via LayerZero OFT
- [ ] Add event monitoring (IndexedTransfer, Teleport events)
