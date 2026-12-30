import { api, ApiError, post, put } from '../api'
import { adminDemo, type AdminAccess } from './access'
import { createMockAdminApi } from './mock'
import type { AdminApi, ReportPage, SupportMessage, SupportThread, ThreadPage } from './types'

export { adminDemo, checkAdmin, type AdminAccess } from './access'

const root = '/api/v1/admin'
const messagesPath = (memberId: string) => `${root}/support/threads/${encodeURIComponent(memberId)}/messages`

function query(params: Record<string, string | boolean | undefined>) {
  const search = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined) search.set(key, String(value))
  }
  return search.size ? '?' + search.toString() : ''
}

export function createAdminApi(onDenied: (access: AdminAccess) => void): AdminApi {
  if (adminDemo()) return createMockAdminApi()

  // 운영자 목록에서 빠지면 열어 둔 대화와 연락처도 화면에서 내린다.
  async function checked<T>(request: Promise<T>): Promise<T> {
    try {
      return await request
    } catch (e) {
      if (e instanceof ApiError && e.status === 403) onDenied(e.code === 'SIGNUP_INCOMPLETE' ? 'signup' : 'forbidden')
      throw e
    }
  }
  return {
    setKeep: (memberId, keep) => checked(put<void>(root + '/support/threads/' + encodeURIComponent(memberId) + '/keep', { keep })),
    threads: (waiting, cursor) => checked(api<ThreadPage>(root + '/support/threads' + query({ waiting, cursor }))),
    messages: (memberId, after) => checked(api<SupportThread>(messagesPath(memberId) + query({ after }))),
    reply: (memberId, text) => checked(post<SupportMessage>(messagesPath(memberId), { text })),
    reports: (done, before) => checked(api<ReportPage>(root + '/reports' + query({ done, before }))),
    setReportDone: (id, done) => checked(put<void>(root + '/reports/' + encodeURIComponent(id) + '/done', { done })),
  }
}
