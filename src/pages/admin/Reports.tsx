import { useCallback, useEffect, useMemo, useState } from 'react'
import { getAdminApi } from '../../lib/admin'
import { REASON_NAME, SCREEN_NAME, shortTime } from '../../lib/admin/rules'
import type { Report } from '../../lib/admin/types'

const POLL_MS = 15000

/**
 * 문제·내용 오류 신고 목록. 최근 것부터, '처리 전만' 으로 거를 수 있다.
 * 같은 문항·개념에 신고가 여러 건이면 건수를 붙여 급한 것이 눈에 띄게 한다.
 */
export default function Reports({ onCount }: { onCount: (open: number) => void }) {
  const [reports, setReports] = useState<Report[] | null>(null)
  const [failed, setFailed] = useState(false)
  const [onlyOpen, setOnlyOpen] = useState(true)

  const load = useCallback(
    () =>
      getAdminApi()
        .reports()
        .then(
          (rs) => {
            setReports(rs)
            setFailed(false)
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

  const open = (reports ?? []).filter((r) => !r.done).length
  useEffect(() => onCount(open), [open, onCount])

  // 처리 전 신고가 같은 대상에 몇 건인지
  const sameTarget = useMemo(() => {
    const n = new Map<string, number>()
    for (const r of reports ?? []) if (!r.done) n.set(r.targetId, (n.get(r.targetId) ?? 0) + 1)
    return n
  }, [reports])

  const setDone = async (id: string, done: boolean) => {
    // 먼저 화면에 반영하고, 실패하면 다시 받아 온다
    setReports((rs) => rs && rs.map((r) => (r.id === id ? { ...r, done } : r)))
    try {
      await getAdminApi().setReportDone(id, done)
    } catch {
      void load()
    }
  }

  if (failed && !reports) return <Empty text="신고를 불러오지 못했어요" />
  if (!reports) return <Empty text="불러오는 중…" />

  const shown = [...reports].filter((r) => !onlyOpen || !r.done).sort((a, b) => b.at - a.at)

  return (
    <div className="flex h-full flex-col">
      <div className="flex flex-none items-center justify-between border-b border-line bg-white px-6 py-3">
        <span>
          처리 전 <b className="tabular-nums text-pen">{open}</b>
          <span className="text-ink-faint"> / 전체 {reports.length}</span>
        </span>
        <label className="flex items-center gap-1.5 text-sm text-ink-soft">
          <input type="checkbox" checked={onlyOpen} onChange={(e) => setOnlyOpen(e.target.checked)} />
          처리 전만
        </label>
      </div>
      <div className="min-h-0 flex-1 overflow-auto px-6 py-4">
        {shown.length === 0 ? (
          <Empty text={onlyOpen ? '처리할 신고가 없어요' : '신고가 없어요'} />
        ) : (
          <table className="w-full border-separate border-spacing-0 overflow-hidden rounded-xl border border-line bg-white text-left">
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
              {shown.map((r) => {
                const same = sameTarget.get(r.targetId) ?? 0
                return (
                  <tr key={r.id} className={'align-top ' + (r.done ? 'text-ink-faint' : '')}>
                    <td className="whitespace-nowrap border-b border-[#f0eee8] px-3 py-2.5 tabular-nums">{shortTime(r.at)}</td>
                    <td className="border-b border-[#f0eee8] px-3 py-2.5">
                      <span className="mr-1.5 rounded bg-[#eceae4] px-1.5 py-0.5 text-xs">{r.target === 'CONCEPT' ? '개념' : '문항'}</span>
                      <span className="select-all font-medium">{r.targetId}</span>
                      {!r.done && same > 1 && <span className="ml-1.5 whitespace-nowrap rounded-full bg-pen-soft px-2 py-0.5 text-xs font-bold text-pen">신고 {same}건</span>}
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
                    <td className="min-w-[220px] border-b border-[#f0eee8] px-3 py-2.5">{r.text || <span className="text-ink-faint">(내용 없음)</span>}</td>
                    <td className="whitespace-nowrap border-b border-[#f0eee8] px-3 py-2.5 text-sm text-ink-soft">
                      {r.contentEdition}
                      <br />
                      {r.appVersion} · {r.platform}
                    </td>
                    <td className="whitespace-nowrap border-b border-[#f0eee8] px-3 py-2.5">{r.nickname}</td>
                    <td className="whitespace-nowrap border-b border-[#f0eee8] px-3 py-2.5">
                      <button
                        type="button"
                        aria-pressed={r.done}
                        onClick={() => void setDone(r.id, !r.done)}
                        className={'rounded-lg px-3 py-1.5 text-sm font-bold ' + (r.done ? 'border border-line text-ink-soft' : 'bg-ink text-white')}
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
