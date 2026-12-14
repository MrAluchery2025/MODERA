import { Router } from 'express'

const mapProduct = (row) => ({
  id: row.id,
  name: row.name,
  category: row.category,
  price: Number(row.price_kes),
  tag: row.tag,
  image: row.image,
  description: row.description,
  details: row.details,
  stockQuantity: Number(row.stock_quantity),
})

export function createProductsRouter(pool) {
  const router = Router()

  router.get('/', async (_request, response) => {
    const { rows } = await pool.query(
      `SELECT id, name, category, price_kes, tag, image, description,
              details, stock_quantity
       FROM products
       WHERE is_active = TRUE
       ORDER BY id`
    )
    response.json({ products: rows.map(mapProduct) })
  })

  router.get('/:id', async (request, response) => {
    const id = Number(request.params.id)
    if (!Number.isSafeInteger(id) || id < 1) {
      return response.status(400).json({ error: { code: 'invalid_product_id', message: 'Product ID is invalid.' } })
    }

    const { rows: [product] } = await pool.query(
      `SELECT id, name, category, price_kes, tag, image, description,
              details, stock_quantity
       FROM products
       WHERE id = $1 AND is_active = TRUE`,
      [id]
    )
    if (!product) {
      return response.status(404).json({ error: { code: 'product_not_found', message: 'This product is no longer available.' } })
    }

    return response.json({ product: mapProduct(product) })
  })

  return router
}
