import {
  ApiErrorResponseSchema,
  BookingsQuerySchema,
  DocsRequestSchema,
  PublicPrebookingSchema,
  PublicToursResponseSchema,
  ResultCode,
  type ApiErrorCode,
  type BackendResponse,
  type BookingInfo,
  type BookingsQueryRequest,
  type DocsRequest,
  type GetAllBookingsResponse,
  type GetBookingResponse,
  type GetDocsResponse,
  type PrebookingResponse,
  type PublicPrebookingRequest,
  type PublicTour,
  type RoundData,
} from '@baikaltrain/agent-api'

if (typeof window !== 'undefined') {
  throw new Error('baikaltrain.ts must only be imported on the server')
}

export class BaikalTrainApiError extends Error {
  public readonly status: number
  public readonly code: ApiErrorCode | 'business_error' | 'unexpected_error'
  public readonly details?: unknown[]

  constructor(
    message: string,
    status: number,
    code: ApiErrorCode | 'business_error' | 'unexpected_error',
    details?: unknown[],
  ) {
    super(message)
    this.name = 'BaikalTrainApiError'
    this.status = status
    this.code = code
    this.details = details
  }
}

function getApiConfig() {
  const baseUrl = (
    process.env.BAIKALTRAIN_API_URL || 'https://sandbox.baikaltrain.ru/api/v1'
  ).replace(/\/+$/, '')
  const apiKey = process.env.BAIKALTRAIN_API_KEY || 'sandbox'
  return { baseUrl, apiKey }
}

async function rawRequest<T>(path: string, init?: RequestInit): Promise<T> {
  const { baseUrl, apiKey } = getApiConfig()
  const headers = new Headers(init?.headers)
  headers.set('Authorization', `Bearer ${apiKey}`)
  if (init?.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json')
  }

  let res: Response
  try {
    res = await fetch(`${baseUrl}${path}`, {
      ...init,
      headers,
      cache: 'no-store',
    })
  } catch (err) {
    throw new BaikalTrainApiError(
      `Не удалось связаться с API BaikalTrain: ${err instanceof Error ? err.message : String(err)}`,
      502,
      'backend_unavailable',
    )
  }

  const text = await res.text()
  let payload: unknown
  try {
    payload = text ? JSON.parse(text) : null
  } catch {
    throw new BaikalTrainApiError(
      `API вернул не-JSON ответ (HTTP ${res.status})`,
      res.ok ? 502 : res.status,
      'backend_unavailable',
    )
  }

  // Level 1: Proxy HTTP error (4xx/5xx)
  if (!res.ok) {
    const parsed = ApiErrorResponseSchema.safeParse(payload)
    if (parsed.success) {
      throw new BaikalTrainApiError(
        parsed.data.error.message,
        res.status,
        parsed.data.error.code,
        parsed.data.error.details,
      )
    }
    throw new BaikalTrainApiError(`Ошибка HTTP ${res.status}`, res.status, 'unexpected_error')
  }

  return payload as T
}

function assertBackendOk<T extends BackendResponse>(
  payload: T,
): Extract<T, { result: 0 }> {
  if (payload && typeof payload === 'object' && 'result' in payload) {
    if (payload.result === ResultCode.Error) {
      throw new BaikalTrainApiError(
        payload.message || 'Операция отклонена системой бронирования (1С)',
        422,
        'business_error',
      )
    }
  }
  return payload as Extract<T, { result: 0 }>
}

export async function getTours(): Promise<PublicTour[]> {
  const raw = await rawRequest<unknown>('/tours', { method: 'GET' })
  const parsed = PublicToursResponseSchema.parse(raw)
  return parsed.data
}

export async function getRound(roundCode: string): Promise<RoundData> {
  const raw = await rawRequest<RoundData | BackendResponse>(
    `/rounds/${encodeURIComponent(roundCode)}`,
    { method: 'GET' },
  )
  // GET /rounds/{round} returns RoundData on success, or { result: 400, message } with HTTP 200 if not found
  if (raw && typeof raw === 'object' && 'result' in raw && raw.result === ResultCode.Error) {
    throw new BaikalTrainApiError(
      raw.message || `Рейс ${roundCode} не найден`,
      404,
      'business_error',
    )
  }
  return raw as RoundData
}

export async function createOrUpdatePrebooking(
  input: PublicPrebookingRequest,
): Promise<BookingInfo> {
  const validated = PublicPrebookingSchema.parse(input)
  const raw = await rawRequest<PrebookingResponse>('/bookings', {
    method: 'POST',
    body: JSON.stringify(validated),
  })
  const ok = assertBackendOk(raw)
  return ok.bookInfo
}

export async function queryBookings(
  input: BookingsQueryRequest = {},
): Promise<BookingInfo[]> {
  const validated = BookingsQuerySchema.parse(input)
  const raw = await rawRequest<GetAllBookingsResponse>('/bookings/query', {
    method: 'POST',
    body: JSON.stringify(validated),
  })
  const ok = assertBackendOk(raw)
  return ok.booksInfo
}

export async function getBooking(bookId: string): Promise<BookingInfo> {
  const raw = await rawRequest<GetBookingResponse>(
    `/bookings/${encodeURIComponent(bookId)}`,
    { method: 'GET' },
  )
  const ok = assertBackendOk(raw)
  return ok.bookInfo
}

export async function confirmBooking(bookId: string): Promise<BookingInfo> {
  const raw = await rawRequest<GetBookingResponse>(
    `/bookings/${encodeURIComponent(bookId)}/confirm`,
    { method: 'POST' },
  )
  const ok = assertBackendOk(raw)
  return ok.bookInfo
}

export async function cancelBooking(bookId: string): Promise<BookingInfo> {
  const raw = await rawRequest<GetBookingResponse>(
    `/bookings/${encodeURIComponent(bookId)}/cancel`,
    { method: 'POST' },
  )
  const ok = assertBackendOk(raw)
  return ok.bookInfo
}

export async function getBookingDocs(
  bookId: string,
  input: DocsRequest,
): Promise<Extract<GetDocsResponse, { result: 0 }>> {
  const validated = DocsRequestSchema.parse(input)
  const raw = await rawRequest<GetDocsResponse>(
    `/bookings/${encodeURIComponent(bookId)}/docs`,
    {
      method: 'POST',
      body: JSON.stringify(validated),
    },
  )
  return assertBackendOk(raw)
}
