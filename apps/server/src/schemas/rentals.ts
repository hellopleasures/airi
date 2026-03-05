import type { InferInsertModel, InferSelectModel } from 'drizzle-orm'

import { pgTable, text, timestamp } from 'drizzle-orm/pg-core'

import { nanoid } from '../utils/id'
import { user } from './accounts'

export const rental = pgTable(
  'rentals',
  {
    id: text('id').primaryKey().$defaultFn(() => nanoid()),
    userId: text('user_id').notNull().references(() => user.id, { onDelete: 'cascade' }),
    walletAddress: text('wallet_address').notNull(),
    txHash: text('tx_hash').notNull().unique(),
    status: text('status').notNull().default('active'),
    agentApiKey: text('agent_api_key'),
    agentMarketId: text('agent_market_id'),
    paidAt: timestamp('paid_at').defaultNow().notNull(),
    expiresAt: timestamp('expires_at').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
)

export type Rental = InferSelectModel<typeof rental>
export type NewRental = InferInsertModel<typeof rental>
