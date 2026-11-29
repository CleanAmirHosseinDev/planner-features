import { seedLoans, seedTransactions, seedGoals, seedAssets, seedProducts } from './data/seed'
import { initDB, updateDB } from './store'

// Run once on first launch: if db empty, populate with seed.
export async function ensureSeed(): Promise<void> {
  const db = await initDB()
  if ((db.loans as unknown[]).length > 0) return
  updateDB({
    loans: seedLoans(),
    transactions: seedTransactions(),
    goals: seedGoals(),
    assets: seedAssets(),
    products: seedProducts()
  })
}
