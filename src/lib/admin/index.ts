import { createMockAdminApi } from './mock'
import type { AdminApi } from './types'

export { adminDemo, checkAdmin, type AdminAccess } from './access'

let demoApi: AdminApi | null = null

/** 관리자 API. 지금은 시연용뿐이다 — 서버에 문의·신고 API 가 나오면 여기서 진짜 것으로 바꾼다 */
export function getAdminApi(): AdminApi {
  return (demoApi ??= createMockAdminApi())
}
