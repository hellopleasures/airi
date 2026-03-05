import { object, optional, string } from 'valibot'

export const ActivateRentalSchema = object({
  txHash: string(),
  walletAddress: string(),
  agentApiKey: optional(string()),
  agentMarketId: optional(string()),
})
