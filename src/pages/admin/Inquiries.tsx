import { useEffect, useRef, useState } from 'react'
import { ApiError } from '../../lib/api'
import { usePage } from './usePage'
import { phoneText, shortTime, waitedText } from '../../lib/admin/rules'
import type { AdminApi, SupportMessage, SupportThread } from '../../lib/admin/types'

/** 새 문의를 확인하는 간격 */
const POLL_MS = 5000
const REPLY_MAX = 1000

type Props = { viewMember: (id: string) => void; admin: AdminApi; visible: boolean; onChange: () => void }

export default function Inquiries({ admin, visible, onChange, viewMember }: Props) {
  const page = usePage(admin.threads, true, POLL_MS)
  const [picked, setPicked] = useState<string | null>(null)
  const waiting = page.data?.waitingCount
  const onlyWaiting = page.filter === true
  const shown = page.data?.threads
  const now = Date.now()

  return (
    <div className="inbox flex h-full" data-picked={!!picked}>
      <aside className="flex w-[340px] flex-none flex-col border-r border-line bg-white">
        <div className="flex flex-none items-center justify-between border-b border-line px-4 py-3">
          <span>
            답을 기다림 <b className="tabular-nums text-pen">{waiting ?? '–'}</b>
          </span>
          <label className="flex items-center gap-1.5 text-sm text-ink-soft">
            <input type="checkbox" checked={onlyWaiting} onChange={(e) => page.setFilter(e.target.checked ? true : undefined)} />
            기다리는 것만
          </label>
        </div>
        <ul aria-label="문의 목록" className="min-h-0 flex-1 overflow-y-auto">
          {!shown && <li className="px-4 py-10 text-center text-ink-faint">{page.failed ? '문의를 불러오지 못했어요' : '불러오는 중…'}</li>}
          {shown?.length === 0 && <li className="px-4 py-10 text-center text-ink-faint">{onlyWaiting ? '기다리는 문의가 없어요' : '문의가 없어요'}</li>}
          {shown?.map((t) => {
            const since = t.waitingSince
            const on = picked === t.memberId
            return (
              <li key={t.memberId}>
                <button
                  type="button"
                  aria-current={on ? 'true' : undefined}
                  onClick={() => setPicked(t.memberId)}
                  className={'block w-full border-b border-[#f0eee8] px-4 py-3 text-left ' + (on ? 'bg-[#f6f5f1]' : 'hover:bg-[#fafaf7]')}
                >
                  <div className="flex items-center gap-2">
                    <b className="truncate">{t.nickname}</b>
                    {since !== null ? (
                      <span className="ml-auto flex-none rounded-full bg-pen-soft px-2 py-0.5 text-xs font-bold text-pen">{waitedText(since, now)} 기다림</span>
                    ) : (
                      <span className="ml-auto flex-none text-xs text-ink-faint">답함</span>
                    )}
                  </div>
                  <p className="mt-1 truncate text-sm text-ink-soft">
                    {t.lastFrom === 'STAFF' && <span className="text-ink-faint">나: </span>}
                    {t.lastText}
                  </p>
                </button>
              </li>
            )
          })}
        </ul>
        {page.controls}
      </aside>
      {picked ? (
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          <button type="button" className="back-to-inbox" onClick={() => setPicked(null)}>← 문의 목록</button>
          <Detail
            viewMember={viewMember}
            key={picked}
            memberId={picked}
            admin={admin}
            visible={visible}
            refresh={() => {
              page.refresh()
              onChange()
            }}
          />
        </div>
      ) : <Notice text="문의를 고르면 대화가 보여요" />}
    </div>
  )
}

function mergeMessages(current: SupportMessage[], incoming: SupportMessage[]) {
  if (!incoming.length) return current
  const byId = new Map([...current, ...incoming].map((m) => [m.id, m]))
  return [...byId.values()].sort((a, b) => a.id.localeCompare(b.id, 'en', { numeric: true }))
}

