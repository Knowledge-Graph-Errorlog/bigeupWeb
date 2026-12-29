// 관리자 화면에 들어갈 수 있나. 랜딩(머리말의 '관리자' 버튼)도 쓰므로 시연 데이터(mock.ts)를 끌어오지 않게 따로 둔다.
import { useEffect, useState } from 'react'
import { api, ApiError, hasServer, tokens } from '../api'
import { useLoggedIn } from '../auth'

// 서버가 설정된 경우 권한 거부나 연결 실패를 시연 데이터로 가리지 않는다.
export const adminDemo = () => !hasServer() && (import.meta.env.DEV || import.meta.env.VITE_ADMIN_DEMO === '1')

export type AdminAccess = 'allowed' | 'forbidden' | 'login' | 'signup' | 'unready'

export async function checkAdmin(): Promise<AdminAccess> {
  if (!hasServer()) return 'unready'
  try {
    await api<unknown>('/api/v1/admin/me')
    return 'allowed'
  } catch (e) {
    if (e instanceof ApiError && e.status === 403) return e.code === 'SIGNUP_INCOMPLETE' ? 'signup' : 'forbidden'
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

export function useAdminLink(): boolean {
  const loggedIn = useLoggedIn()
  const [show, setShow] = useState(false)
  useEffect(() => {
    if (!loggedIn) {
      // 서버 없이 개발할 때(시연)는 로그인이 없어도 들어갈 수 있다
      setShow(adminDemo())
      return
    }
    let alive = true
    void askOnce().then((a) => alive && setShow(a === 'allowed' || adminDemo()))
    return () => {
      alive = false
    }
  }, [loggedIn])
  return show
}
