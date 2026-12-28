// 백엔드 호출. 출입증(30분)·재발급권(30일)은 이 브라우저에만 둔다 (backend docs/로그인-API.md).
// 출입증이 끝나면(401 TOKEN_EXPIRED) 한 번 조용히 재발급하고 다시 부른다.

export const API_BASE = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/$/, '')
export const hasServer = () => API_BASE !== ''

/** 서버 에러 (ProblemDetail + code). 화면은 문구가 아니라 code로 나눈다 */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message)
  }
}

export type Tokens = { accessToken: string; refreshToken: string }

const KEY = 'bigeup-web-tokens'
const listeners = new Set<() => void>()

function read(): Tokens | null {
  try {
    const raw = localStorage.getItem(KEY)
    return raw ? (JSON.parse(raw) as Tokens) : null
  } catch {
    return null
  }
}

let current: Tokens | null = read()

export const tokens = {
  get: () => current,
  set(t: Tokens | null) {
    current = t
    try {
      if (t) localStorage.setItem(KEY, JSON.stringify(t))
      else localStorage.removeItem(KEY)
    } catch {
      // 저장이 막힌 브라우저(사생활 보호 모드)면 이 탭에서만 로그인 유지
    }
    listeners.forEach((l) => l())
  },
  subscribe(l: () => void) {
    listeners.add(l)
    return () => listeners.delete(l)
  },
}

async function raw(path: string, init: RequestInit, auth: boolean): Promise<Response> {
  const headers: Record<string, string> = { Accept: 'application/json' }
  if (init.body) headers['Content-Type'] = 'application/json'
  const t = tokens.get()
  if (auth && t) headers.Authorization = `Bearer ${t.accessToken}`
  return fetch(`${API_BASE}${path}`, { ...init, headers })
}

async function toError(res: Response): Promise<ApiError> {
  try {
    const body = await res.json()
    return new ApiError(res.status, body.code ?? 'UNKNOWN', body.detail ?? body.title ?? '요청에 실패했어요.')
  } catch {
    return new ApiError(res.status, 'UNKNOWN', '요청에 실패했어요.')
  }
}

/** ok: 새 출입증 받음 · rejected: 서버가 거절(다시 로그인) · error: 네트워크·서버 장애(로그인은 유지) */
type RefreshResult = 'ok' | 'rejected' | 'error'
let refreshing: Promise<RefreshResult> | null = null

/** 재발급. 동시에 여러 요청이 401을 받아도 한 번만 */
function refresh(): Promise<RefreshResult> {
  const t = tokens.get()
  if (!t) return Promise.resolve('rejected')
  refreshing ??= raw('/api/v1/auth/refresh', { method: 'POST', body: JSON.stringify({ refreshToken: t.refreshToken }) }, false)
    .then(async (res): Promise<RefreshResult> => {
      if (res.ok) {
        const updated = (await res.json()) as Tokens
        if (tokens.get() !== t) return 'rejected' // 삭제·로그아웃 뒤 늦게 온 응답으로 세션을 되살리지 않는다
        tokens.set(updated)
        return 'ok'
      }
      // 재발급권이 만료·폐기된 것(4xx)만 로그아웃. 서버 장애(5xx)면 로그인은 그대로 둔다
      if (tokens.get() !== t) return 'rejected'
      if (res.status >= 500) return 'error'
      tokens.set(null)
      return 'rejected'
    })
    .catch((): RefreshResult => 'error')
    .finally(() => {
      refreshing = null
    })
  return refreshing
}

/** JSON API 호출. auth=false면 출입증 없이 */
export async function api<T>(path: string, init: RequestInit = {}, auth = true): Promise<T> {
  if (!hasServer()) throw new ApiError(0, 'NO_SERVER', '서버 주소가 설정되지 않았어요.')
  let session = tokens.get()
  let res: Response
  try {
    res = await raw(path, init, auth)
    if (res.status === 401 && auth && tokens.get()) {
      const err = await toError(res.clone())
      if (tokens.get() === session && err.code === 'TOKEN_EXPIRED') {
        const r = await refresh()
        if (r === 'ok') {
          session = tokens.get()
          res = await raw(path, init, auth)
        } else if (r === 'error') throw new Error('refresh failed') // 아래에서 NETWORK_ERROR로 (로그아웃하지 않는다)
      }
    }
  } catch {
    throw new ApiError(0, 'NETWORK_ERROR', '인터넷 연결을 확인해 주세요.')
  }
  if (!res.ok) {
    const err = await toError(res)
    if (res.status === 401 && auth && tokens.get() === session) tokens.set(null) // 재발급도 안 되면 다시 로그인
    throw err
  }
  if (res.status === 204) return undefined as T
  const body = await res.text()
  return (body ? JSON.parse(body) : undefined) as T
}

export const post = <T>(path: string, body: unknown, auth = true) =>
  api<T>(path, { method: 'POST', body: JSON.stringify(body) }, auth)
export const put = <T>(path: string, body: unknown) => api<T>(path, { method: 'PUT', body: JSON.stringify(body) })

// 다른 탭의 로그인 변경도 검사한다. 저장을 확인할 수 없으면 삭제를 진행하지 않는다.
export function sameSession(session: Tokens) {
  const stored = read()
  return tokens.get() === session && !!session.accessToken && !!session.refreshToken &&
    stored?.accessToken === session.accessToken && stored.refreshToken === session.refreshToken
}

/** 확인한 계정으로 한 번만 요청한다. 재발급·자동 재시도·리디렉션을 허용하지 않는다. */
export async function deleteMe(session: Tokens) {
  if (!hasServer() || !sameSession(session)) throw new ApiError(0, 'SESSION_CHANGED', '로그인을 다시 확인해 주세요.')
  const res = await raw('/api/v1/members/me', { method: 'DELETE', redirect: 'error' }, true)
  if (res.status === 204 && sameSession(session)) tokens.set(null)
  if (res.status !== 204) {
    const error = await toError(res)
    if (res.status === 401 && sameSession(session)) tokens.set(null)
    throw error
  }
}
