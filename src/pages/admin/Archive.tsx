import { useState } from 'react'
import { type Client, useData } from './consoleApi'
import type { SupportContact, SupportMessage } from '../../lib/admin/types'
import { phoneText } from '../../lib/admin/rules'
import { adminDemo } from '../../lib/admin'

type Entry = { memberId: string; closedAt: number; keepUntil: number }
type Page = { threads: Entry[]; next: string | null }
type Detail = Entry & { contact: SupportContact | null; messages: SupportMessage[] }
const time = (ms: number) => new Date(ms).toLocaleString('ko-KR', { timeZone: 'Asia/Seoul' })
const path = 'support/archive'

export default function Archive({ request, initial, revision }: { request: Client; initial: string; revision: number }) {
  const [before, setBefore] = useState('')
  const [picked, setPicked] = useState(initial)
  const demo = adminDemo()
  const page = useData<Page>(request, demo || picked ? '' : path + (before ? '?before=' + encodeURIComponent(before) : ''), revision)
  const detail = useData<Detail>(request, !demo && picked ? path + '/' + encodeURIComponent(picked) : '', revision)
  const d = detail.data
  if (demo) return <p>보관 문의는 서버에 연결한 운영자만 조회할 수 있어요.</p>
  if (picked) return <section className="space-y-4">
    <button className="btn" onClick={() => setPicked('')}>‹ 보관 목록</button>
    {detail.error ? <p role="alert">보관된 문의가 없거나 열 수 없어요.</p> : !d ? <p>불러오는 중…</p> : <>
      <h2>탈퇴 회원 #{d.memberId}</h2>
      <p>탈퇴 {time(d.closedAt)} · 보관 종료 {time(d.keepUntil)}</p>
      {d.contact && <p>{d.contact.name} · {phoneText(d.contact.phone)}</p>}
      <ol className="divide-y divide-line rounded-xl bg-white px-5">{d.messages.map(m => <li className="py-4" key={m.id}>
        <b>{{ STAFF: '운영자', STUDENT: '회원', SYSTEM: '자동 안내' }[m.from]}</b>　<small>{time(m.at)}</small>
        <p className="mt-2 whitespace-pre-wrap break-words">{m.text}</p>
      </li>)}</ol>
    </>}
  </section>
  return <section className="space-y-4">
    <p>탈퇴 회원의 불만·분쟁 문의입니다. 상세 내용을 열면 열람 이력이 남습니다.</p>
    {page.error ? <button className="btn" onClick={page.reload}>목록 다시 불러오기</button> :
      !page.data ? <p>불러오는 중…</p> : !page.data.threads.length ? <p>보관 중인 문의가 없어요.</p> :
      <div className="divide-y divide-line rounded-xl bg-white px-5">{page.data.threads.map(t =>
        <button key={t.memberId} className="flex w-full flex-wrap justify-between gap-3 py-4 text-left" onClick={() => setPicked(t.memberId)}>
          <b>회원 #{t.memberId}</b><span>탈퇴 {time(t.closedAt)}</span><span>보관 종료 {time(t.keepUntil)}　›</span>
        </button>)}</div>}
    {before && <button className="btn" onClick={() => setBefore('')}>처음으로</button>}
    {page.data?.next && <button className="btn" onClick={() => setBefore(page.data!.next!)}>다음 목록</button>}
  </section>
}
