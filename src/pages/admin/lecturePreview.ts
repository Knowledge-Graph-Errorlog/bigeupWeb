// 앱 미리보기 화면(iframe)과 주고받는 글. 앱이 학생 화면과 같은 재생기로 그린다 (README "강의 미리보기").
// 앱에는 로그인 정보를 넘기지 않는다. 음성 주소는 한 시간 뒤 막힌다.

export type Clip = { id: string; url: string; ms: number }
export type LectureKind = 'concept' | 'problem' | 'solution'
export type Lecture = {
  id: string
  contentId: string
  kind: LectureKind
  bundle: string
  title: string
  lengthMs: number
  checkOk: boolean
  createdAt: string
  status: 'PENDING' | 'APPROVED' | 'REJECTED'
  decidedAt: string | null
  reason: string | null
  /** 같은 강의의 더 새 묶음이 있음 */
  replaced: boolean
}
export type LectureDetail = {
  review: Lecture
  script: { beats?: { id: string; caption?: string; say?: string }[] }
  visuals: unknown
  check: unknown
  clips: Clip[]
  /** 앱 왼쪽 칸에 보일 교재 원문. 지금 교재에 없거나 서버가 아직 안 주면 비어 있다 */
  original?: { edition: string; content: unknown; figures: Record<string, string> } | null
}

const FROM_APP = 'bigeup-lecture-preview'
const FROM_ADMIN = 'bigeup-admin'

/** 앱 미리보기 주소. 비어 있거나 잘못됐으면 null */
export function previewUrl(value = import.meta.env.VITE_LECTURE_PREVIEW_URL): URL | null {
  if (!value) return null
  try {
    const url = new URL(value)
    return url.protocol === 'https:' || url.hostname === 'localhost' ? url : null
  } catch {
    return null
  }
}

export type PreviewState = 'loading' | 'shown' | { error: string }

/** 앱이 준비되면 강의를 넘기고, 앱이 그렸다고 알리면 shown이 된다. 돌려주는 함수를 부르면 그만 듣는다 */
export function connectPreview(frame: HTMLIFrameElement, url: URL, lecture: LectureDetail, change: (s: PreviewState) => void) {
  function listen(e: MessageEvent) {
    if (e.source !== frame.contentWindow || e.origin !== url.origin) return
    const m = e.data as { source?: string; type?: string; bundle?: string; message?: string } | null
    if (m?.source !== FROM_APP) return
    const { review, script, visuals, clips, original } = lecture
    if (m.type === 'ready') {
      change('loading')
      frame.contentWindow!.postMessage(
        {
          source: FROM_ADMIN,
          type: 'show',
          version: 1,
          id: review.contentId,
          kind: review.kind,
          title: review.title,
          bundle: review.bundle,
          script,
          visuals,
          clips,
          original: original ?? null,
        },
        url.origin,
      )
    } else if (m.bundle === review.bundle) {
      if (m.type === 'shown') change('shown')
      if (m.type === 'error') change({ error: String(m.message || '앱이 이 강의를 그리지 못했습니다.').slice(0, 300) })
    }
  }
  window.addEventListener('message', listen)
  return () => window.removeEventListener('message', listen)
}
