// 관리자 화면(고객센터 문의·오류 신고)이 다루는 것.
// **서버에 아직 없다** — 칸 이름은 앱(frontend src/api/support.ts · reports.ts)의 프론트 임시안에 맞췄고, 백엔드와 맞춘 뒤 고친다.

/** 보낸 쪽: 학생 / 운영자 / 자동 안내 */
export type SupportFrom = 'STUDENT' | 'STAFF' | 'SYSTEM'

export type SupportMessage = {
  id: string
  from: SupportFrom
  text: string
  /** 보낸 때 (ms) */
  at: number
}

/** 운영 시간 밖에 학생이 남긴 연락처 (운영 중에 온 문의는 없을 수 있다) */
export type SupportContact = { name: string; phone: string; email: string }

/** 회원 한 명의 문의 대화 */
export type SupportThread = {
  memberId: string
  nickname: string
  contact: SupportContact | null
  messages: SupportMessage[]
}

export type ReportTarget = 'PROBLEM' | 'CONCEPT'
export type ReportScreen = 'SOLVE' | 'EXPLANATION' | 'RECORD' | 'CONCEPT'
export type ReportReason = 'TEXT' | 'FIGURE' | 'PROBLEM' | 'EXPLANATION' | 'CONTENT' | 'OTHER'

/** 문제·내용 오류 신고 하나 */
export type Report = {
  id: string
  /** 접수한 때 (ms) */
  at: number
  nickname: string
  target: ReportTarget
  /** 문항 ID 또는 개념 ID */
  targetId: string
  screen: ReportScreen
  reasons: ReportReason[]
  text: string
  contentEdition: string
  appVersion: string
  platform: string
  /** 운영자가 처리함으로 표시 */
  done: boolean
}

/** 관리자 화면이 부르는 것. 지금은 시연용(mock.ts)만 있다 — 서버가 나오면 같은 모양으로 진짜 것을 만든다 */
export type AdminApi = {
  threads(): Promise<SupportThread[]>
  reply(memberId: string, text: string): Promise<SupportMessage>
  reports(): Promise<Report[]>
  setReportDone(id: string, done: boolean): Promise<void>
}
