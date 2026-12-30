import { useState } from 'react'
import {
  ArrowRight,
  Inbox,
  Flag,
  Users,
  UserRoundPlus,
  Repeat2,
  Wallet,
  Coins,
  Tickets,
  ChartNoAxesCombined,
} from 'lucide-react'
import { cash, date, number, useData, type Client, type Day, type Stats } from './consoleApi'

export type Props = { request: Client; days: number; revision: number }
export function Loading({ error, reload }: { error?: string; reload: () => void }) {
  return (
    <div className="box quiet" role="status">
      {error || '불러오는 중…'}{' '}
      {error && (
        <button className="btn" onClick={reload}>
          다시 시도
        </button>
      )}
    </div>
  )
}
const colors = ['#a62c3c', '#e28751', '#315774', '#82aa9f']
const sum = (a: Day[], k: keyof Omit<Day, 'day'>) => a.reduce((n, d) => n + d[k], 0)
const pct = (n: number, d: number) => (d ? number((100 * n) / d) + '%' : '—')
function values(days: Day[]) {
  const group = sum(days, 'cohort')
  return [
    sum(days, 'joined'),
    sum(days, 'active') / days.length,
    group ? (100 * sum(days, 'retained')) / group : null,
    sum(days, 'sales'),
    sum(days, 'cost'),
  ]
}
const units = ['명', '명', '%', '원', 'USD', '%']
const format = (n: number | null, k: number) => (n === null ? '—' : k === 4 ? cash(n) : number(n) + units[k])
function Trend({ s, labels }: { s: Stats; labels: string[] }) {
  const [k, setK] = useState(1)
  const [hover, setHover] = useState<number | null>(null)
  const a = s.current,
    b = s.previous
  const nums = [a, b].map((days) => days.map((day) => values([day])[k]))
  const max = Math.max(1, ...nums.flat().map((n) => n ?? 0))
  const min = Math.min(0, ...nums.flat().map((n) => n ?? 0))
  const x = (i: number) => (a.length === 1 ? 300 : 16 + (568 * i) / (a.length - 1))
  const y = (n: number) => 168 - (148 * (n - min)) / (max - min)
  const ix = hover === null || hover >= a.length ? a.length - 1 : hover
  return (
    <section className="box trend">
      <div className="row">
        <h2>일별 추이</h2>
        <select aria-label="추이 항목" value={k} onChange={(e) => setK(+e.target.value)}>
          {labels.slice(0, 5).map((s, i) => (
            <option key={i} value={i}>
              {s.replace('일평균 ', '')}
            </option>
          ))}
        </select>
      </div>
      <div className="legend">
        <span>
          ● {a[ix].day.slice(5)}　{format(nums[0][ix], k)}
        </span>
        <span>
          ● {b[ix].day.slice(5)}　{format(nums[1][ix], k)}
        </span>
      </div>
      <svg
        viewBox="0 0 600 202"
        className="chart"
        role="img"
        aria-label={labels[k] + ' 일별 추이'}
        onMouseLeave={() => setHover(null)}
      >
        {[20, 57, 94, 131, 168].map((n) => (
          <line key={n} x1="8" x2="592" y1={n} y2={n} stroke="#ebedf0" strokeDasharray="4 4" />
        ))}
        {[1, 0].map((j) => (
          <g key={j} stroke={j ? '#aab6c7' : '#ad293c'}>
            <path
              fill="none"
              strokeWidth="2.8"
              strokeDasharray={j ? '5 5' : undefined}
              d={nums[j]
                .map((n, i) => (n === null ? '' : (i === 0 || nums[j][i - 1] === null ? 'M' : 'L') + x(i) + ' ' + y(n)))
                .join(' ')}
            />
            {nums[j].map(
              (n, i) =>
                n !== null && <circle key={i} cx={x(i)} cy={y(n)} r={i === ix ? 5 : 2.8} strokeWidth="2.5" fill="white" />,
            )}
          </g>
        ))}
        {a.map((d, i) => (
          <g key={i}>
            {(a.length <= 7 || i % 6 === 0 || i === a.length - 1) && (
              <text x={x(i)} y="195" textAnchor="middle" fill="#667085" fontSize="13">
                {d.day.slice(5).replace('-', '/')}
              </text>
            )}
            <rect
              x={x(i) - 300 / a.length}
              width={600 / a.length}
              height="182"
              fill="transparent"
              onMouseEnter={() => setHover(i)}
              onClick={() => setHover(i)}
            >
              <title>
                {d.day} {format(nums[0][i], k)}
              </title>
            </rect>
          </g>
        ))}
      </svg>
    </section>
  )
}
function Mix({ s }: { s: Stats }) {
  const total = s.features.reduce((n, f) => n + f.count, 0)
  let edge = 0
  const slices = s.features
    .map((f, i) => {
      const start = edge
      edge += (100 * f.count) / total
      return colors[i] + ' ' + start + '% ' + edge + '%'
    })
    .join(',')
  return (
    <section className="box">
      <h2>기능별 AI 사용</h2>
      <div className="mix">
        <div className="donut" style={{ background: slices ? 'conic-gradient(' + slices + ')' : '#e8ecf0' }}>
          <div>
            <strong>{number(total)}</strong>
            <small>차감 건수</small>
          </div>
        </div>
        <div className="mix-rows">
          {s.features.map((f, i) => (
            <div key={f.name} title={number(f.count) + '건'}>
              <i style={{ background: colors[i] }} />
              {f.name}
              <b>{pct(f.count, total)}</b>
            </div>
          ))}
          {!total && '이 기간에 차감된 요청이 없습니다.'}
        </div>
      </div>
    </section>
  )
}
export function Dashboard({
  request,
  days,
  revision,
  ai,
  counts,
  go,
}: Props & {
  ai: boolean
  counts?: { inquiries: number; reports: number }
  go: (t: 'reports' | 'inquiries' | 'ai') => void
}) {
  const q = useData<Stats>(request, 'dashboard?days=' + days, revision)
  const s = q.data
  if (!s) return <Loading {...q} />
  if (!s.current?.length || s.current.length !== s.previous?.length) {
    return <section className="box" role="status">
      <p>비교할 기간의 일별 통계가 아직 준비되지 않았습니다.</p>
      <button className="btn" onClick={q.reload}>다시 불러오기</button>
    </section>
  }
  const d = s.depletion
  const labels = [
    '신규 가입',
    days === 1 ? '학습 DAU' : '일평균 학습 DAU',
    '7일 학습 유지율',
    '교재 순결제액',
    'AI 추정 원가',
    '소진 후 추가 결제율',
  ]
  const current = values(s.current),
    previous = values(s.previous)
  const icons = [UserRoundPlus, Users, Repeat2, Wallet, Coins, Tickets]
  const foot = [
    '가입 완료 기준',
    '하루 한 번 이상 채점',
    '첫 채점 7일 뒤 재채점',
    '웹 승인액 − 취소액',
    '모델별 토큰 단가 기준',
    '최초 소진 후 168시간',
  ]
  return (
    <>
      <div className="row caption">
        <b>
          {s.current[0].day} — {s.current.at(-1)?.day}
        </b>
        <span>{date(s.asOf)} 기준 · 한국 시각</span>
      </div>
      {ai ? (
        <div className="tiles duo">
          <section className="box">
            <h2>학생별 사용량</h2>
            <p className="bigline">
              평균 {s.users ? number(s.average) : '—'}건 <small>중앙값 {s.users ? number(s.median) : '—'}건</small>
            </p>
            <p>기간 중 한 번 이상 차감된 학생 {number(s.users)}명 기준</p>
          </section>
          <section className="box">
            <h2>기본 제공량 소진</h2>
            <p className="bigline">{d ? pct(d.exhausted, d.eligible) : '집계 대기'}</p>
            <p>
              {d
                ? '30일 이내 소진 · 소요 기간 중앙값 ' + (d.medianDays == null ? '—' : number(d.medianDays)) + '일'
                : '상품별 기본량 지급 이력이 필요합니다.'}
            </p>
          </section>
          <Mix s={s} />
          <section className="box">
            <h2>첫 구매 후 30일 · 구매자 1인당</h2>
            <p className="bigline">
              {s.buyers ? number(s.revenuePerBuyer) + '원' : '—'} <small>교재 순결제액</small>
            </p>
            <p className="bigline">
              {s.buyers ? cash(s.costPerBuyer) : '—'} <small>AI 추정 원가</small>
            </p>
            <p>이 기간에 관찰 30일을 채운 첫 구매자 {number(s.buyers)}명 · 환율 및 수수료 제외</p>
          </section>
        </div>
      ) : (
        <>
          <div className="tiles">
            {labels.map((label, k) => {
              const Icon = icons[k],
                v = current[k],
                p = previous[k]
              const diff = v != null && p != null && p > 0 ? ((v - p) * 100) / p : null
              return (
                <div className="box metric" key={k}>
                  <div className="row">
                    {label}
                    <Icon size={18} />
                  </div>
                  <strong>{k === 5 ? (d?.topupReady ? pct(d.converted, d.observed) : '집계 대기') : format(v, k)}</strong>
                  <div className="meta">
                    {diff !== null && (
                      <em className={diff < 0 ? 'down' : ''}>
                        {diff > 0 ? '+' : ''}
                        {number(diff)}%
                      </em>
                    )}
                    {k === 5 && !d?.topupReady ? '스토어 결제 연동 전' : foot[k]}
                  </div>
                </div>
              )
            })}
          </div>
          <div className="charts">
            <Trend s={s} labels={labels} />
            <Mix s={s} />
          </div>
          <div className="tiles queue">
            {(
              [
                ['inquiries', '답변 대기', Inbox],
                ['reports', '미처리 신고', Flag],
                ['ai', 'AI 사용량 분석', ChartNoAxesCombined],
              ] as const
            ).map(([t, name, Icon]) => (
              <button key={t} className="box" onClick={() => go(t)}>
                <Icon size={19} />
                {name}
                <b>{t === 'ai' ? '상세 보기' : (counts?.[t] ?? '—') + '건'}</b>
                <ArrowRight size={16} />
              </button>
            ))}
          </div>
          <p className="hint">
            증감률은 직전 동일 기간 대비입니다. 7일 유지율은 전날까지 관찰을 마친 집단 기준입니다. 가입·결제는 기록 시작
            이후, 학습·AI는 현재 남은 기록을 집계합니다.
          </p>
        </>
      )}
    </>
  )
}
type Rank = { id: string; title: string; count: number }
export function Rankings({ request, days, revision }: Props) {
  const q = useData<Record<string, Rank[]>>(request, 'content/rankings?days=' + days, revision)
  if (!q.data) return <Loading {...q} />
  return (
    <div className="tiles duo">
      {['questions', 'reports'].map((k, i) => (
        <section className="box" key={k}>
          <h2>{i ? '오류 신고가' : 'AI 질문이'} 많은 문항 · 상위 20개</h2>
          {q.data![k].map((r, n) => (
            <div key={r.id} className="rank">
              <em>{n + 1}</em>
              <span>
                {r.title}
                <small>{r.id}</small>
              </span>
              <b>{number(r.count)}건</b>
            </div>
          ))}
          {!q.data![k].length && <p>해당 기간에 기록이 없습니다.</p>}
        </section>
      ))}
    </div>
  )
}
