// 시연용 관리자 데이터. 서버 주소가 없는 환경에서만 쓴다 — 모두 지어낸 것이고 이 탭의 메모리에만 있다 (새로 고치면 처음으로).
import { orderThreads, waitingSince } from './rules'
import type { AdminApi, Report, SupportMessage, SupportThread } from './types'

const MIN = 60_000
const HOUR = 60 * MIN

function seed(now: number): { threads: SupportThread[]; reports: Report[] } {
  let n = 0
  const msg = (from: SupportMessage['from'], text: string, at: number): SupportMessage => ({ id: `m${++n}`, from, text, at })
  const closed = '지금은 운영 시간이 아니에요. 운영 시간(평일 09:00~18:00)이 되면 차례대로 답해 드릴게요.'
  const threads: SupportThread[] = [
    {
      memberId: 'demo-1',
      nickname: '재수생123',
      contact: { name: '시연 학생 1', phone: '01000000001', email: 'student1@example.com' },
      messages: [msg('STUDENT', '교재를 결제했는데 앱에서 확률과 통계가 안 열려요.', now - 14 * HOUR), msg('SYSTEM', closed, now - 14 * HOUR + 1000)],
    },
    {
      memberId: 'demo-2',
      nickname: '수학좋아',
      contact: { name: '시연 학생 2', phone: '01000000002', email: 'student2@example.com' },
      messages: [
        msg('STUDENT', '갤럭시 탭에서 펜으로 쓰면 글씨가 조금 늦게 따라와요.', now - 11 * HOUR),
        msg('SYSTEM', closed, now - 11 * HOUR + 1000),
        msg('STUDENT', '기종은 탭 S9 FE 예요.', now - 11 * HOUR + 2 * MIN),
      ],
    },
    {
      memberId: 'demo-3',
      nickname: '고3화이팅',
      contact: null,
      messages: [msg('STUDENT', 'AI 선생님 남은 횟수는 언제 다시 채워지나요?', now - 6 * MIN)],
    },
    {
      memberId: 'demo-4',
      nickname: '확통만점',
      contact: null,
      messages: [
        msg('STUDENT', '환불은 어떻게 하나요?', now - 26 * HOUR),
        msg('STAFF', '안녕하세요, 기출비급입니다. 결제 후 7일 안이고 교재를 열지 않으셨다면 전액 환불돼요. 웹 내 정보에서 신청하실 수 있어요.', now - 25 * HOUR),
        msg('STUDENT', '감사합니다!', now - 25 * HOUR + 3 * MIN),
        msg('STAFF', '더 궁금한 점이 있으면 편하게 남겨 주세요.', now - 25 * HOUR + 5 * MIN),
      ],
    },
  ]
  const report = (id: number, ago: number, r: Omit<Report, 'memberId' | 'id' | 'at' | 'contentEdition' | 'appVersion' | 'platform' | 'done'> & Partial<Pick<Report, 'platform' | 'done'>>): Report => ({
    memberId: `demo${id}`,
    id: `r${id}`,
    at: now - ago,
    contentEdition: 'c8278bb',
    appVersion: '0.1.0',
    platform: 'ios',
    done: false,
    ...r,
  })
  const reports: Report[] = [
    report(1, 40 * MIN, { nickname: '재수생123', target: 'PROBLEM', targetId: '2027-6월-공통선택-확률과 통계-27', screen: 'SOLVE', reasons: ['FIGURE'], text: '그림 오른쪽이 잘려서 보기가 안 보여요' }),
    report(2, 3 * HOUR, { nickname: '수학좋아', target: 'PROBLEM', targetId: '2025-수능-홀수-확률과 통계-28', screen: 'EXPLANATION', reasons: ['EXPLANATION', 'TEXT'], text: '해설 둘째 줄 수식이 네모로 보여요', platform: 'android' }),
    report(3, 5 * HOUR, { nickname: '고3화이팅', target: 'PROBLEM', targetId: '2027-6월-공통선택-확률과 통계-27', screen: 'SOLVE', reasons: ['FIGURE'], text: '' }),
    report(4, 20 * HOUR, { nickname: '확통만점', target: 'CONCEPT', targetId: 'C0148', screen: 'CONCEPT', reasons: ['CONTENT'], text: '조건부확률 정의에서 분모가 P(A)인데 예시는 P(B)로 나눠요' }),
    report(5, 30 * HOUR, { nickname: '재수생123', target: 'PROBLEM', targetId: '2026-수능-홀수-확률과 통계-30', screen: 'RECORD', reasons: ['OTHER'], text: '지난 회차 필기가 한 줄 밀려 보여요', done: true }),
  ]
  return { threads, reports }
}

/** 시연용 관리자 API (메모리). 살짝 늦게 답해서 불러오는 모습도 보이게 */
export function createMockAdminApi(now: number = Date.now()): AdminApi {
  const db = seed(now)
  const wait = <T>(v: T) => new Promise<T>((r) => setTimeout(() => r(v), 120))
  const copy = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T
  let n = 0
  return {
    threads(waiting) {
      const all = orderThreads(db.threads).map((t) => {
        const last = t.messages.filter((m) => m.from !== 'SYSTEM').at(-1)!
        const since = waitingSince(t)
        return {
          memberId: t.memberId, nickname: t.nickname, hasContact: !!t.contact,
          lastText: last.text.slice(0, 100), lastFrom: last.from, lastAt: last.at,
          waiting: since !== null, waitingSince: since,
        }
      })
      const threads = waiting === undefined ? all.sort((a, b) => b.lastAt - a.lastAt) : all.filter((t) => t.waiting === waiting)
      return wait({ threads, waitingCount: all.filter((t) => t.waiting).length, next: null })
    },
    messages(memberId, after) {
      const t = db.threads.find((x) => x.memberId === memberId)
      if (!t) return Promise.reject(new Error('NOT_FOUND'))
      const start = after ? t.messages.findIndex((m) => m.id === after) + 1 : 0
      return wait(copy({ ...t, messages: t.messages.slice(start) }))
    },
    reply(memberId, text) {
      const t = db.threads.find((x) => x.memberId === memberId)
      if (!t) return Promise.reject(new Error('NOT_FOUND'))
      const m: SupportMessage = { id: `reply${++n}`, from: 'STAFF', text, at: Date.now() }
      t.messages.push(m)
      return wait(copy(m))
    },
    reports: (done) => wait({ reports: copy(db.reports.filter((r) => done === undefined || r.done === done)), next: null }),
    setReportDone(id, done) {
      const r = db.reports.find((x) => x.id === id)
      if (r) r.done = done
      return wait(undefined)
    },
  }
}
