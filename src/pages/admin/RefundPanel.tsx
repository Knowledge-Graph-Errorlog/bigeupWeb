import { useRef, useState, type FormEvent } from 'react'
import { ApiError } from '../../lib/api'
import { number, type Client, type Order } from './consoleApi'

const types = {
  UNOPENED: '미열람 전액 환불',
  TERMINATION: '중도해지',
  COMPANY_FAULT: '회사 귀책',
}
type Kind = keyof typeof types
type Quote = {
  orderId: string; type: Kind; requestedOn: string
  paidAmount: number; canceledAmount: number; refundAmount: number; deduction: number
  usedDays: number; totalDays: number; paidOn: string; openedOn: string | null; useUntil: string
  creditsIssued: number; creditsLeft: number; partialCancelable: boolean | null; bankTransfer: boolean
  duplicate: boolean; refundsBefore: number; solvedSincePaid: number
  conversionOrderId: string | null; blocked: string | null
}

function today() {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul' }).format(new Date())
}

function valid(q: Quote, order: Order, type: Kind, day: string) {
  return q?.orderId === order.id && q.type === type && q.requestedOn === day &&
    q.paidAmount === order.amount && q.canceledAmount === order.canceled &&
    [q.paidAmount, q.canceledAmount, q.deduction, q.usedDays, q.totalDays, q.creditsIssued, q.creditsLeft, q.solvedSincePaid, q.refundsBefore]
      .every(value => Number.isSafeInteger(value) && value >= 0) &&
    Number.isSafeInteger(q.refundAmount) && q.refundAmount >= 0 && q.refundAmount <= order.amount - order.canceled &&
    typeof q.bankTransfer === 'boolean' && (q.blocked === null || typeof q.blocked === 'string') &&
    (q.conversionOrderId === null || typeof q.conversionOrderId === 'string')
}

function Details({ q }: { q: Quote }) {
  return <div className="refund-detail">
    <strong>예상 환불액 {number(q.refundAmount)}원</strong>
    <p>결제 {number(q.paidAmount)}원 · 기존 취소 {number(q.canceledAmount)}원 · 이용 공제 {number(q.deduction)}원</p>
    <p>이용 기간 {q.paidOn} ~ {q.useUntil} · 첫 열람 {q.openedOn ?? '기록 없음'}</p>
    <p>이용 {q.usedDays}일 / 전체 {q.totalDays}일 · 결제일 0시부터 풀이 {q.solvedSincePaid}회 (결제 전 포함 가능)</p>
    <p>기본 질문권 {q.creditsIssued}개 중 {q.creditsLeft}개 남음 · 다른 주문 환불 {q.refundsBefore}건</p>
    {q.duplicate && <p className="warn">중복 결제 여부를 다른 주문과 대조해 주세요.</p>}
    {!q.openedOn && q.solvedSincePaid > 0 && <p className="warn">열람 기록 없이 풀이가 있어요. 실제 이용 내역을 확인해 주세요.</p>}
    {q.type === 'TERMINATION' && <p>중도해지 대상인지 확인 후 처리해 주세요.</p>}
    {q.conversionOrderId && <p className="warn">전환 주문 {q.conversionOrderId}을 먼저 처리해 주세요.</p>}
    {q.blocked && <p role="alert" className="warn">{q.blocked}</p>}
  </div>
}

