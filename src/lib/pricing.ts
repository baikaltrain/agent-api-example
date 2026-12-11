import {
  PriceCategory,
  SeatCategory,
  type Price,
  type PublicTour,
  type RoundData,
  type Service,
  type Wagon,
  type WagonPlanItem,
} from '@baikaltrain/agent-api'

export const SEAT_CATEGORY_LABELS: Record<SeatCategory, string> = {
  [SeatCategory.Adult]: 'Взрослый',
  [SeatCategory.Child]: 'Детский',
  [SeatCategory.Pensioner]: 'Пенсионер',
  [SeatCategory.Oversea]: 'Иностранный гражданин',
  [SeatCategory.All]: 'Единый тариф',
}

const SEAT_TO_PRICE_CATEGORY: Partial<Record<SeatCategory, PriceCategory>> = {
  [SeatCategory.Adult]: PriceCategory.Adult,
  [SeatCategory.Child]: PriceCategory.Child,
  [SeatCategory.Pensioner]: PriceCategory.Pensioner,
  [SeatCategory.Oversea]: PriceCategory.Oversea,
}

export interface CategoryPriceOption {
  category: SeatCategory
  label: string
  price: number
}

function findPriceInRound(
  prices: Price[],
  category: SeatCategory,
  wagonClass?: string,
  seatType?: string,
): number | null {
  if (category === SeatCategory.All) {
    const exact = prices.find(
      (p) =>
        (!wagonClass || p.wagonClass === wagonClass) &&
        (!seatType || p.seatType === seatType),
    )
    return exact?.price ?? prices[0]?.price ?? null
  }

  const priceCat = SEAT_TO_PRICE_CATEGORY[category]
  if (!priceCat) return null

  const exact = prices.find(
    (p) =>
      p.category === priceCat &&
      (!wagonClass || p.wagonClass === wagonClass) &&
      (!seatType || p.seatType === seatType),
  )
  if (exact) return exact.price

  // Fallback by category only (useful for noSeats: true rounds)
  if (!wagonClass && !seatType) {
    const byCat = prices.find((p) => p.category === priceCat)
    return byCat?.price ?? null
  }

  return null
}

/**
 * Resolve base seat price according to BaikalTrain docs:
 * - For seated rounds (`noSeats: false`): use item.priceAdult/Child/Oversea/All,
 *   fallback to `round.prices`, and ALWAYS use `round.prices` for `pens` (no `pricePens` on WagonPlanItem).
 * - For `noSeats: true` rounds: use `round.prices` by PriceCategory.
 */
export function getSeatBasePrice(params: {
  round: RoundData
  category: SeatCategory
  wagon?: Wagon | null
  item?: WagonPlanItem | null
}): number | null {
  const { round, category, wagon, item } = params

  if (round.noSeats) {
    return findPriceInRound(round.prices, category)
  }

  if (item) {
    if (category === SeatCategory.Adult && item.priceAdult != null) {
      return item.priceAdultPromo ?? item.priceAdult
    }
    if (category === SeatCategory.Child && item.priceChild != null) {
      return item.priceChildPromo ?? item.priceChild
    }
    if (category === SeatCategory.Oversea && item.priceOversea != null) {
      return item.priceOverseaPromo ?? item.priceOversea
    }
    if (category === SeatCategory.All && item.priceAll != null) {
      return item.priceAllPromo ?? item.priceAll
    }
  }

  // `pens` has no `pricePens` field on WagonPlanItem — always look up in round.prices
  return findPriceInRound(
    round.prices,
    category,
    wagon?.wagonClass,
    item?.seatType,
  )
}

/**
 * Returns all valid SeatCategory options with their resolved prices
 * for a specific seat (when noSeats: false) or for the round (when noSeats: true).
 */
export function getAvailableCategories(params: {
  round: RoundData
  wagon?: Wagon | null
  item?: WagonPlanItem | null
}): CategoryPriceOption[] {
  const { round, wagon, item } = params
  const ordered: SeatCategory[] = [
    SeatCategory.Adult,
    SeatCategory.Child,
    SeatCategory.Pensioner,
    SeatCategory.Oversea,
    SeatCategory.All,
  ]

  const options: CategoryPriceOption[] = []

  for (const category of ordered) {
    if (category === SeatCategory.All) {
      // Only include 'all' if seat explicitly has priceAll or if no other categories exist
      if (!round.noSeats && item && item.priceAll == null) continue
      if (round.noSeats && options.length > 0) continue
    }

    const price = getSeatBasePrice({ round, category, wagon, item })
    if (price != null && price > 0) {
      options.push({
        category,
        label: SEAT_CATEGORY_LABELS[category],
        price,
      })
    }
  }

  return options
}

export interface PassengerPriceBreakdown {
  basePrice: number
  servicesSum: number
  busSum: number
  total: number
}

/**
 * Exact passenger price formula documented at https://docs.baikaltrain.ru/guides/booking-flow/
 * seatSum = basePrice + sum(Service.price) + (round.busShip && needBus ? tour.busPrice : 0)
 */
export function calculatePassengerPrice(params: {
  round: RoundData
  tour: PublicTour | null
  category: SeatCategory
  wagon?: Wagon | null
  item?: WagonPlanItem | null
  needBus: boolean
  serviceNoms: string[]
}): PassengerPriceBreakdown {
  const { round, tour, category, wagon, item, needBus, serviceNoms } = params

  const basePrice = getSeatBasePrice({ round, category, wagon, item }) ?? 0

  const serviceByNom = new Map<string, Service>(round.services.map((s) => [s.nom, s]))
  const servicesSum = serviceNoms.reduce((acc, nom) => {
    const svc = serviceByNom.get(nom)
    return acc + (svc ? svc.price : 0)
  }, 0)

  const busPrice = tour?.busPrice ?? 0
  const busSum = round.busShip && needBus ? busPrice : 0

  return {
    basePrice,
    servicesSum,
    busSum,
    total: basePrice + servicesSum + busSum,
  }
}

export function formatRub(amount: number): string {
  return `${new Intl.NumberFormat('ru-RU').format(amount)} ₽`
}
