import { refundSummary, topupNotice } from './sales'
import { SHOW_AI_TOPUP, USE_PERIOD } from './company'

// 랜딩 카피 4판 '자주 묻는 질문'
export const FAQS = [
  {
    q: '어떤 기기에서 쓸 수 있나요?',
    a: '펜을 쓸 수 있는 iPad와 갤럭시 탭에서 쓸 수 있어요. 휴대폰과 PC에서는 쓸 수 없어요.',
  },
  {
    q: '결제하고 나면 어떻게 시작하나요?',
    a: '태블릿에 기출비급 앱을 설치하고, 결제한 계정으로 로그인하면 바로 풀 수 있어요.',
  },
  { q: '언제까지 쓸 수 있나요?', a: `${USE_PERIOD} 쓸 수 있어요.` },
  {
    q: '환불할 수 있나요?',
    a: refundSummary + ' 자세한 내용은 환불·배송 정책을 봐 주세요.',
  },
  // 앱 안 추가 사용량 안내 (SHOW_AI_TOPUP: 토스 심사 동안 숨김)
  ...(SHOW_AI_TOPUP
    ? [
        {
          q: 'AI 선생님 질문을 다 쓰면 어떻게 하나요?',
          a: topupNotice,
        },
      ]
    : []),
]
