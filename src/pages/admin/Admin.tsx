import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { Link, Navigate } from 'react-router'
import { adminDemo, checkAdmin, createAdminApi, type AdminAccess } from '../../lib/admin'
import { logout, useLoggedIn } from '../../lib/auth'
import Inquiries from './Inquiries'
import Reports from './Reports'

type Tab = 'inquiries' | 'reports'

const TABS: { key: Tab; name: string }[] = [
  { key: 'inquiries', name: '고객센터 문의' },
  { key: 'reports', name: '오류 신고' },
]

/** 운영자 전용 문의·신고 화면. 운영자 등록은 교재 마스터 권한과 별개다. */
export default function Admin() {
  const [tab, setTab] = useState<Tab>('inquiries')
  // 탭마다 '답을 기다림 · 처리 전' 수
  const [counts, setCounts] = useState<Record<Tab, number | string>>({ inquiries: 0, reports: 0 })

  // 검색 엔진에 안 잡히게
  useEffect(() => {
    const meta = document.createElement('meta')
    meta.name = 'robots'
    meta.content = 'noindex, nofollow'
    document.head.appendChild(meta)
    const title = document.title
    document.title = '기출비급 관리자'
    return () => {
      meta.remove()
      document.title = title
    }
  }, [])

  const loggedIn = useLoggedIn()
  // 서버 없이 개발할 때(시연)는 로그인할 곳이 없어서 바로 연다
  const noServerDemo = adminDemo()
  const [access, setAccess] = useState<AdminAccess | 'checking'>('checking')
  const admin = useMemo(() => createAdminApi(setAccess), [])
  const [retry, setRetry] = useState(0)
  useEffect(() => {
    if (!loggedIn || noServerDemo) return
    let alive = true
    // 다른 계정으로 다시 로그인했으면 처음부터 다시 묻는다
    setAccess('checking')
    void checkAdmin().then((a) => alive && setAccess(a))
    return () => {
      alive = false
    }
  }, [loggedIn, noServerDemo, retry])

  if (!noServerDemo) {
    if (!loggedIn || access === 'login')
      return (
        <Gate title="운영자 로그인이 필요해요" text="운영자로 등록된 구글 계정으로 로그인해 주세요.">
          <Link to="/login?next=/admin" className="rounded-xl bg-seal px-5 py-3 font-bold text-white">
            로그인
          </Link>
        </Gate>
      )
    if (access === 'checking') return <Gate title="확인하는 중…" />
    if (access === 'forbidden')
      return (
        <Gate title="이 계정으로는 볼 수 없어요" text="운영자로 등록된 구글 계정으로 다시 로그인해 주세요.">
          <button type="button" onClick={() => void logout()} className="rounded-xl bg-seal px-5 py-3 font-bold text-white">
            로그아웃하고 다시 로그인
          </button>
        </Gate>
      )
    if (access === 'signup') return <Navigate to="/signup?next=/admin" replace />
    if (access === 'unready')
      return (
        <Gate title="운영자 권한을 확인하지 못했어요">
          <button type="button" onClick={() => setRetry((n) => n + 1)} className="rounded-xl bg-seal px-5 py-3 font-bold text-white">
            다시 시도
          </button>
        </Gate>
      )
  }

  return (
    <div className="flex h-dvh min-w-[960px] flex-col bg-[#f4f4f1] text-[15px] text-ink">
      <header className="flex flex-none items-center gap-6 border-b border-line bg-white px-6 py-3">
        <b className="text-lg">기출비급 관리자</b>
        <nav aria-label="관리자 메뉴" className="flex gap-1">
          {TABS.map((t) => (
            <button
              key={t.key}
              type="button"
              aria-current={tab === t.key ? 'page' : undefined}
              onClick={() => setTab(t.key)}
              className={'rounded-lg px-4 py-2 ' + (tab === t.key ? 'bg-ink font-bold text-white' : 'text-ink-soft hover:bg-[#f1f0eb]')}
            >
              {t.name}
              {Boolean(counts[t.key]) && <span className={'ml-2 rounded-full px-2 py-0.5 text-xs font-bold tabular-nums ' + (tab === t.key ? 'bg-white text-ink' : 'bg-pen text-white')}>{counts[t.key]}</span>}
            </button>
          ))}
        </nav>
        <div className="ml-auto" />
        {noServerDemo && <span className="rounded-md bg-[#fff4d6] px-3 py-1 text-sm text-[#7a5a00]">시연 데이터 — 서버에 연결되지 않았어요. 새로 고치면 처음으로 돌아가요</span>}
        {loggedIn && (
          <button type="button" onClick={() => void logout()} className="rounded-lg border border-line px-3 py-1.5 text-sm text-ink-soft">
            로그아웃
          </button>
        )}
      </header>
      <main className="min-h-0 flex-1">
        {/* 두 탭 모두 그려 두고 가린다: 다른 탭에 다녀와도 고른 대화·쓰던 답이 남고, 숫자도 계속 맞는다 */}
        <div className={tab === 'inquiries' ? 'h-full' : 'hidden'}>
          <Inquiries admin={admin} visible={tab === 'inquiries'} onCount={(n) => setCounts((c) => (c.inquiries === n ? c : { ...c, inquiries: n }))} />
        </div>
        <div className={tab === 'reports' ? 'h-full' : 'hidden'}>
          <Reports admin={admin} onCount={(n) => setCounts((c) => (c.reports === n ? c : { ...c, reports: n }))} />
        </div>
      </main>
    </div>
  )
}

/** 관리자 화면에 들어가기 전 안내 (로그인·권한 없음·준비 중) */
function Gate({ title, text, children }: { title: string; text?: string; children?: ReactNode }) {
  return (
    <div className="grid min-h-dvh place-items-center bg-desk px-4 text-center">
      <div>
        <h1 className="text-2xl font-bold">{title}</h1>
        {text && <p className="mt-2 text-ink-soft">{text}</p>}
        <div className="mt-8 flex justify-center gap-2">
          {children}
          <Link to="/" className="rounded-xl border border-line bg-white px-5 py-3 font-bold">
            홈으로
          </Link>
        </div>
      </div>
    </div>
  )
}
