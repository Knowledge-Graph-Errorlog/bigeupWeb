// 개발 서버 주소가 없는 로컬 시연에만 쓰는 메모리 데이터.
import type { Campaign, Day, Log, Person, Stats } from './consoleApi'
import type { Lecture } from './lecturePreview'
import { findProduct } from '../../data/products'
const pass = findProduct('pass-3')!
const single = findProduct('prob')!
const productFor = (index: number) => index % 2 ? single : pass
const now = () => new Date().toISOString()
const day = (ago: number) => new Date(Date.now() + 32400000 - ago * 86400000).toISOString().slice(0, 10)
const logs: Log[] = []
const people: Person[] = ['재수생123', '수학좋아', '고3화이팅', '확통만점', '한걸음', '미적분연습'].map((nickname, i) => ({
  member: {
    id: String(101 + i),
    nickname,
    provider: ['GOOGLE', 'KAKAO', 'APPLE'][i % 3],
    createdAt: now(),
    joinedAt: now(),
    lastGrade: now(),
    suspended: false,
    grades: 421 - i * 63,
    paid: productFor(i).price,
    charged: 155 - i * 17,
    protectedAccount: false,
  },
  left: 345 + i * 17,
  books: productFor(i).subjects.map((subject) => ({
    subject: subject === 'prob' ? 'math-prob-stat' : subject === 'calc' ? 'math-calculus1' : 'math-algebra',
    kind: 'PAID', untilAt: null, grantId: null,
  })),
  history: [],
  usage: [],
}))
// 가입 무료체험은 전체 과목('*')으로 온다
people[1].books.push({ subject: '*', kind: 'TRIAL', untilAt: new Date(Date.now() + 7 * 86400000).toISOString(), grantId: '1' })
const orders = people.map(({ member: m }, i) => ({
  id: 'BG-202612-' + m.id,
  product: productFor(i).name,
  amount: m.paid,
  memberId: m.id,
  nickname: m.nickname,
  createdAt: now(),
  canceled: 0,
  books: productFor(i).subjects.length,
  status: 'PAID',
  method: '카드',
}))
const campaigns: Campaign[] = []
function stats(n: number): Stats {
  function series(offset: number): Day[] {
    return Array.from({ length: n }, (_, i) => {
      const t = n - 1 - i + offset
      const active = [482, 419, 465, 372, 323, 357, 284, 310, 361, 283, 217, 295, 236, 201][t % 14]
      return {
        day: day(t),
        active,
        joined: Math.floor(active / 8),
        sales: Math.floor(active / 23) * pass.price,
        cost: active * 159220,
        cohort: 100,
        retained: Math.floor(active / 9),
      }
    })
  }
  return {
    current: series(0),
    previous: series(n),
    average: 14.2,
    median: 9,
    users: 735,
    buyers: 182,
    revenuePerBuyer: 23600,
    costPerBuyer: 3420150,
    asOf: now(),
    features: ['풀이 점검', '풀이 질문', '해설 질문', '개념 질문'].map((name, i) => ({
      name,
      count: [530, 345, 189, 87][i] * n,
    })),
    depletion: { eligible: 172, exhausted: 58, medianDays: 17, observed: 42, converted: 12, topupReady: true },
  }
}
const lectures: Lecture[] = [
  ['C0126', 'concept', '같은 것이 있는 순열', 183000, true],
  ['2022-수능-홀수형-확률과 통계-26', 'problem', '2022학년도 수능 26번 문제 읽기', 74000, true],
  ['2022-수능-홀수형-확률과 통계-26', 'solution', '2022학년도 수능 26번 해설', 241000, false],
].map(([contentId, kind, title, lengthMs, checkOk], i) => ({
  id: String(i + 1),
  contentId,
  kind,
  title,
  lengthMs,
  checkOk,
  bundle: String(i + 1).repeat(20),
  createdAt: now(),
  status: 'PENDING',
  decidedAt: null,
  reason: null,
  replaced: false,
})) as Lecture[]
let deployedAt: string | null = null
export const demoPending = () => lectures.filter((x) => x.status === 'PENDING').length
function demoLectures(id: string | undefined, status: string | null, body: unknown) {
  if (id === 'deploy')
    return { enabled: true, waiting: false, error: null, startedAt: deployedAt, runStatus: deployedAt && 'success', runUrl: null }
  if (!id) return { items: lectures.filter((x) => x.status === status), more: false, stale: false }
  const review = lectures.find((x) => x.id === id)!
  if (body) {
    const d = body as Pick<Lecture, 'status' | 'reason'>
    if (d.status === 'APPROVED' || review.status === 'APPROVED') deployedAt = now()
    Object.assign(review, { status: d.status, reason: d.reason, decidedAt: now() })
    return undefined
  }
  const beats = [{ id: 'a1', caption: '시연용 자막입니다. 음성은 없습니다.' }]
  return structuredClone({ review, script: { beats }, visuals: null, check: null, clips: [{ id: 'a1', url: '', ms: 1000 }] })
}
export function demo(path: string, body?: unknown) {
  const [url, query] = path.split('?'),
    parts = url.split('/'),
    p = new URLSearchParams(query)
  const q = p.get('q') || '',
    n = Number(p.get('days') || 7)
  if (parts[0] === 'lectures') return demoLectures(parts[1], p.get('status'), body)
  if (url === 'dashboard') return stats(n)
  if (url === 'content/rankings') {
    const list = ['수능 28번', '6월 모의평가 21번', '수능 30번', '9월 모의평가 19번', '수능 24번'].map((title, i) => ({
      title: '2026학년도 ' + title,
      id: 'J0' + (42 - i),
      count: (12 - i * 2) * n,
    }))
    return { questions: list, reports: list.slice(1).map((x) => ({ ...x, count: Math.ceil(x.count / 9) })) }
  }
  if (url === 'members')
    return {
      items: people
        .map((x) => x.member)
        .filter((m) => m.nickname?.includes(q) || m.id === q || orders.some((o) => o.id === q && o.memberId === m.id)),
      more: false,
    }
  if (url === 'orders')
    return { items: orders.filter((o) => o.id.includes(q) || o.nickname?.includes(q) || o.memberId === q), more: false }
  if (parts[0] === 'orders')
    return { order: orders.find((o) => o.id === parts[1]), events: [{ event: 'STATUS_PAID', createdAt: now() }] }
  if (parts[0] === 'members') {
    const person = people.find((x) => x.member.id === parts[1])!
    if (body) {
      const a = body as { amount: number; subject: string; grantId: string; action: string; reason: string }
      if (a.action === 'CREDIT') person.left += a.amount
      if (a.action === 'BOOK')
        person.books.push({
          subject: a.subject,
          kind: 'TRIAL',
          untilAt: new Date(Date.now() + a.amount * 86400000).toISOString(),
          grantId: String(Date.now()),
        })
      if (a.action === 'REVOKE_BOOK') person.books = person.books.filter((b) => b.grantId !== a.grantId)
      if (a.action === 'SUSPEND' || a.action === 'RESUME') person.member.suspended = a.action === 'SUSPEND'
      const log = {
        memberId: parts[1],
        actor: '1',
        action: a.action,
        reason: a.reason,
        detail: String(a.amount || ''),
        createdAt: now(),
      }
      logs.unshift(log)
      person.history.unshift(log)
    }
    return structuredClone(person)
  }
  if (parts[0] === 'campaigns') {
    if (parts[2] === 'stop') campaigns.find((c) => c.code === parts[1])!.active = false
    else if (body) {
      const c = body as Campaign & { validDays: number; deadline?: string }
      if (campaigns.some((v) => v.code === c.code)) throw new Error('이미 등록한 코드입니다.')
      campaigns.unshift({
        ...c,
        active: true,
        uses: 0,
        expiresAt: c.deadline
          ? new Date(new Date(c.deadline + 'T00:00:00+09:00').getTime() + 86400000).toISOString()
          : new Date(Date.now() + c.validDays * 86400000).toISOString(),
      })
    }
    return structuredClone(campaigns)
  }
  if (parts[0] === 'reports')
    return {
      title: '확률과 통계 · 예시 문항',
      body: '주사위 두 개를 던질 때 눈의 합이 7일 확률을 구하시오.',
      answer: '$1/6$',
      solution: '전체 36가지 중 합이 7이 되는 경우는 6가지이다.',
      edition: '시연',
      figures: [],
    }
  if (url === 'settings') return { refund: false, automatic: false, alerts: false, issues: [] }
  if (url === 'actions') return logs
  throw new Error('해당 시연 항목이 없습니다.')
}
