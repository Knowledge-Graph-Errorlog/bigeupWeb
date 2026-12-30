import { ApiError, api, post } from './api'

export const currentInvite = () => api<{ code: string; months: number } | undefined>('/api/v1/invites/current', {}, false)

export type Voucher = { id: number; source: 'FRIEND_SENT' | 'FRIEND_RECEIVED' | 'LANDING'; months: number; usable?: boolean }
export type Invitations = {
  code: string
  sent: number
  benefits: number
  maxBenefits: number
  landing?: { received: number; max: number }
  friendReceived?: { received: number; max: number }
  friendSent?: { received: number; max: number; left: number; waiting: number }
  friendCodeUntil: string | null
  vouchers: Voucher[]
}

type Grant = {
  kind?: 'LANDING' | 'FRIEND_RECEIVED'
  result: 'APPLIED' | 'VOUCHER' | 'AI_ONLY' | 'NONE'
  subject?: string | null
  until?: string | null
  voucherId?: number | null
}

const path = '/api/v1/invites'
export const invitations = () => api<Invitations>(path + '/me')
export const redeem = (code: string, subject?: string) =>
  post<Grant>(path + '/redeem', { code: code.trim().toUpperCase(), subject: subject || undefined })
export const claimVoucher = (id: number, subject: string) =>
  post<Grant>(path + '/vouchers/' + id + '/use', { subject })

const messages: Record<string, string> = {
  PHONE_NOT_VERIFIED: '전화번호 인증을 마친 일반 회원만 참여할 수 있어요.',
  SIGNUP_INCOMPLETE: '먼저 가입을 마쳐 주세요.',
  INVITE_NOT_FOUND: '코드를 찾을 수 없어요. 입력한 코드를 확인해 주세요.',
  INVITE_ALREADY_USED: '이미 등록한 종류의 코드이거나 사용한 이용권이에요.',
  INVITE_PHONE_USED: '이 전화번호로 이미 혜택을 받았어요.',
  INVITE_OWN_CODE: '내 초대코드는 등록할 수 없어요.',
  INVITE_TOO_LATE: '친구 코드 입력 기간이 지났어요.',
  INVITE_LIMIT: '받을 수 있는 초대 혜택을 모두 받았어요.',
  INVITE_ENDED: '기간이 끝났거나 더 이상 적용할 수 없는 코드 또는 과목이에요.',
  PASS_NOT_READY: '아직 문항이 준비되지 않은 과목이에요. 이용권은 그대로 남아 있어요.',
  PASS_ALREADY_OWNED: '이미 구매한 과목이에요. 이용권은 그대로 남아 있어요.',
  NOT_FOUND: '이용권을 찾을 수 없어요. 새로고침해 주세요.',
  INVALID_INPUT: '코드와 선택한 과목을 확인해 주세요.',
  TOO_MANY_REQUESTS: '시도 횟수가 많아요. 잠시 후 다시 시도해 주세요.',
}

export function inviteError(e: unknown) {
  return (e instanceof ApiError && Object.hasOwn(messages, e.code) && messages[e.code]) ||
    '처리 결과를 확인할 수 없어요. 새로고침해서 혜택 내역을 확인해 주세요.'
}

export function lastDay(until: string) {
  return new Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul', dateStyle: 'long' }).format(Date.parse(until) - 1)
}

export function grantText(g: Grant, voucher = false) {
  switch (g.result) {
    case 'APPLIED': return (voucher ? '선택한 교재를 열었어요.' : '교재와 AI 질문권 30개를 받았어요.') + (g.until ? ' 이용 기한은 ' + lastDay(g.until) + '까지예요.' : '')
    case 'VOUCHER': return 'AI 질문권 30개와 이용권을 받았어요. 과목을 선택하면 교재 이용이 시작돼요.'
    case 'AI_ONLY': return 'AI 질문권 30개를 받았어요. 교재 이용 기간은 바뀌지 않아요.'
    case 'NONE': return '친구 코드를 등록했어요. 혜택 한도에 도달해 추가 지급은 없어요.'
    default: return '혜택 내역을 새로고침해 확인해 주세요.'
  }
}
