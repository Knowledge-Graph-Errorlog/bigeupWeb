import type { Product } from './products'

// 2026-12-29 수학패스 규정. 표시 및 주문 전 대조용. 실제 지급, 전환 및 환불 산정은 서버에서 처리한다.
export const catalog = {
  single: { price: 18900, questions: 100 },
  pass: { price: 29900, questions: 200 },
  topups: [{ amount: 30, price: 1900 }, { amount: 100, price: 5900 }, { amount: 300, price: 15900 }],
}
export const refundSummary = '이용 기간 중 구매한 교재를 정식 열람하기 전이라면 결제일과 관계없이 전액 환불할 수 있어요. 패스는 포함된 전 교재, 전환은 추가된 교재의 열람 여부를 확인해요.'
export const upgradeSummary = '패스 가격에서 포함된 보유 단권의 실결제액을 빼요. 차액이 0원 이하면 무료 전환되며 초과액 환급과 질문권 추가 지급은 없어요.'
export const topupNotice = 'AI 질문권 추가 구매 시 실제 제공량과 결제 금액은 앱의 스토어 구매 화면에서 확인해 주세요.'
export const priceMismatch = '상품 가격이 변경 중이에요. 결제를 진행하지 않았어요. 잠시 후 다시 확인해 주세요.'

export function matchesCatalog(product: Product, row?: { listPrice: number; price: number }) {
  return !!row && row.listPrice === product.price && Number.isSafeInteger(row.price) &&
    row.price >= 0 && row.price <= row.listPrice && (product.kind === 'pass' || row.price === product.price)
}
