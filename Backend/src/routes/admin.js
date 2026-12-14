import { timingSafeEqual } from 'node:crypto'
import { Router } from 'express'
import { z } from 'zod'
import { AppError } from '../errors.js'

function isAuthorized(request, apiKey) {
  const supplied = request.get('Authorization')?.replace(/^Bearer\s+/i, '')
  if (!supplied || !apiKey) return false
  const suppliedBytes = Buffer.from(supplied)
  const keyBytes = Buffer.from(apiKey)
  return suppliedBytes.length === keyBytes.length &&
    timingSafeEqual(suppliedBytes, keyBytes)
}

export function createAdminRouter(pool, config) {
  const router = Router()

  router.put('/products/:id/stock', async (request, response) => {
    if (!isAuthorized(request, config.adminApiKey)) {
      throw new AppError(401, 'unauthorized', 'Admin authorization is required.')
    }

    const id = Number(request.params.id)
    const input = z.object({
      stockQuantity: z.number().int().min(0).max(100000),
    }).safeParse(request.body)
    if (!Number.isSafeInteger(id) || id < 1 || !input.success) {
      throw new AppError(400, 'invalid_stock_update', 'Provide a valid product ID and stock quantity.')
    }

    const { rows: [product] } = await pool.query(
      `UPDATE products
       SET stock_quantity = $1, updated_at = NOW()
       WHERE id = $2
       RETURNING id, stock_quantity`,
      [input.data.stockQuantity, id]
    )
    if (!product) throw new AppError(404, 'product_not_found', 'Product was not found.')

    return response.json({
      id: product.id,
      stockQuantity: Number(product.stock_quantity),
    })
  })

  return router
}
