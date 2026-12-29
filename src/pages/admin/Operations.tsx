import { RefundPanel } from './RefundPanel'
import { useEffect, useRef, useState, type ReactNode, type FormEvent } from 'react'
import { ApiError } from '../../lib/api'
import { X, Search, ChevronRight } from 'lucide-react'
import {
  cash,
  date,
  number,
  subjectName,
  subjects,
  useData,
  type Campaign,
  type Client,
  type Log,
  type Member,
  type Order,
  type Person,
  type Settings as Config,
} from './consoleApi'
import { Loading, type Props } from './Dashboard'

export function Modal({
  close,
  title,
  children,
  wide,
}: {
  close: () => void
  title: string
  children: ReactNode
  wide?: boolean
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = ref.current!
    el.showModal()
    return () => el.close()
  }, [])
  return (
    <dialog ref={ref} className={'admin-dialog' + (wide ? ' wide' : '')} onCancel={close}>
      <div className="row">
        <h2>{title}</h2>
        <button aria-label="닫기" onClick={close}>
          <X size={20} />
        </button>
      </div>
      {children}
    </dialog>
  )
}
const names: Record<string, string> = {
  REPORT_DONE: '신고 처리',
  REPORT_REOPEN: '신고 다시 열기',
  TOPUP_REFUND: '추가 질문권 환불 기록',
  CREDIT: 'AI 보상 지급 / 회수',
  BOOK: '무료 교재 지급 / 연장',
  REVOKE_BOOK: '무료 교재 회수',
  SUSPEND: '이용 정지',
  RESUME: '정지 해제',
  LOGOUT: '모든 기기 로그아웃',
  CAMPAIGN: '초대코드 생성',
  STOP: '초대코드 중지',
  LECTURE_APPROVE: '강의 승인',
  LECTURE_REJECT: '강의 반려',
}
const orderNames: Record<string, string> = {
  PAID: '결제 완료',
  CANCELED: '취소',
  PARTIAL_CANCELED: '부분 취소',
  EXPIRED: '만료',
  READY: '대기',
  CONFIRMING: '승인 중',
  FAILED: '실패',
}
function duplicateOrder(order: Order) {
  return order.duplicate === 1 || order.duplicate === true
}

function History({ list }: { list: Log[] }) {
  return (
    <>
      {list.map((l, i) => (
        <div className="rank" key={i}>
          <span>
            {names[l.action]}　{l.detail}
            <small>
              {l.actor ? '운영자 #' + l.actor + ' → ' + (l.memberId ? '회원 #' + l.memberId : l.action.startsWith('LECTURE') ? '강의' : '이벤트') + ' · ' : ''}
              {l.reason}
            </small>
          </span>
          <small>{date(l.createdAt)}</small>
        </div>
      ))}
      {!list.length && <p>처리 이력이 없습니다.</p>}
    </>
  )
}

function Subject() {
  return (
    <select name="subject" aria-label="교재">
      {Object.keys(subjects).map((k) => (
        <option key={k} value={k}>
          {subjects[k]}
        </option>
      ))}
    </select>
  )
}
function useWrite(request: Client) {
  const [state, set] = useState('')
  const busy = useRef(false)
  const previous = useRef({ key: '', id: '' })
  async function write(path: string, payload: object, message: string, done: () => void) {
    if (busy.current || !window.confirm(message)) return
    busy.current = true
    const key = path + JSON.stringify(payload)
    if (previous.current.key !== key) previous.current = { key, id: crypto.randomUUID() }
    set('처리 중…')
    try {
      await request(path, { ...payload, requestId: previous.current.id })
      previous.current.key = ''
      set('처리했습니다.')
      done()
    } catch (e) {
      if (e instanceof ApiError && e.code === 'PASS_CANCEL_PASS_FIRST') {
        set('이 단권으로 할인받은 패스가 남아 있어요. 패스 주문의 취소 여부를 먼저 확인해 주세요.')
      } else set(e instanceof Error ? e.message : '처리 결과를 확인해 주세요.')
    } finally {
      busy.current = false
    }
  }
  return { write, state, working: state === '처리 중…' }
}
type Go = (tab: 'members' | 'orders' | 'archive', q: string) => void
type Details = { request: Client; id: string; go: Go; close: () => void; refresh: () => void }
type Topup = {
  id: number | string; memberId: number | string; orderId: string; store: string; productId: string
  questions: number; unused: number; paidWon: number | null; refundableWon: number | null
  status: string; sandbox: boolean; purchasedAt: string
}

