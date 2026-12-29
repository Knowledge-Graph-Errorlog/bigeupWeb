import { useMemo, useState } from 'react'
import {
  Archive as ArchiveIcon,
  LayoutGrid,
  ChartNoAxesCombined,
  BookOpen,
  CirclePlay,
  Users,
  WalletCards,
  MessagesSquare,
  Flag,
  Ticket,
  Settings2,
  LogOut,
  RefreshCw,
  PanelLeft,
  ArrowUpRight,
} from 'lucide-react'
import type { AdminApi } from '../../lib/admin/types'
import { adminDemo, type AdminAccess } from '../../lib/admin'
import { logout } from '../../lib/auth'
import Archive from './Archive'
import Inquiries from './Inquiries'
import Reports from './Reports'
import { client, useData } from './consoleApi'
import { Dashboard, Rankings } from './Dashboard'
import Lectures from './Lectures'
import { Directory, Campaigns, Settings } from './Operations'
import './console.css'

const menu = [
  ['home', '대시보드', LayoutGrid],
  ['ai', 'AI 사용량 분석', ChartNoAxesCombined],
  ['content', '콘텐츠 분석', BookOpen],
  ['members', '회원 관리', Users],
  ['orders', '결제 관리', WalletCards],
  ['inquiries', '고객센터', MessagesSquare],
  ['reports', '오류 신고', Flag],
  ['lectures', '미승인 콘텐츠', CirclePlay],
  ['campaigns', '이벤트 관리', Ticket],
  ['archive', '보관 문의', ArchiveIcon],
  ['settings', '운영 설정', Settings2],
] as const
type Tab = (typeof menu)[number][0]
export default function Console({ admin, denied }: { admin: AdminApi; denied: (a: AdminAccess) => void }) {
  const [tab, select] = useState<Tab>('home')
  const [days, period] = useState(7)
  const [revision, refresh] = useState(0)
  const [collapsed, collapse] = useState(false)
  const [directory, search] = useState('')
  const [opened, open] = useState(false)
  const request = useMemo(() => client(denied, admin), [denied, admin])
  const demo = adminDemo()
  const { data: counts, reload: refreshCounts } = useData<{ inquiries: number; reports: number; lectures?: number }>(
    request,
    'pending-counts',
    revision,
    15000,
  )
  function go(to: Tab, q = '') {
    if (to === 'inquiries') open(true)
    search(q)
    select(to)
  }
  const props = { request, days, revision }
  return (
    <div className={'console ' + (collapsed ? 'folded' : '')}>
      <aside className="rail">
        <div className="wordmark">
          <span>비</span>
          <b>기출비급</b>
          <small>Admin</small>
        </div>
        <nav aria-label="관리자 메뉴">
          {menu.map(([key, label, Icon], i) => {
            const count = key === 'reports' || key === 'inquiries' || key === 'lectures' ? counts?.[key] : 0
            return (
              <div key={key}>
                {[1, 3, 9].includes(i) && <h4>{i === 1 ? '분석' : i === 3 ? '운영' : '관리'}</h4>}
                <button
                  title={label}
                  aria-label={label}
                  aria-current={tab === key ? 'page' : undefined}
                  onClick={() => go(key)}
                >
                  <Icon size={19} />
                  <span>{label}</span>
                  {!!count && <em>{count}</em>}
                </button>
              </div>
            )
          })}
        </nav>
        <div className="rail-end">
          <a href="/" title="웹사이트 열기">
            <ArrowUpRight size={17} />
            <span>기출비급 웹사이트</span>
          </a>
          {!demo && (
            <button onClick={() => void logout()} title="로그아웃">
              <LogOut size={17} />
              <span>로그아웃</span>
            </button>
          )}
        </div>
      </aside>
      <div className="work">
        <header className="bar">
          <button aria-label="메뉴 접기 또는 펼치기" onClick={() => collapse(!collapsed)}>
            <PanelLeft size={19} />
          </button>
          <h1>{menu.find((m) => m[0] === tab)?.[1]}</h1>
          {demo && <span className="pill">시연 데이터</span>}
          <div className="grow" />
          {['home', 'ai', 'content'].includes(tab) && (
            <div className="period">
              {[1, 7, 30].map((d) => (
                <button key={d} aria-pressed={days === d} onClick={() => period(d)}>
                  {d === 1 ? '오늘' : '최근 ' + d + '일'}
                </button>
              ))}
            </div>
          )}
          <button title="새로고침" onClick={() => refresh((n) => n + 1)}>
            <RefreshCw size={17} />
          </button>
          <div className="avatar">운영</div>
        </header>
        <main className="canvas">
          {opened && (
            <div className={tab === 'inquiries' ? 'support-pane' : 'hidden'}>
              <Inquiries
                viewMember={(id) =>
                  go(
                    'members',
                    id.replace(/^demo-(\d+)$/, (_, n) => String(100 + Number(n))),
                  )
                }
                admin={admin}
                visible={tab === 'inquiries'}
                onChange={refreshCounts}
              />
            </div>
          )}
          {tab === 'reports' && (
            <div className="support-pane">
              <Reports admin={admin} request={request} onChange={refreshCounts} />
            </div>
          )}
          {!['reports', 'inquiries'].includes(tab) && (
            <div className="sheet" key={tab}>
              {(tab === 'home' || tab === 'ai') && <Dashboard {...props} ai={tab === 'ai'} go={go} counts={counts} />}
              {tab === 'content' && <Rankings {...props} />}
              {(tab === 'members' || tab === 'orders') && (
                <Directory {...props} kind={tab} initial={directory} go={go} />
              )}
              {tab === 'lectures' && <Lectures request={request} revision={revision} onChange={refreshCounts} />}
              {tab === 'campaigns' && <Campaigns {...props} />}
              {tab === 'archive' && <Archive initial={directory} request={request} revision={revision} />}
              {tab === 'settings' && <Settings {...props} />}
            </div>
          )}
        </main>
      </div>
    </div>
  )
}