// 환불액·처리 방식은 항상 서버가 계산한다. 계산 결과는 한 번의 처리 시도에만 사용한다.
export function RefundPanel({ order, request, enabled, refresh }: {
  order: Order; request: Client; enabled: boolean; refresh: () => void
}) {
  const [kind, setKind] = useState<Kind>('UNOPENED')
  const [day, setDay] = useState(today)
  const [quote, setQuote] = useState<Quote>()
  const [status, setStatus] = useState('')
  const [working, setWorking] = useState(false)
  const [locked, setLocked] = useState(false)
  const lock = useRef(false)
  const path = 'orders/' + encodeURIComponent(order.id)
  const reset = () => { setQuote(undefined); setStatus('') }

  async function calculate(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (locked || lock.current || !day || day > today()) return
    lock.current = true
    setWorking(true)
    reset()
    try {
      const q = await request<Quote>(path + '/refund?' + new URLSearchParams({ type: kind, requestedOn: day }))
      if (!valid(q, order, kind, day)) {
        setStatus('주문 내역과 계산 결과가 달라요. 주문을 다시 확인해 주세요.')
        refresh()
        return
      }
      setQuote(q)
    } catch (err) {
      setStatus(err instanceof ApiError ? err.message : '환불액을 조회하지 못했습니다.')
    } finally {
      lock.current = false
      setWorking(false)
    }
  }

  const q = quote && valid(quote, order, kind, day) ? quote : undefined
  const missingPayment = q && q.refundAmount > 0 && typeof q.partialCancelable !== 'boolean'
  const allowed = enabled && q && q.blocked === null && q.conversionOrderId === null && !missingPayment && !locked
  const action = q?.bankTransfer ? '직접 송금 기록' : q?.refundAmount === 0 ? '0원 이용 종료' : '환불 처리'

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!allowed || !q || lock.current || working) return
    const data = new FormData(e.currentTarget)
    const reason = String(data.get('reason') ?? '').trim()
    if (!reason || reason.length > 100) return setStatus('처리 사유를 1~100자로 입력해 주세요.')
    const sentOn = String(data.get('sentOn') ?? '')
    if (q.bankTransfer && (data.get('sent') !== 'on' || !sentOn || sentOn < q.paidOn || sentOn > today())) {
      return setStatus('실제 송금일과 송금 완료 여부를 확인해 주세요.')
    }
    if (!window.confirm([order.id, types[kind], number(q.refundAmount) + '원', action].join(' · ') +
        (q.bankTransfer ? '\n이미 송금한 내역만 기록합니다. 추가 송금은 없습니다.' : '') +
        '\n이 주문으로 받은 교재와 남은 기본 질문권이 회수됩니다. 계속할까요?')) return
    lock.current = true
    setWorking(true)
    reset()
    const uncertain = '처리 결과가 아직 확인되지 않았습니다. 다시 처리하지 말고 10분 뒤 주문 내역을 확인해 주세요.'
    try {
      const refund = { requestId: crypto.randomUUID(), reason, type: kind, requestedOn: day, expectedAmount: q.refundAmount }
      const result = await request<{orderId: string; status: string}>(path + (q.bankTransfer ? '/manual-refund' : '/cancel'),
        q.bankTransfer ? { refund, sentOn } : refund)
      setLocked(true)
      setStatus(result?.orderId === order.id && ['PARTIAL_CANCELED', 'CANCELED'].includes(result.status)
        ? action + ' 완료' : uncertain)
      refresh()
    } catch (err) {
      if (err instanceof ApiError && err.code === 'PASS_REFUND_CHANGED') {
        setStatus('환불 금액이 바뀌어 중단했습니다. 주문을 확인하고 다시 계산해 주세요.')
        refresh()
      } else if (err instanceof ApiError && err.code === 'PASS_REFUND_REJECTED') {
        setStatus('결제사에서 거절했습니다. 주문을 확인하고 환불 방법을 다시 조회해 주세요.')
      } else if (err instanceof ApiError && err.status < 500 && err.status > 0 && err.code !== 'PASS_CANCEL_IN_PROGRESS') {
        setStatus(err.message)
      } else {
        setLocked(true)
        setStatus(uncertain)
      }
    } finally {
      lock.current = false
      setWorking(false)
    }
  }

  return <section aria-label="교재 환불">
    <h3>교재 환불</h3>
    <form onSubmit={calculate} className="controls">
      <label>환불 유형<select disabled={working || locked} value={kind} onChange={e => { reset(); setKind(e.target.value as Kind) }}>
        {Object.entries(types).map(([v,label]) => <option key={v} value={v}>{label}</option>)}
      </select></label>
      <label>신청일 (한국 시간)<input disabled={working || locked} type="date" required max={today()} value={day}
        onChange={e => { reset(); setDay(e.target.value) }} /></label>
      <button className="btn" disabled={working || locked}>환불액 계산</button>
    </form>
    {q && <Details q={q} />}
    {!enabled && <p>환불 계산만 가능합니다. 서버에서 환불 처리가 비활성화되어 있습니다.</p>}
    {missingPayment && <p className="warn">결제사 조회가 필요합니다. 잠시 후 다시 계산해 주세요.</p>}
    {allowed && q && <form onSubmit={submit}>
      {q.bankTransfer && <>
        <p className="warn">회사에서 이미 송금한 금액만 기록합니다. 여기서는 송금하지 않습니다.</p>
        <label>송금일 <input type="date" name="sentOn" required min={q.paidOn} max={today()} /></label>
        <label><input name="sent" type="checkbox" required /> 실제 송금을 완료했습니다</label>
      </>}
      <p>이 주문의 교재와 남은 기본 질문권을 회수합니다. 별도 충전분은 유지됩니다.</p>
      <div className="controls">
        <input required maxLength={100} name="reason" aria-label="환불 사유" placeholder="환불 사유 (계좌번호·개인정보 제외)" />
        <button disabled={working} className="btn primary">{action}</button>
      </div>
    </form>}
    <p role="status">{working ? '처리 중…' : status}</p>
  </section>
}