function TopupHistory({ id, request, refresh }: Pick<Details, 'id' | 'request' | 'refresh'>) {
  const [open, setOpen] = useState(false)
  const [recorded, setRecorded] = useState<string[]>([])
  const { write, working, state } = useWrite(request)
  const list = useData<Topup[]>(request, open ? 'members/' + id + '/topups' : '')
  if (!open) return <button className="btn" onClick={() => setOpen(true)}>질문권 구매 내역 보기</button>
  if (!list.data) return <Loading {...list} />
  if (!Array.isArray(list.data) || list.data.some(t => !t || String(t.memberId) !== String(id))) {
    return <p role="alert">회원과 질문권 구매 내역을 확인해 주세요.</p>
  }
  return <section>
    <h3>추가 질문권 구매 내역</h3>
    {!list.data.length && <p>구매 내역 없음</p>}
    {list.data.map(t => {
      const key = String(t.id)
      const allowed = t.store === 'GOOGLE' && t.status === 'GRANTED' && !recorded.includes(key) &&
        /^[1-9][0-9]*$/.test(key) && (typeof t.id === 'string' || Number.isSafeInteger(t.id)) &&
        !!t.orderId && Number.isSafeInteger(t.unused) && t.unused >= 0 && t.unused <= t.questions
      function record(e: FormEvent<HTMLFormElement>) {
        e.preventDefault()
        const data = new FormData(e.currentTarget)
        const reason = String(data.get('reason') ?? '').trim()
        if (!allowed || data.get('confirmed') !== 'on' || !reason || reason.length > 200) return
        void write('topups/' + key + '/refund-record', { reason },
          (t.sandbox ? '[테스트] ' : '') + t.orderId + ' · Google Play 환불을 기록하고 이 구매의 남은 질문권을 모두 회수할까요? 추가 송금은 없습니다.',
          () => {
            setRecorded(prev => [...prev, key])
            list.reload()
            refresh()
          })
      }
      return <article className="refund-detail" key={key}>
        <strong>{t.sandbox && '[테스트] '}{t.store} · {t.questions}개 중 {t.unused}개 남음</strong>
        <p>{date(t.purchasedAt)} · {t.orderId} · {t.productId} · {t.status}</p>
        <p>{t.store === 'GOOGLE' ? '설정가 기준 예상 결제액' : '결제액'} {t.paidWon == null ? '미확인' : number(t.paidWon) + '원'}
          {' · '}예상 환불액 {t.refundableWon == null ? '미확인' : number(t.refundableWon) + '원'}</p>
        {allowed && <p className="warn">가격 변경이나 할인이 있으면 실제 금액과 다를 수 있습니다. Play Console에서 주문 번호와 실결제액을 대조하고 환불액을 확인해 주세요.</p>}
        {t.store === 'APPLE' && <p>Apple에서 환불 여부와 금액을 결정하며 처리 결과는 자동 반영됩니다.</p>}
        {allowed && <form onSubmit={record}>
          <label><input type="checkbox" name="confirmed" required /> Google Play에서 이 주문의 환불 완료를 확인했습니다</label>
          <div className="controls">
            <input name="reason" required pattern=".*\S.*" maxLength={200} aria-label="질문권 환불 사유" placeholder="사유 (개인정보 제외)" />
            <button className="btn" disabled={working}>Google 환불 기록</button>
          </div>
        </form>}
      </article>
    })}
    <p role="status">{state}</p>
  </section>
}