// 연락처는 선택한 대화에서만 조회한다. 다른 대화로 옮기면 글과 답장 초안도 분리한다.
function Detail({ memberId, admin, visible, refresh, viewMember }: Omit<Props, 'onChange'> & { memberId: string; refresh: () => void }) {
  const [thread, setThread] = useState<SupportThread>()
  const [failed, setFailed] = useState(false)
  const [savingKeep, setSavingKeep] = useState(false)
  const [keepError, setKeepError] = useState(false)
  async function changeKeep(keep: boolean) {
    if (savingKeep || !admin.setKeep || !window.confirm(keep
      ? '불만·분쟁 문의로 지정할까요? 보관 기능이 활성화되면 탈퇴 후에도 마지막 글부터 3년간 보관합니다.'
      : '일반 문의로 지정할까요? 탈퇴 시 문의와 연락처가 삭제됩니다.')) return
    setSavingKeep(true)
    setKeepError(false)
    try {
      await admin.setKeep(memberId, keep)
      setThread(prev => prev && { ...prev, keep })
      setRetry(v => v + 1)
    } catch { setKeepError(true) }
    finally { setSavingKeep(false) }
  }
  const [missing, setMissing] = useState(false)
  const [retry, setRetry] = useState(0)
  const lastRead = useRef<string | undefined>(undefined)

  useEffect(() => {
    if (!visible || missing) return
    let active = true
    let timer: ReturnType<typeof setTimeout>
    async function poll() {
      try {
        const detail = await admin.messages(memberId, lastRead.current)
        if (!active) return
        // 답장 전송 도중 도착한 학생 글을 건너뛰지 않도록 조회 응답만 커서를 옮긴다.
        lastRead.current = detail.messages.at(-1)?.id ?? lastRead.current
        setThread((prev) => ({ ...detail, messages: mergeMessages(prev?.messages ?? [], detail.messages) }))
        setFailed(false)
      } catch (e) {
        if (!active) return
        if (e instanceof ApiError && e.status === 404) {
          setMissing(true)
          return
        }
        setFailed(true)
      }
      timer = setTimeout(poll, POLL_MS)
    }
    void poll()
    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [memberId, admin, visible, missing, retry])

  const reply = async (text: string) => {
    try {
      const m = await admin.reply(memberId, text)
      setThread((prev) => prev && { ...prev, messages: mergeMessages(prev.messages, [m]) })
      refresh()
      return true
    } catch (e) {
      if (e instanceof ApiError && e.status === 404) setMissing(true)
      return false
    }
  }
  if (missing) return <Notice text="더 이상 볼 수 없는 대화예요" />
  if (!thread) return failed
    ? <Notice text="대화를 불러오지 못했어요" action="다시 시도" onAction={() => setRetry((v) => v + 1)} />
    : <Notice text="불러오는 중…" />
  return (
    <div className="flex min-w-0 flex-1 flex-col">
      {failed && <p role="alert" className="px-6 py-2 text-pen">새 글을 확인하지 못했어요. 잠시 뒤 다시 확인합니다.</p>}
      {admin.setKeep && typeof thread.keep === 'boolean' && <div className="flex flex-wrap items-center gap-3 bg-white px-6 pt-3 text-sm">
        <span>문의 분류 · {thread.keep ? '불만·분쟁 (보관 대상)' : '일반 문의'}</span>
        <button className="font-bold text-pen underline" disabled={savingKeep} onClick={() => void changeKeep(!thread.keep)}>
          {thread.keep ? '일반 문의로 변경' : '보관 대상으로 지정'}
        </button>
        {keepError && <span role="alert">분류를 변경하지 못했어요.</span>}
      </div>}
      <Conversation thread={thread} onReply={reply} viewMember={viewMember} />
    </div>
  )
}

function Conversation({ thread, onReply, viewMember }: { viewMember: Props['viewMember']; thread: SupportThread; onReply: (text: string) => Promise<boolean> }) {
  const [text, setText] = useState('')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState(false)
  const listRef = useRef<HTMLDivElement>(null)

  // 새 글이 오면 맨 아래로
  useEffect(() => {
    const el = listRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [thread.messages.length])

  const can = text.trim().length > 0 && !sending
  const send = async () => {
    if (!can) return
    setSending(true)
    const ok = await onReply(text.trim())
    setSending(false)
    setError(!ok)
    if (ok) setText('')
  }

  return (
    <section aria-label={`${thread.nickname} 문의`} className="flex min-h-0 min-w-0 flex-1 flex-col">
      <header className="flex flex-none flex-wrap items-center gap-x-6 gap-y-1 border-b border-line bg-white px-6 py-3">
        <b className="text-lg">{thread.nickname}</b>
        <button className="ml-2 text-sm text-pen underline" onClick={() => viewMember(thread.memberId)}>회원 상세</button>
        {thread.contact ? (
          <dl className="flex flex-wrap gap-x-5 text-sm text-ink-soft">
            <Field name="이름" value={thread.contact.name} />
            <Field name="전화" value={phoneText(thread.contact.phone)} />
          </dl>
        ) : (
          <span className="text-sm text-ink-faint">남긴 연락처 없음 (운영 시간에 온 문의) — 앱 안 대화로만 답해요</span>
        )}
      </header>
      <div ref={listRef} role="log" aria-label="대화" className="min-h-0 flex-1 overflow-y-auto px-6 py-4">
        {thread.messages.map((m) => (
          <Bubble key={m.id} m={m} />
        ))}
      </div>
      <div className="flex-none border-t border-line bg-white px-6 py-3">
        <div className="flex items-end gap-3">
          <textarea
            aria-label="답장"
            value={text}
            readOnly={sending}
            maxLength={REPLY_MAX}
            rows={3}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              // ⌘/Ctrl + Enter 로 보내기 (Enter 는 줄바꿈 — 긴 답을 쓰기 편하게)
              if (e.nativeEvent.isComposing || e.key !== 'Enter' || !(e.metaKey || e.ctrlKey)) return
              e.preventDefault()
              void send()
            }}
            placeholder="답장을 적어 주세요 (⌘/Ctrl + Enter 로 보내기)"
            className="block min-w-0 flex-1 resize-none rounded-xl border border-line px-3 py-2 leading-relaxed outline-none focus:border-pen"
          />
          <button type="button" onClick={() => void send()} disabled={!can} className={'flex-none rounded-xl px-5 py-3 font-bold text-white ' + (can ? 'bg-pen hover:bg-pen-deep' : 'bg-[#cfcdc6]')}>
            답장 보내기
          </button>
        </div>
        {error && (
          <p role="alert" className="mt-2 text-sm text-pen">
            보내지 못했어요. 다시 시도해 주세요
          </p>
        )}
      </div>
    </section>
  )
}

