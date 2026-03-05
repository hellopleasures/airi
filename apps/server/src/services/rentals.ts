import type { Database } from '../libs/db'

import { and, desc, eq } from 'drizzle-orm'

import * as schema from '../schemas/rentals'
import { nanoid } from '../utils/id'

export function createRentalService(db: Database) {
  return {
    async activate(userId: string, data: {
      txHash: string
      walletAddress: string
      agentApiKey?: string
      agentMarketId?: string
    }) {
      const existing = await db.query.rental.findFirst({
        where: eq(schema.rental.txHash, data.txHash),
      })

      if (existing) {
        return { conflict: true as const, rental: existing }
      }

      const expiresAt = new Date()
      expiresAt.setDate(expiresAt.getDate() + 30)

      const [inserted] = await db.insert(schema.rental).values({
        id: nanoid(),
        userId,
        walletAddress: data.walletAddress,
        txHash: data.txHash,
        agentApiKey: data.agentApiKey,
        agentMarketId: data.agentMarketId,
        expiresAt,
      }).returning()

      return { conflict: false as const, rental: inserted }
    },

    async findByUserId(userId: string) {
      return await db.query.rental.findMany({
        where: eq(schema.rental.userId, userId),
        orderBy: desc(schema.rental.createdAt),
      })
    },

    async findActiveByUserId(userId: string) {
      return await db.query.rental.findFirst({
        where: and(
          eq(schema.rental.userId, userId),
          eq(schema.rental.status, 'active'),
        ),
        orderBy: desc(schema.rental.createdAt),
      })
    },
  }
}

export type RentalService = ReturnType<typeof createRentalService>
