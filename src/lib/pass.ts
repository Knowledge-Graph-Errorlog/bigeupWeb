// 교재 결제 API (backend docs/결제-API.md). 금액은 서버가 정한다.
import { api, post } from './api'

export type CreatedOrder = { orderId: string; orderName: string; amount: number; clientKey?: string | null; free?: boolean }

export type OrderStatus = 'READY' | 'CONFIRMING' | 'PAID' | 'PARTIAL_CANCELED' | 'CANCELED' | 'FAILED' | 'EXPIRED'

export type Order = {
  orderId: string
  productId: string
  orderName: string
  amount: number
  status: OrderStatus
  failureCode: string | null
  failureMessage: string | null
  subjects: string[]
}

export const createOrder = (productId: string) => post<CreatedOrder>('/api/v1/pass/orders', { productId })

export const convertOrder = (orderId: string) =>
  api<Order>(`/api/v1/pass/orders/${encodeURIComponent(orderId)}/convert`, { method: 'POST' })

export const confirmOrder = (orderId: string, paymentKey: string, amount: number) =>
  post<Order>(`/api/v1/pass/orders/${encodeURIComponent(orderId)}/confirm`, { paymentKey, amount })

/** 서버 과목 이름 → 화면 이름·웹 상품 */
export const SUBJECTS: { key: string; name: string; productId: string }[] = [
  { key: 'math-prob-stat', name: '확률과 통계', productId: 'prob' },
  { key: 'math-algebra', name: '대수', productId: 'algebra' },
  { key: 'math-calculus1', name: '미적분Ⅰ', productId: 'calc' },
]
export const subjectName = (key: string) => SUBJECTS.find((s) => s.key === key)?.name ?? key

export type Book = { subject: string; kind: 'TRIAL' | 'PAID'; until?: string | null; expired?: boolean }
export type Books = { subjects: string[]; books?: Book[] }
export type Price = { productId: string; price: number; listPrice: number; owned: boolean; available?: boolean; credits?: number; useUntil?: string }
export const notReady = '아직 준비 중인 교재가 포함돼 있어요. 모든 교재가 준비되면 구매할 수 있어요.'
export const availabilityUnknown = '판매 여부를 확인할 수 없어요. 잠시 후 다시 확인해 주세요.'
export const busyOrder = '다른 주문을 처리 중이에요. 중복 결제하지 말고 잠시 후 내 교재를 확인해 주세요.'
export const getPrices = () => api<Price[]>('/api/v1/pass/prices')
export const getUsage = () => api<{ left: number }>('/api/v1/ai/usage')
export const redeemFixed = (code: string) =>
  post<{ subject: string; until: string }>('/api/v1/pass/redeem', { code: code.trim().toUpperCase() })
export const getBooks = () => api<Books>('/api/v1/pass/books')

export const getOrder = (orderId: string) => api<Order>(`/api/v1/pass/orders/${encodeURIComponent(orderId)}`)
