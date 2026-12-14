import { useEffect, useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { adminDemo, checkAdmin, type AdminAccess } from '../../lib/admin'
import { hasServer } from '../../lib/api'
import { logout, useLoggedIn } from '../../lib/auth'
import Inquiries from './Inquiries'
import Reports from './Reports'

type Tab = 'inquiries' | 'reports'

const TABS: { key: Tab; name: string }[] = [
  { key: 'inquiries', name: '고객센터 문의' },
  { key: 'reports', name: '오류 신고' },
]

/**
 * /admin — 운영자 화면: 고객센터 문의에 답하기, 문제·내용 오류 신고 보기.
 * 랜딩 메뉴에는 링크가 없고 검색에도 안 잡히게 한다 (noindex).
 * 들어오는 길: 웹의 보통 로그인(앱과 같은 계정) → 서버가 **마스터 계정**이라고 답해야 열린다 (lib/admin checkAdmin).
 * 서버에 그 확인이 아직 없어서, 지금은 시연 모드(pnpm dev · VITE_ADMIN_DEMO=1)에서만 시연 데이터로 열리고 운영 사이트에서는 '준비 중'이다.
 */
export default function Admin() {
  const [tab, setTab] = useState<Tab>('inquiries')
  // 탭마다 '답을 기다림 · 처리 전' 수
  const [counts, setCounts] = useState<Record<Tab, number>>({ inquiries: 0, reports: 0 })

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
  const noServerDemo = adminDemo() && !hasServer()
  const [access, setAccess] = useState<AdminAccess | 'checking'>('checking')
  useEffect(() => {
    if (!loggedIn || noServerDemo) return
    let alive = true
    // 다른 계정으로 다시 로그인했으면 처음부터 다시 묻는다
    setAccess('checking')
    void checkAdmin().then((a) => alive && setAccess(a))
    return () => {
      alive = false
    }
  }, [loggedIn, noServerDemo])

  if (!noServerDemo) {
    if (!loggedIn || access === 'login')
      return (
        <Gate title="운영자 로그인이 필요해요" text="마스터 계정으로 로그인하면 관리자 화면이 열려요.">
          <Link to="/login?next=/admin" className="rounded-xl bg-seal px-5 py-3 font-bold text-white">
            로그인
          </Link>
        </Gate>
      )
    if (access === 'checking') return <Gate title="확인하는 중…" />
    if (access === 'forbidden')
      return (
        <Gate title="이 계정으로는 볼 수 없어요" text="관리자 화면은 마스터 계정만 볼 수 있어요. 마스터 계정으로 다시 로그인해 주세요.">
          <button type="button" onClick={() => void logout()} className="rounded-xl bg-seal px-5 py-3 font-bold text-white">
            로그아웃하고 다시 로그인
          </button>
        </Gate>
      )
    // 서버에 운영자 확인이 아직 없다: 시연 모드에서만 시연 데이터로 연다
    if (access === 'unready' && !adminDemo()) return <Gate title="관리자 화면은 준비 중이에요" text="서버에 운영자 확인이 연결되면 열려요." />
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
              {counts[t.key] > 0 && <span className={'ml-2 rounded-full px-2 py-0.5 text-xs font-bold tabular-nums ' + (tab === t.key ? 'bg-white text-ink' : 'bg-pen text-white')}>{counts[t.key]}</span>}
            </button>
          ))}
        </nav>
        <span className="ml-auto rounded-md bg-[#fff4d6] px-3 py-1 text-sm text-[#7a5a00]">시연 데이터 — 서버에 연결되지 않았어요. 새로 고치면 처음으로 돌아가요</span>
        {loggedIn && (
          <button type="button" onClick={() => void logout()} className="rounded-lg border border-line px-3 py-1.5 text-sm text-ink-soft">
            로그아웃
          </button>
        )}
      </header>
      <main className="min-h-0 flex-1">
        {/* 두 탭 모두 그려 두고 가린다: 다른 탭에 다녀와도 고른 대화·쓰던 답이 남고, 숫자도 계속 맞는다 */}
        <div className={tab === 'inquiries' ? 'h-full' : 'hidden'}>
          <Inquiries onCount={(n) => setCounts((c) => (c.inquiries === n ? c : { ...c, inquiries: n }))} />
        </div>
        <div className={tab === 'reports' ? 'h-full' : 'hidden'}>
          <Reports onCount={(n) => setCounts((c) => (c.reports === n ? c : { ...c, reports: n }))} />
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
