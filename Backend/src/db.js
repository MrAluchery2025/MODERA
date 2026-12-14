import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import pg from 'pg'
import { config } from './config.js'

const { Pool } = pg

export const pool = new Pool({
  connectionString: config.databaseUrl,
  ssl: process.env.PGSSLMODE === 'require' ? { rejectUnauthorized: true } : undefined,
  max: 10,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 5000,
})

export async function initializeDatabase() {
  const schemaPath = new URL('../db/schema.sql', import.meta.url)
  const schema = await readFile(fileURLToPath(schemaPath), 'utf8')
  await pool.query(schema)

  const { default: products } = await import('../../Frontend/src/data/products.js')
  const client = await pool.connect()

  try {
    await client.query('BEGIN')
    for (const product of products) {
      await client.query(
        `INSERT INTO products
          (id, name, category, price_kes, tag, image, description, details)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         ON CONFLICT (id) DO NOTHING`,
        [
          product.id,
          product.name,
          product.category,
          product.price,
          product.tag || '',
          product.image,
          product.description,
          JSON.stringify(product.details),
        ]
      )
    }
    await client.query('COMMIT')
  } catch (error) {
    await client.query('ROLLBACK')
    throw error
  } finally {
    client.release()
  }
}
