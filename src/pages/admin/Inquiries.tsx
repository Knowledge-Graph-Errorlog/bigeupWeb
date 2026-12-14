import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { getAdminApi } from '../../lib/admin'
import { orderThreads, phoneText, shortTime, waitedText, waitingSince } from '../../lib/admin/rules'
import type { SupportMessage, SupportThread } from '../../lib/admin/types'

/** 새 문의를 확인하는 간격 */
const POLL_MS = 5000
const REPLY_MAX = 1000

/**
 * 고객센터 문의: 왼쪽에 대화 목록(답을 기다리는 것이 먼저, 먼저 온 순서), 오른쪽에 고른 대화와 답장 칸.
 * 운영 시작 때 밤사이 쌓인 문의를 위에서부터 차례로 처리하면 된다.
 */
export default function Inquiries({ onCount }: { onCount: (waiting: number) => void }) {
  const [threads, setThreads] = useState<SupportThread[] | null>(null)
  const [failed, setFailed] = useState(false)
  const [picked, setPicked] = useState<string | null>(null)
  const [onlyWaiting, setOnlyWaiting] = useState(false)
  const [now, setNow] = useState(() => Date.now())

  const load = useCallback(
    () =>
      getAdminApi()
        .threads()
        .then(
          (ts) => {
            setThreads(ts)
            setFailed(false)
            setNow(Date.now())
          },
          () => setFailed(true),
        ),
    [],
  )

  useEffect(() => {
    void load()
    const timer = setInterval(() => void load(), POLL_MS)
    return () => clearInterval(timer)
  }, [load])

  const ordered = useMemo(() => orderThreads(threads ?? []), [threads])
  const waiting = ordered.filter((t) => waitingSince(t) !== null).length
  useEffect(() => onCount(waiting), [waiting, onCount])

  const shown = onlyWaiting ? ordered.filter((t) => waitingSince(t) !== null) : ordered
  // 고른 것이 없으면 맨 위(가장 오래 기다린) 대화
  const current = ordered.find((t) => t.memberId === picked) ?? shown[0] ?? null

  const reply = async (text: string) => {
    if (!current) return false
    // 답한 뒤에도 이 대화에 머문다 (안 그러면 맨 위의 다음 문의로 넘어가 보낸 답이 안 보인다)
    setPicked(current.memberId)
    try {
      const m = await getAdminApi().reply(current.memberId, text)
      setThreads((ts) => ts && ts.map((t) => (t.memberId === current.memberId ? { ...t, messages: [...t.messages, m] } : t)))
      return true
    } catch {
      return false
    }
  }

  if (failed && !threads) return <Notice text="문의를 불러오지 못했어요" action="다시 시도" onAction={() => void load()} />
  if (!threads) return <Notice text="불러오는 중…" />

  return (
    <div className="flex h-full">
      <aside className="flex w-[340px] flex-none flex-col border-r border-line bg-white">
        <div className="flex flex-none items-center justify-between border-b border-line px-4 py-3">
          <span>
            답을 기다림 <b className="tabular-nums text-pen">{waiting}</b>
            <span className="text-ink-faint"> / 전체 {ordered.length}</span>
          </span>
          <label className="flex items-center gap-1.5 text-sm text-ink-soft">
            <input type="checkbox" checked={onlyWaiting} onChange={(e) => setOnlyWaiting(e.target.checked)} />
            기다리는 것만
          </label>
        </div>
        <ul aria-label="문의 목록" className="min-h-0 flex-1 overflow-y-auto">
          {shown.length === 0 && <li className="px-4 py-10 text-center text-ink-faint">{onlyWaiting ? '기다리는 문의가 없어요' : '문의가 없어요'}</li>}
          {shown.map((t) => {
            const since = waitingSince(t)
            const last = t.messages.filter((m) => m.from !== 'SYSTEM').at(-1)
            const on = current?.memberId === t.memberId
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
                    {last?.from === 'STAFF' && <span className="text-ink-faint">나: </span>}
                    {last?.text ?? ''}
                  </p>
                </button>
              </li>
            )
          })}
        </ul>
      </aside>
      {current ? <Conversation key={current.memberId} thread={current} onReply={reply} /> : <Notice text="문의를 고르면 대화가 보여요" />}
    </div>
  )
}

function Conversation({ thread, onReply }: { thread: SupportThread; onReply: (text: string) => Promise<boolean> }) {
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
    <section aria-label={`${thread.nickname} 문의`} className="flex min-w-0 flex-1 flex-col">
      <header className="flex flex-none flex-wrap items-center gap-x-6 gap-y-1 border-b border-line bg-white px-6 py-3">
        <b className="text-lg">{thread.nickname}</b>
        {thread.contact ? (
          <dl className="flex flex-wrap gap-x-5 text-sm text-ink-soft">
            <Field name="이름" value={thread.contact.name} />
            <Field name="전화" value={phoneText(thread.contact.phone)} />
            <Field name="이메일" value={thread.contact.email} />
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
            maxLength={REPLY_MAX}
            rows={3}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              // ⌘/Ctrl + Enter 로 보내기 (Enter 는 줄바꿈 — 긴 답을 쓰기 편하게)
              if (e.key !== 'Enter' || !(e.metaKey || e.ctrlKey)) return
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
