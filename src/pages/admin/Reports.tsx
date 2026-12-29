import { useMemo, useState } from 'react'
import { usePage } from './usePage'
import { REASON_NAME, SCREEN_NAME, shortTime } from '../../lib/admin/rules'
import type { AdminApi, Report } from '../../lib/admin/types'
import { lazy, Suspense } from 'react'
import type { Client } from './consoleApi'
const ContentDetail = lazy(() => import('./ContentDetail'))

const POLL_MS = 15000

/**
 * 문제·내용 오류 신고 목록. 최근 것부터, '처리 전만' 으로 거를 수 있다.
 * 같은 문항·개념에 신고가 여러 건이면 건수를 붙여 급한 것이 눈에 띄게 한다.
 */
export default function Reports({
  admin,
  onChange,
  request,
}: {
  admin: AdminApi
  request: Client
  onChange: () => void
}) {
  const [selected, select] = useState<Report | null>(null)
  const page = usePage(admin.reports, false, POLL_MS)
  const onlyOpen = page.filter === false
  const reports = useMemo(() => page.data?.reports.filter((r) => !onlyOpen || !r.done), [page.data, onlyOpen])
  const [pending, setPending] = useState<string | null>(null)
  const [failed, setFailed] = useState(false)
  const open = reports?.filter((r) => !r.done).length ?? 0

  // 처리 전 신고가 같은 대상에 몇 건인지
  const sameTarget = useMemo(() => {
    const n = new Map<string, number>()
    for (const r of reports ?? []) if (!r.done) n.set(r.target + r.targetId, (n.get(r.target + r.targetId) ?? 0) + 1)
    return n
  }, [reports])

  const setDone = async (id: string, done: boolean) => {
    if (pending) return
    setPending(id)
    setFailed(false)
    try {
      await admin.setReportDone(id, done)
      // 변경이 확정된 뒤에만 반영한다. 목록 갱신이 실패해도 변경 전으로 보이지 않는다.
      page.setData(
        (current) =>
          current && {
            ...current,
            reports: current.reports.map((r) => (r.id === id ? { ...r, done } : r)),
          },
      )
      page.refresh()
      onChange()
    } catch {
      setFailed(true)
    } finally {
      setPending(null)
    }
  }

  return (
    <div className="flex h-full flex-col">
      <div className="flex flex-none flex-wrap items-center justify-between gap-2 border-b border-line bg-white px-6 py-3">
        <span>
          현재 페이지 미처리 <b className="tabular-nums text-pen">{open}</b>
          <span className="text-ink-faint"> / {reports?.length ?? 0}건</span>
        </span>
        {page.controls}
        <label className="flex items-center gap-1.5 text-sm text-ink-soft">
          <input type="checkbox" checked={onlyOpen} onChange={(e) => page.setFilter(e.target.checked ? false : undefined)} />
          처리 전만
        </label>
      </div>
      {selected && (
        <Suspense fallback={<p>불러오는 중…</p>}>
          <ContentDetail
            request={request}
            report={selected}
            close={() => select(null)}
            resolve={() => {
              void setDone(selected.id, !selected.done)
              select(null)
            }}
          />
        </Suspense>
      )}
      {failed && (
        <p role="alert" className="px-6 py-2 text-pen">
          처리 상태를 바꾸지 못했어요. 다시 시도해 주세요.
        </p>
      )}
      <div className="min-h-0 flex-1 overflow-auto px-6 py-4">
        {!reports ? (
          <Empty text={page.failed ? '신고를 불러오지 못했어요' : '불러오는 중…'} />
        ) : reports.length === 0 ? (
          <Empty text={onlyOpen ? '처리할 신고가 없어요' : '신고가 없어요'} />
        ) : (
          <table className="w-full min-w-[900px] border-separate border-spacing-0 overflow-hidden rounded-xl border border-line bg-white text-left">
            <thead className="bg-[#f6f5f1] text-sm text-ink-soft">
              <tr>
                {['접수', '대상', '보던 곳', '이유', '내용', '판 · 앱', '보낸 학생', '처리'].map((h) => (
                  <th key={h} scope="col" className="whitespace-nowrap border-b border-line px-3 py-2 font-bold">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {reports.map((r) => {
                const same = sameTarget.get(r.target + r.targetId) ?? 0
                return (
                  <tr key={r.id} className={'align-top ' + (r.done ? 'text-ink-faint' : '')}>
                    <td className="whitespace-nowrap border-b border-[#f0eee8] px-3 py-2.5 tabular-nums">
                      {shortTime(r.at)}
                    </td>
                    <td className="border-b border-[#f0eee8] px-3 py-2.5">
                      <span className="mr-1.5 rounded bg-[#eceae4] px-1.5 py-0.5 text-xs">
                        {r.target === 'CONCEPT' ? '개념' : '문항'}
                      </span>
                      <button className="font-medium text-pen underline" onClick={() => select(r)}>
                        {r.targetId}
                      </button>
                      {!r.done && same > 1 && (
                        <span className="ml-1.5 whitespace-nowrap rounded-full bg-pen-soft px-2 py-0.5 text-xs font-bold text-pen">
                          현재 페이지 {same}건
                        </span>
                      )}
                    </td>
                    <td className="whitespace-nowrap border-b border-[#f0eee8] px-3 py-2.5">{SCREEN_NAME[r.screen]}</td>
                    <td className="border-b border-[#f0eee8] px-3 py-2.5">
                      <span className="flex flex-wrap gap-1">
                        {r.reasons.map((k) => (
                          <span key={k} className="whitespace-nowrap rounded-full border border-line px-2 py-0.5 text-xs">
                            {REASON_NAME[k]}
                          </span>
                        ))}
                      </span>
                    </td>
                    <td className="min-w-[220px] border-b border-[#f0eee8] px-3 py-2.5">
                      {r.text || <span className="text-ink-faint">(내용 없음)</span>}
                    </td>
                    <td className="whitespace-nowrap border-b border-[#f0eee8] px-3 py-2.5 text-sm text-ink-soft">
                      {r.contentEdition}
                      <br />
                      {r.appVersion} · {r.platform}
                    </td>
                    <td className="whitespace-nowrap border-b border-[#f0eee8] px-3 py-2.5">
                      {r.nickname ?? '탈퇴한 회원'}
                    </td>
                    <td className="whitespace-nowrap border-b border-[#f0eee8] px-3 py-2.5">
                      <button
                        type="button"
                        disabled={pending !== null}
                        aria-pressed={r.done}
                        onClick={() => void setDone(r.id, !r.done)}
                        className={
                          'rounded-lg px-3 py-1.5 text-sm font-bold ' +
                          (r.done ? 'border border-line text-ink-soft' : 'bg-ink text-white')
                        }
                      >
                        {r.done ? '처리함 · 되돌리기' : '처리함으로'}
                      </button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  )
}

function Empty({ text }: { text: string }) {
  return <div className="grid h-full place-items-center py-16 text-center text-ink-faint">{text}</div>
}
