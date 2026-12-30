// 관리자 화면(고객센터 문의·오류 신고)이 다루는 것.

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
export type SupportContact = { name: string; phone: string }

/** 회원 한 명의 문의 대화 */
export type SupportThread = {
  keep?: boolean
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
  memberId: string | null
  nickname: string | null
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

/** 목록은 연락처·대화 본문을 포함하지 않는다. */
export type ThreadSummary = {
  memberId: string
  nickname: string
  hasContact: boolean
  lastText: string
  lastFrom: SupportFrom
  lastAt: number
  waiting: boolean
  waitingSince: number | null
}

export type ThreadPage = { threads: ThreadSummary[]; waitingCount: number; next: string | null }
export type ReportPage = { reports: Report[]; next: string | null }

export type AdminApi = {
  setKeep?(memberId: string, keep: boolean): Promise<void>
  threads(waiting?: boolean, cursor?: string): Promise<ThreadPage>
  messages(memberId: string, after?: string): Promise<SupportThread>
  reply(memberId: string, text: string): Promise<SupportMessage>
  reports(done?: boolean, before?: string): Promise<ReportPage>
  setReportDone(id: string, done: boolean): Promise<void>
}