function Field({ name, value }: { name: string; value: string }) {
  return (
    <div className="flex gap-1.5">
      <dt className="text-ink-faint">{name}</dt>
      <dd className="select-all font-medium text-ink">{value}</dd>
    </div>
  )
}

function Bubble({ m }: { m: SupportMessage }) {
  if (m.from === 'SYSTEM')
    return (
      <p className="mx-auto my-3 w-fit max-w-[80%] rounded-lg bg-[#eceae4] px-3 py-1.5 text-center text-sm text-ink-soft">
        자동 안내 · {m.text}
      </p>
    )
  const staff = m.from === 'STAFF'
  return (
    <div className={'my-3 flex flex-col ' + (staff ? 'items-end' : 'items-start')}>
      <p className={'max-w-[70%] whitespace-pre-wrap break-words rounded-2xl px-4 py-2.5 leading-relaxed ' + (staff ? 'bg-ink text-white' : 'border border-line bg-white')}>{m.text}</p>
      <time className="mt-1 text-xs tabular-nums text-ink-faint">
        {staff ? '운영자 · ' : ''}
        {shortTime(m.at)}
      </time>
    </div>
  )
}

function Notice({ text, action, onAction }: { text: string; action?: string; onAction?: () => void }) {
  return (
    <div className="grid h-full flex-1 place-items-center text-center text-ink-faint">
      <div>
        <p>{text}</p>
        {action && (
          <button type="button" onClick={onAction} className="mt-3 rounded-xl border border-ink px-4 py-2 font-bold text-ink">
            {action}
          </button>
        )}
      </div>
    </div>
  )
}
