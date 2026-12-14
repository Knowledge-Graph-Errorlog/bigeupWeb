// 관리자 화면에 들어갈 수 있나. 랜딩(머리말의 '관리자' 버튼)도 쓰므로 시연 데이터(mock.ts)를 끌어오지 않게 따로 둔다.
import { useEffect, useState } from 'react'
import { api, ApiError, hasServer, tokens } from '../api'
import { useLoggedIn } from '../auth'

/**
 * 시연 데이터로 열어도 되나: 개발 서버(pnpm dev)이거나 VITE_ADMIN_DEMO=1 로 빌드했을 때.
 * 서버에 운영자용 API 가 생기기 전에 화면을 보려고 둔다. 운영 사이트(www.bigeup.com)에서는 꺼져 있다.
 */
export const adminDemo = (): boolean => import.meta.env.DEV || import.meta.env.VITE_ADMIN_DEMO === '1'

/**
 * 이 계정이 관리자 화면을 볼 수 있나.
 * - allowed: 서버가 운영자(마스터 계정)라고 답함
 * - forbidden: 로그인은 했지만 운영자가 아님 (403)
 * - login: 로그인이 풀림 (401)
 * - unready: 서버에 아직 그 주소가 없거나(404) 서버에 닿지 못함
 */
export type AdminAccess = 'allowed' | 'forbidden' | 'login' | 'unready'

/**
 * 운영자인지 서버에 묻는다. 화면에서 가리는 것만으로는 막을 수 없어서, 문의·신고를 내주는 관리자 API 도 서버가 같은 확인을 해야 한다.
 * **서버에 아직 없다** — `GET /api/v1/admin/me` 는 프론트 임시안 (12-14): 마스터 계정(backend docs/로그인-API.md 11)이면 200, 아니면 403.
 */
export async function checkAdmin(): Promise<AdminAccess> {
  if (!hasServer()) return 'unready'
  try {
    await api<unknown>('/api/v1/admin/me')
    return 'allowed'
  } catch (e) {
    if (e instanceof ApiError && e.status === 403) return 'forbidden'
    if (e instanceof ApiError && e.status === 401) return 'login'
    return 'unready'
  }
}

// 같은 로그인으로는 한 번만 묻는다 (화면을 옮길 때마다 묻지 않게)
let asked: { token: string; result: Promise<AdminAccess> } | null = null

function askOnce(): Promise<AdminAccess> {
  const token = tokens.get()?.refreshToken ?? ''
  if (asked?.token !== token) asked = { token, result: checkAdmin() }
  return asked.result
}

/**
 * 랜딩 머리말에 '관리자' 버튼을 보일까: 로그인한 계정이 마스터 계정일 때만.
 * 서버에 운영자 확인이 아직 없는 동안에는 시연 모드에서만 보인다 (운영 사이트에서는 안 보인다).
 */
export function useAdminLink(): boolean {
  const loggedIn = useLoggedIn()
  const [show, setShow] = useState(false)
  useEffect(() => {
    if (!loggedIn) {
      // 서버 없이 개발할 때(시연)는 로그인이 없어도 들어갈 수 있다
      setShow(adminDemo() && !hasServer())
      return
    }
    let alive = true
    void askOnce().then((a) => alive && setShow(a === 'allowed' || (a === 'unready' && adminDemo())))
    return () => {
      alive = false
    }
  }, [loggedIn])
  return show
}
