// 관리자 화면 순수 규칙: 문의 줄 세우기, 표시 문구.
import type { ReportReason, ReportScreen, SupportThread } from './types'

/** 학생의 글 가운데 아직 운영자가 답하지 않은 첫 글의 시각 (다 답했으면 null). 자동 안내는 답이 아니다 */
export function waitingSince(t: SupportThread): number | null {
  let since: number | null = null
  for (const m of t.messages) {
    if (m.from === 'STAFF') since = null
    else if (m.from === 'STUDENT' && since === null) since = m.at
  }
  return since
}

const lastAt = (t: SupportThread) => t.messages[t.messages.length - 1]?.at ?? 0

/**
 * 문의 줄 세우기: 답을 기다리는 대화가 먼저, 그 안에서는 **먼저 온 순서** (운영 시작 때 쌓인 것을 차례로 처리).
 * 답을 마친 대화는 그 아래에 최근 것부터.
 */
export function orderThreads(threads: SupportThread[]): SupportThread[] {
  const waiting = threads.filter((t) => waitingSince(t) !== null).sort((a, b) => waitingSince(a)! - waitingSince(b)!)
  const done = threads.filter((t) => waitingSince(t) === null).sort((a, b) => lastAt(b) - lastAt(a))
  return [...waiting, ...done]
}

const pad = (n: number) => String(n).padStart(2, '0')

/** '12.14 09:05' */
export function shortTime(at: number): string {
  const d = new Date(at)
  return `${d.getMonth() + 1}.${d.getDate()} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

/** 기다린 시간: '5분', '3시간 20분', '2일' */
export function waitedText(since: number, now: number): string {
  const min = Math.max(0, Math.floor((now - since) / 60_000))
  if (min < 60) return `${min}분`
  if (min < 60 * 24) return `${Math.floor(min / 60)}시간 ${min % 60}분`
  return `${Math.floor(min / (60 * 24))}일`
}

/** 전화번호 보기 좋게: 01012345678 → 010-1234-5678 */
export function phoneText(digits: string): string {
  if (/^01\d{9}$/.test(digits)) return `${digits.slice(0, 3)}-${digits.slice(3, 7)}-${digits.slice(7)}`
  if (/^01\d{8}$/.test(digits)) return `${digits.slice(0, 3)}-${digits.slice(3, 6)}-${digits.slice(6)}`
  return digits
}

export const REASON_NAME: Record<ReportReason, string> = {
  TEXT: '글자·수식',
  FIGURE: '그림',
  PROBLEM: '문제·정답',
  EXPLANATION: '해설',
  CONTENT: '내용',
  OTHER: '기타',
}

export const SCREEN_NAME: Record<ReportScreen, string> = {
  SOLVE: '문제',
  EXPLANATION: '해설',
  RECORD: '회차 기록',
  CONCEPT: '개념 책',
}
