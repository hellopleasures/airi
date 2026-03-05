import type { RentalService } from '../services/rentals'
import type { HonoEnv } from '../types/hono'

import { Hono } from 'hono'
import { safeParse } from 'valibot'

import { ActivateRentalSchema } from '../api/rentals.schema'
import { authGuard } from '../middlewares/auth'
import { createBadRequestError, createConflictError, createNotFoundError } from '../utils/error'

export function createRentalRoutes(rentalService: RentalService) {
  return new Hono<HonoEnv>()
    .use('*', authGuard)

    .post('/activate', async (c) => {
      const user = c.get('user')!

      const body = await c.req.json()
      const result = safeParse(ActivateRentalSchema, body)

      if (!result.success) {
        throw createBadRequestError('Invalid Request', 'INVALID_REQUEST', result.issues)
      }

      const { conflict, rental } = await rentalService.activate(user.id, result.output)

      if (conflict) {
        throw createConflictError('Transaction hash already used')
      }

      return c.json(rental, 201)
    })

    .get('/', async (c) => {
      const user = c.get('user')!
      const rentals = await rentalService.findByUserId(user.id)
      return c.json(rentals)
    })

    .get('/active', async (c) => {
      const user = c.get('user')!
      const rental = await rentalService.findActiveByUserId(user.id)

      if (!rental) {
        throw createNotFoundError('No active rental found')
      }

      return c.json(rental)
    })
}
