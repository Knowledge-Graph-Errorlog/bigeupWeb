import { useEffect, useState } from 'react'

/** 서버가 발급한 커서를 필터별로 관리하고, 현재 쪽만 갱신한다. */
export function usePage<T extends { next: string | null }>(
  load: (filter?: boolean, cursor?: string) => Promise<T>,
  initial: boolean,
  interval: number,
) {
  const [query, setQuery] = useState<{ filter?: boolean; cursors: string[] }>({ filter: initial, cursors: [] })
  const [data, setData] = useState<T>()
  const [failed, setFailed] = useState(false)
  const [revision, setRevision] = useState(0)
  useEffect(() => {
    let active = true
    let timer: ReturnType<typeof setTimeout>
    async function poll() {
      try {
        const page = await load(query.filter, query.cursors.at(-1))
        if (!active) return
        setData(page)
        setFailed(false)
      } catch {
        if (active) setFailed(true)
      }
      if (active) timer = setTimeout(poll, interval)
    }
    void poll()
    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [load, query, interval, revision])

  const go = (filter: boolean | undefined, cursors: string[]) => {
    setData(undefined)
    setFailed(false)
    setQuery({ filter, cursors })
  }
  const next = data?.next
  const { filter, cursors } = query
  const refresh = () => setRevision((v) => v + 1)
  const controls = (
    <div className="flex flex-wrap items-center justify-center gap-3 text-sm">
      {failed && <button type="button" onClick={refresh} className="p-2 text-pen underline">갱신 실패 · 다시 시도</button>}
      {(cursors.length > 0 || next) && (
        <>
          <button type="button" disabled={!cursors.length} onClick={() => go(filter, cursors.slice(0, -1))} className="p-2 disabled:opacity-40">이전</button>
          {cursors.length + 1}쪽
          <button type="button" disabled={!next} onClick={() => next && go(filter, [...cursors, next])} className="p-2 disabled:opacity-40">다음</button>
        </>
      )}
    </div>
  )
  return { data, setData, filter, setFilter: (f?: boolean) => go(f, []), refresh, controls, failed, first: !cursors.length }
}
