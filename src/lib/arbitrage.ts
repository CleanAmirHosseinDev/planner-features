import { tomanToRial } from './money'

export interface CommodityDef {
  symbol: string
  name: string
  unit: string
  // reference price in toman at a base date (for historical calc before live data exists)
  basePriceToman?: number
  baseDateISO?: string
}

export interface ArbitrageInput {
  // purchase: what user actually bought
  purchasedItem: string
  purchaseDateISO: string
  purchasePriceToman: number
  // comparison: commodity that could have been bought instead
  commodity: CommodityDef
  commodityPriceAtPurchaseToman: number
  commodityPriceNowToman: number
}

export interface ArbitrageResult {
  purchasedItem: string
  purchasePrice: number // rial
  // commodity value if bought at purchase date, worth now
  commodityValueNow: number // rial
  gainIfCommodity: number // rial
  gainPct: number
  // purchased item assumed to have lost value (depreciation optional)
  purchasedValueNow: number // rial (default: 0 for consumables, or user-provided)
  netComparison: number
  winner: string
}

// Core: if I had bought X commodity instead of the item, what would I have?
export function arbitrage(inp: ArbitrageInput, purchasedValueNowToman = 0): ArbitrageResult {
  const purchasePrice = tomanToRial(inp.purchasePriceToman)
  // how much commodity could be bought with the purchase price
  const qty = inp.purchasePriceToman / inp.commodityPriceAtPurchaseToman
  const commodityValueNow = tomanToRial(Math.round(qty * inp.commodityPriceNowToman))
  const gainIfCommodity = commodityValueNow - purchasePrice
  const gainPct = purchasePrice > 0 ? Math.round((gainIfCommodity / purchasePrice) * 100) : 0
  const purchasedValueNow = tomanToRial(purchasedValueNowToman)
  const netComparison = commodityValueNow - purchasedValueNow
  return {
    purchasedItem: inp.purchasedItem,
    purchasePrice,
    commodityValueNow,
    gainIfCommodity,
    gainPct,
    purchasedValueNow,
    netComparison,
    winner: netComparison >= 0 ? inp.commodity.name : inp.purchasedItem
  }
}

// Multi-commodity comparison: same budget, which commodity gave best return
export function compareCommodities(
  purchasePriceToman: number,
  pricesAt: Record<string, number>, // symbol -> toman at purchase
  pricesNow: Record<string, number> // symbol -> toman now
): { symbol: string; valueNow: number; gainPct: number }[] {
  return Object.keys(pricesAt).map(sym => {
    const qty = purchasePriceToman / pricesAt[sym]
    const valueNow = Math.round(qty * pricesNow[sym])
    const gainPct = Math.round(((valueNow - purchasePriceToman) / purchasePriceToman) * 100)
    return { symbol: sym, valueNow, gainPct }
  })
}
