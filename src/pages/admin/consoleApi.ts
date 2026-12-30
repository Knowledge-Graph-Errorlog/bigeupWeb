import { useEffect, useState } from 'react'
import { api, ApiError, post } from '../../lib/api'
import { adminDemo, type AdminAccess } from '../../lib/admin'

export type Day = {
  day: string
  joined: number
  active: number
  sales: number
  cost: number
  cohort: number
  retained: number
}
export type Stats = {
  current: Day[]
  previous: Day[]
  features: { name: string; count: number }[]
  average: number
  median: number
  users: number
  buyers: number
  revenuePerBuyer: number
  costPerBuyer: number
  asOf: string
  depletion?: {
    eligible: number
    exhausted: number
    medianDays: number | null
    observed: number
    converted: number
    topupReady?: boolean
  }
}
export type Member = {
  id: string
  nickname: string | null
  provider: string
  suspended: boolean
  createdAt: string
  joinedAt: string | null
  lastGrade: string | null
  grades: number
  charged: number
  paid: number
  protectedAccount: boolean
}
export type Order = {
  id: string
  memberId: string | null
  orderMemberId?: string | null
  nickname: string | null
  product: string
  amount: number
  canceled: number
  duplicate?: 0 | 1 | boolean
  status: string
  books: number
  method: string
  createdAt: string
  failure: string | null
}
export type Log = { createdAt: string; memberId: string; actor: string; reason: string; action: string; detail: string }
export type Campaign = {
  code: string
  subject?: string | null
  days?: number | null
  months?: number | null
  listed?: boolean
  maxUses: number
  uses: number
  active: boolean
  expiresAt: string
}
export type Settings = { refund: boolean; automatic: boolean; alerts: boolean; issues: string[] }
export type Person = {
  member: Member
  left: number
  books: { subject: string; kind: string; untilAt: string | null; grantId: string | null }[]
  history: Log[]
  usage: { source: string; delta: number; balance: number; createdAt: string }[]
}
export type Client = <T>(path: string, body?: unknown) => Promise<T>
export const subjects: Record<string, string> = {
  'math-prob-stat': '확률과 통계',
  'math-algebra': '대수',
  'math-calculus1': '미적분Ⅰ',
}
/** 서버의 '*'는 가입 무료체험처럼 전체 과목에 주는 이용권이다. 직접 지급할 수 있는 과목은 아니라 subjects에는 넣지 않는다. */
export const subjectName = (key: string) => (key === '*' ? '전체 과목 (가입 체험)' : (subjects[key] ?? key))
export const number = (n: number) => n.toLocaleString('ko-KR', { maximumFractionDigits: 1 })
export const cash = (micro: number) =>
  '$' + (micro / 1e6).toLocaleString('ko-KR', { minimumFractionDigits: 2, maximumFractionDigits: 4 })
export const date = (value: string | null) =>
  value
    ? new Date(/[Z+]|-\d\d:\d\d$/.test(value) ? value : value + 'Z').toLocaleString('ko-KR', {
        timeZone: 'Asia/Seoul',
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : '—'

export function client(denied: (access: AdminAccess) => void, admin: import('../../lib/admin/types').AdminApi): Client {
  return async <T>(path: string, body?: unknown) => {
    if (adminDemo() && path === 'pending-counts') {
      const { demoPending } = await import('./demo')
      const [inbox, queue] = await Promise.all([admin.threads(true), admin.reports(false)])
      return { inquiries: inbox.waitingCount, reports: queue.reports.length, lectures: demoPending() } as T
    }
    if (adminDemo()) return (await import('./demo')).demo(path, body) as T
    try {
      const url = '/api/v1/admin/' + path
      return await (body === undefined ? api<T>(url) : post<T>(url, body))
    } catch (e) {
      if (e instanceof ApiError && e.status === 403 && e.code === 'FORBIDDEN') denied('forbidden')
      throw e
    }
  }
}
export function useData<T>(request: Client, path: string, refresh = 0, interval = 0) {
  const [result, setResult] = useState<{ path: string; value?: T; error?: string }>()
  const [version, setVersion] = useState(0)
  useEffect(() => {
    let alive = true
    let timer: number
    async function load() {
      try {
        const value = await request<T>(path)
        if (alive) setResult({ path, value })
      } catch (e) {
        if (alive) setResult({ path, error: e instanceof ApiError ? e.message : '데이터를 불러오지 못했습니다.' })
      } finally {
        if (alive && interval) timer = window.setTimeout(load, interval)
      }
    }
    if (path) void load()
    return () => {
      alive = false
      window.clearTimeout(timer)
    }
  }, [request, path, refresh, version, interval])
  return {
    data: result?.path === path ? result.value : undefined,
    error: result?.path === path ? result.error : undefined,
    reload: () => setVersion((n) => n + 1),
  }
}