function Profile({ request, id, close, refresh, go }: Details) {
  const q = useData<Person>(request, 'members/' + id)
  const [type, choose] = useState('CREDIT')
  const { write, state, working } = useWrite(request)
  const s = q.data,
    m = s?.member
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = e.currentTarget,
      f = new FormData(form)
    const amount = Number(f.get('amount'))
    if (type === 'CREDIT' && !amount) return
    const desc =
      type === 'CREDIT'
        ? amount > 0
          ? amount + '회분 지급'
          : -amount + '회분 회수'
        : type === 'BOOK'
          ? subjects[String(f.get('subject'))] + ' ' + amount + '일 지급'
          : names[type]
    void write(
      'members/' + id + '/actions',
      { action: type, amount, subject: f.get('subject'), grantId: f.get('grantId'), reason: f.get('reason') },
      (m?.nickname ?? id) + ' · ' + desc + ' 처리할까요?',
      () => {
        form.reset()
        choose('CREDIT')
        q.reload()
        refresh()
      },
    )
  }
  return (
    <Modal close={close} title={(m?.nickname || '회원') + ' · #' + id}>
      {!s || !m ? (
        <Loading {...q} />
      ) : (
        <>
          <p>
            {m.provider} · {m.suspended ? '이용 정지' : '정상'} · 가입 완료 {date(m.joinedAt)}
          </p>
          <div className="facts">
            <span>
              채점 <b>{number(m.grades)}회</b>
            </span>
            <span>
              AI 잔여 <b>약 {number(s.left)}회</b>
            </span>
            <button onClick={() => go('orders', m.id)}>
              교재 결제 <b>{number(m.paid)}원 ›</b>
            </button>
          </div>
          <TopupHistory key={id} id={id} request={request} refresh={() => { q.reload(); refresh() }} />
          <h3>보유 교재</h3>
          {s.books.map((b, i) => (
            <div className="rank" key={i}>
              {subjectName(b.subject)}
              <small>{b.grantId ? '무료 #' + b.grantId + ' · ' + date(b.untilAt) + '까지' : '구매'}</small>
            </div>
          ))}
          {!s.books.length && <p>보유 교재 없음</p>}
          {!m.protectedAccount && (
            <form className="controls" key={type} onSubmit={submit}>
              <h3>회원 조치</h3>
              <select aria-label="작업" value={type} onChange={(e) => choose(e.target.value)}>
                {[
                  'CREDIT',
                  'BOOK',
                  ...(s.books.some((b) => b.grantId) ? ['REVOKE_BOOK'] : []),
                  m.suspended ? 'RESUME' : 'SUSPEND',
                  'LOGOUT',
                ].map((k) => (
                  <option key={k} value={k}>
                    {names[k]}
                  </option>
                ))}
              </select>
              {type === 'CREDIT' && (
                <input
                  required
                  type="number"
                  name="amount"
                  min="-10000"
                  max="10000"
                  placeholder="회분 (회수는 음수)"
                  aria-label="AI 보상량"
                />
              )}
              {type === 'BOOK' && (
                <>
                  <Subject />
                  <input required name="amount" type="number" min="1" max="366" placeholder="이용 일수" />
                </>
              )}
              {type === 'REVOKE_BOOK' && (
                <select name="grantId">
                  {s.books
                    .filter((b) => b.grantId)
                    .map((b) => (
                      <option key={b.grantId} value={b.grantId!}>
                        {subjectName(b.subject)} #{b.grantId}
                      </option>
                    ))}
                </select>
              )}
              <input required name="reason" maxLength={200} placeholder="처리 사유 (개인정보 제외)" />
              <button disabled={working} className="btn primary">
                확인 후 적용
              </button>
            </form>
          )}
          <p role="status">{state}</p>
          <h3>최근 작업</h3>
          <History list={s.history} />
          <h3>최근 AI 변동 · 원가 기준</h3>
          {s.usage.map((u, i) => (
            <div className="rank" key={i}>
              {u.source === 'USE' ? '사용' : u.source === 'ADMIN' ? '보상' : u.source === 'CANCEL' ? '회수' : '지급'}{' '}
              {cash(u.delta)}
              <span>잔액 {cash(u.balance)}</span>
              <small>{date(u.createdAt)}</small>
            </div>
          ))}
          {!s.usage.length && <p>기록 시작 이후 변동 없음</p>}
        </>
      )}
    </Modal>
  )
}
function Receipt({ request, id, close, go, refresh }: Details) {
  const q = useData<{ order: Order; events: { event: string; createdAt: string }[] }>(
    request,
    'orders/' + encodeURIComponent(id),
  )
  const config = useData<Config>(request, 'settings')
  const o = q.data?.order
  return (
    <Modal title={'주문 ' + id} close={close}>
      {o ? (
        <>
          <h3>
            {o.product} · {orderNames[o.status]}
          </h3>
          <p>
            {date(o.createdAt)} · {o.method} · 지급 교재 {o.books}권
          </p>
          <p>
            주문 {number(o.amount)}원 · 취소 {number(o.canceled)}원　{o.failure}
          </p>
          {duplicateOrder(o) && (
            <p role="alert" className="font-bold text-seal-deep">
              중복 결제 확인 필요 · 같은 회원의 다른 주문과 결제·교재 지급 내역을 대조해 주세요. 자동 환불되지 않습니다.
            </p>
          )}
          {o.memberId && (
            <button className="btn" onClick={() => go('members', o.memberId!)}>
              회원 #{o.memberId} 보기
            </button>
          )}
          {!o.memberId && o.orderMemberId && (
            <button className="btn" onClick={() => go('archive', o.orderMemberId!)}>탈퇴 회원 보관 문의 열기 (열람 기록)</button>
          )}
          <h3>거래 내역</h3>
          {q.data?.events.map((v, i) => (
            <div className="rank" key={i}>
              {v.event}
              <small>{date(v.createdAt)}</small>
            </div>
          ))}
          {o.status === 'PAID' || o.status === 'PARTIAL_CANCELED' ? (
            <RefundPanel key={id} order={o} request={request} enabled={config.data?.refund === true}
              refresh={() => { q.reload(); refresh() }} />
          ) : <p>환불할 수 있는 주문 상태가 아닙니다.</p>}
        </>
      ) : (
        <Loading {...q} />
      )}
    </Modal>
  )
}
export function Directory({
  request,
  revision,
  kind,
  initial,
  go,
}: Props & { kind: 'members' | 'orders'; initial: string; go: Go }) {
  const [search, setSearch] = useState(initial),
    [query, setQuery] = useState(initial),
    [page, move] = useState(0),
    [id, select] = useState(kind === 'members' ? initial : '')
  const path = kind + '?q=' + encodeURIComponent(query) + '&page=' + page
  const q = useData<{ items: (Order | Member)[]; more: boolean }>(request, path, revision)
  const members = kind === 'members'
  const Detail = members ? Profile : Receipt
  return (
    <section className="box">
      <form
        className="controls"
        onSubmit={(e) => {
          e.preventDefault()
          move(0)
          setQuery(search)
          q.reload()
        }}
      >
        <input
          className="grow"
          placeholder="닉네임, 회원 ID 또는 주문번호"
          value={search}
          maxLength={64}
          onChange={(e) => setSearch(e.target.value)}
        />
        <button className="btn primary">
          <Search size={16} /> 검색
        </button>
      </form>
      {q.data ? (
        <>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  {(members
                    ? ['회원', '로그인', '최근 채점', '채점 수', 'AI 차감', '교재 순결제', '상태', '']
                    : ['주문번호', '회원', '상품', '주문 금액', '취소액', '상태', '지급', '']
                  ).map((h) => (
                    <th key={h}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {q.data.items.map((m) => (
                  <tr key={m.id} onClick={() => select(m.id)}>
                    {'provider' in m ? (
                      <>
                        <td>
                          <b>{m.nickname || '가입 중'}</b>
                          <small>#{m.id}</small>
                        </td>
                        <td>{m.provider}</td>
                        <td>{date(m.lastGrade)}</td>
                        <td>{m.grades}회</td>
                        <td>{m.charged}건</td>
                        <td>{number(m.paid)}원</td>
                        <td>{m.suspended ? '이용 정지' : m.protectedAccount ? '내부' : '정상'}</td>
                      </>
                    ) : (
                      <>
                        <td>
                          {m.id}
                          <small>{date(m.createdAt)}</small>
                        </td>
                        <td>{m.nickname || '—'}</td>
                        <td>{m.product}</td>
                        <td>{number(m.amount)}원</td>
                        <td>{number(m.canceled)}원</td>
                        <td>
                          {orderNames[m.status]}
                          {duplicateOrder(m) && <div className="font-bold text-seal-deep">중복 결제 확인 필요</div>}
                        </td>
                        <td>{m.books}권</td>
                      </>
                    )}
                    <td>
                      <button aria-label={m.id + ' 상세'}>
                        <ChevronRight size={16} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {!q.data.items.length && <p className="quiet">표시할 결과가 없습니다.</p>}
          <div className="pager">
            <button className="btn" disabled={!page} onClick={() => move(page - 1)}>
              이전
            </button>{' '}
            {page + 1}{' '}
            <button className="btn" disabled={!q.data.more} onClick={() => move(page + 1)}>
              다음
            </button>
          </div>
        </>
      ) : (
        <Loading {...q} />
      )}
      {id && <Detail request={request} id={id} close={() => select('')} refresh={q.reload} go={go} />}
    </section>
  )
}

export function Campaigns({ request, revision }: Props) {
  const q = useData<Campaign[]>(request, 'campaigns', revision)
  const [choice, setChoice] = useState(true)
  const { write, state, working } = useWrite(request)
  return (
    <>
      <section className="box">
        <h2>무료 교재 초대코드</h2>
        <p>학생 선택형은 코드가 바뀌어도 계정과 전화번호당 한 번만 등록할 수 있습니다. 중지해도 지급한 교재는 유지됩니다.</p>
        <form
          className="controls"
          onSubmit={(e) => {
            e.preventDefault()
            const form = e.currentTarget
            const f = new FormData(form)
            void write(
              'campaigns',
              {
                code: String(f.get('code')).toUpperCase(),
                ...(choice
                  ? { months: Number(f.get('months')), listed: f.has('listed') }
                  : { subject: f.get('subject'), days: Number(f.get('days')) }),
                maxUses: Number(f.get('maxUses')),
                ...(f.get('deadline') ? { deadline: f.get('deadline') } : { validDays: 7 }),
              },
              f.has('listed') ? '이 코드를 랜딩페이지에 공개하고 등록을 시작할까요?' : '이 초대코드를 활성화할까요?',
              () => {
                form.reset()
                q.reload()
              },
            )
          }}
        >
          <label>
            코드
            <input name="code" required pattern="[a-zA-Z0-9_\-]{4,32}" maxLength={32} placeholder="영문·숫자 4~32자" />
          </label>
          <label>
            지급 방식
            <select value={choice ? 'choice' : 'fixed'} onChange={(e) => setChoice(e.target.value === 'choice')}>
              <option value="choice">학생이 한 과목 선택</option>
              <option value="fixed">관리자가 과목 지정</option>
            </select>
          </label>
          {choice ? (
            <>
              <label>
                무료 이용 개월 수
                <input required type="number" name="months" min="1" max="12" defaultValue="1" />
              </label>
              <label>
                <input type="checkbox" name="listed" /> 랜딩페이지에 공개
              </label>
            </>
          ) : (
            <>
              <label>지급 교재<Subject /></label>
              <label>
                교재 이용 일수
                <input required type="number" name="days" min="1" max="366" />
              </label>
            </>
          )}
          <label>
            사용 인원
            <input required type="number" name="maxUses" min="1" max="1000000" />
          </label>
          <label>
            등록 마감일 (비우면 7일간)
            <input type="date" name="deadline" />
          </label>
          <button className="btn primary" disabled={working}>
            코드 생성
          </button>
        </form>
        <p role="status">{state}</p>
      </section>
      <section className="box">
        <h2>최근 코드</h2>
        {q.data ? (
          q.data.map((c) => (
            <div className="rank" key={c.code}>
              <span>
                <b>{c.code}</b>
                <small>
                  {c.subject ? subjects[c.subject] + ' · ' + c.days + '일' : '학생 선택 · ' + c.months + '개월'}
                  {c.listed ? ' · 랜딩 공개' : ''} · 등록 종료 {date(c.expiresAt)}
                </small>
              </span>
              <b>
                {c.uses} / {c.maxUses}명
              </b>
              {!c.active ? (
                '중지'
              ) : new Date(c.expiresAt).getTime() < Date.now() ? (
                '만료'
              ) : (
                <button
                  className="btn"
                  disabled={working}
                  onClick={() => void write('campaigns/' + c.code + '/stop', {}, c.code + ' 등록을 중지할까요?', q.reload)}
                >
                  중지
                </button>
              )}
            </div>
          ))
        ) : (
          <Loading {...q} />
        )}
        {q.data?.length === 0 && <p>등록된 초대코드가 없습니다.</p>}
      </section>
    </>
  )
}

export function Settings({ request, revision }: Props) {
  const cfg = useData<Config>(request, 'settings', revision)
  const log = useData<Log[]>(request, 'actions', revision)
  return (
    <>
      <section className="box">
        <h2>서버 운영 상태</h2>
        {cfg.data ? (
          <>
            <div className="facts">
              {(['상품별 AI 자동 지급', '어드민 환불', '이상 알림'] as const).map((v, i) => (
                <span key={v}>
                  {v}
                  <b>{[cfg.data!.automatic, cfg.data!.refund, cfg.data!.alerts][i] ? '활성' : '비활성'}</b>
                </span>
              ))}
            </div>
            {cfg.data.issues.map((v) => (
              <p key={v}>{v}</p>
            ))}
          </>
        ) : (
          <Loading {...cfg} />
        )}
      </section>
      <section className="box">
        <h2>운영자 작업 이력 · 최근 100건</h2>
        {log.data ? <History list={log.data} /> : <Loading {...log} />}
      </section>
    </>
  )
}
