import { useEffect, useRef, useState } from 'react'
import { grantText, inviteError, invitations, lastDay, redeem, claimVoucher, type Invitations, type Voucher } from '../lib/invites'
import { AREAS } from '../data/products'
import { ApiError } from '../lib/api'
import { redeemFixed, subjectName, SUBJECTS as subjects } from '../lib/pass'

const primary = 'rounded-xl bg-seal px-4 py-3 font-bold text-white disabled:opacity-40'
const secondary = 'rounded-xl border border-line bg-white px-4 py-2 font-bold disabled:opacity-40'
const field = 'min-w-0 rounded-xl border border-line bg-white px-3 py-3 text-ink'
const sourceName = { LANDING: '이벤트', FRIEND_SENT: '친구 초대', FRIEND_RECEIVED: '친구 코드' }

export function Invites({ paid, refresh }: { paid: string[]; refresh: () => void }) {
  const [data, setData] = useState<Invitations>()
  const [code, setCode] = useState('')
  const [subject, setSubject] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(true)
  const [pending, setPending] = useState<Voucher>()
  const seq = useRef(0)
  const product = subjects.find(s => s.key === subject)?.productId
  const preparing = AREAS.find(a => a.key === 'math')?.subs.some(s => s.key === product && !s.ready)
  const owned = (key: string) => paid.includes(key)
  async function reload() {
    const id = ++seq.current
    setBusy(true)
    setError('')
    setPending(undefined)
    try {
      const next = await invitations()
      if (seq.current === id) setData(next)
    } catch (e) {
      if (seq.current === id) { setData(undefined); setError(inviteError(e)) }
    } finally {
      if (seq.current === id) setBusy(false)
    }
  }
  useEffect(() => {
    let active = true
    const id = seq.current
    void invitations().then(
      value => { if (active && id === seq.current) setData(value) },
      e => { if (active && id === seq.current) setError(inviteError(e)) },
    ).finally(() => { if (active && id === seq.current) setBusy(false) })
    return () => { active = false }
  }, [])

  async function apply(voucher?: Voucher) {
    if (busy || !data) return
    if (!voucher && !/^[a-zA-Z0-9_-]{4,32}$/.test(code.trim())) {
      setMessage('')
      setError('영문, 숫자, - 또는 _로 된 4~32자리 코드를 입력해 주세요.')
      return
    }
    if (voucher && (!subject || (subject === 'ai' && !paid.length))) return
    setBusy(true)
    setMessage('')
    setError('')
    const id = seq.current
    try {
      const result = voucher ? await claimVoucher(voucher.id, subject === 'ai' ? undefined : subject) : await redeem(code)
      if (id !== seq.current) return
      setMessage(grantText(result))
      if (!voucher) setCode('')
      setSubject('')
      refresh()
      await reload()
    } catch (e) {
      if (id === seq.current) { setError(inviteError(e)); setBusy(false); setPending(undefined) }
    }
  }

  const share = async (value: string, copy: boolean) => {
    try {
      if (!copy && navigator.share) {
        await navigator.share({ text: '기출비급 친구 초대코드 ' + value + ' · 가입을 마친 후 초대코드에 입력해 주세요.' })
      } else {
        await navigator.clipboard.writeText(value)
        setMessage('초대코드를 복사했어요.')
      }
    } catch (e) {
      if (!(e instanceof Error && e.name === 'AbortError')) setMessage('코드를 길게 눌러 복사해 주세요.')
    }
  }

  return <div className="space-y-4" aria-busy={busy}>
    <div className="flex items-center justify-between gap-2">
      <h2 className="text-xl font-bold">초대코드 · 이용권</h2>
      <button type="button" className={secondary} disabled={busy} onClick={() => { refresh(); void reload() }}>새로고침</button>
    </div>
    {busy && <p role="status">혜택을 확인하고 있어요…</p>}
    {message && <p role="status" className="rounded-xl bg-seal-soft p-3 font-bold text-seal-deep">{message}</p>}
    {error && <p role="alert" className="font-bold text-seal-deep">{error}</p>}
    {data && <>
      <div className="rounded-xl border border-line bg-white p-4">
        <p className="text-sm font-bold">내 초대코드</p>
        <div className="my-2 flex flex-wrap items-center gap-2">
          <b className="mr-auto select-all text-2xl tracking-widest">{data.code}</b>
          <button type="button" className={secondary} onClick={() => void share(data.code, true)}>복사</button>
          {typeof navigator.share === 'function' && <button type="button" className={secondary} onClick={() => void share(data.code, false)}>공유</button>}
        </div>
        <p className="text-sm">초대한 친구 {data.sent}명　·　받은 혜택 {data.benefits} / {data.maxBenefits}회</p>
        {data.benefits >= data.maxBenefits && <p className="mt-2 text-sm">계속 초대할 수 있지만 내 추가 혜택은 없어요.</p>}
      </div>
      <div className="space-y-3 rounded-xl border border-line bg-white p-4">
        <label className="block font-bold" htmlFor="invite-input">코드 등록</label>
        <p className="text-sm">{data.friendCodeUntil ? '친구 코드는 ' + lastDay(data.friendCodeUntil) + '까지 입력할 수 있어요.' : '친구 코드 입력이 끝났어요. 이벤트 코드는 별도로 등록할 수 있어요.'}</p>
        <div className="flex flex-wrap gap-2">
          <input id="invite-input" className={field + ' flex-1'} value={code} autoComplete="off" autoCapitalize="characters" placeholder="친구 또는 이벤트 코드" disabled={busy || !!pending} onChange={e => setCode(e.target.value)} />
          <button type="button" className={primary} disabled={busy || !!pending || !code.trim()} onClick={() => void apply()}>등록하기</button>
        </div>
        <p className="text-sm">혜택은 같은 전화번호를 기준으로 집계해요. 친구가 가입·인증 후 첫 학습을 마치면 초대자도 혜택을 받아요. 보상은 한 과목 1개월과 AI 질문권 30개이며, 전권 보유 시에는 질문권만 받아요.</p>
        <h3 className="border-t border-line pt-3 font-bold">미사용 이용권 {data.vouchers.length}장</h3>
        {data.vouchers.length > 0 && <>
          <label className="block text-sm" htmlFor="voucher-subject">이용권으로 열 과목</label>
          <select id="voucher-subject" disabled={busy || !!pending} className={field + ' w-full'} value={subject} onChange={e => setSubject(e.target.value)}>
            <option value="">과목 선택</option>
            {subjects.map(s => <option disabled={owned(s.key)} value={s.key} key={s.key}>{s.name}{owned(s.key) ? ' (구매함)' : ''}</option>)}
            {paid.length > 0 && <option value="ai">교재 없이 AI 사용량만 받기</option>}
          </select>
          {data.vouchers.map(v => <div key={v.id} className="flex flex-wrap items-center justify-between gap-2">
            <span>{sourceName[v.source]} · {v.months}개월</span>
            <button type="button" className={secondary} disabled={busy || !subject || !!pending} onClick={() => setPending(v)}>이용권 사용</button>
          </div>)}
          {pending && <div className="space-y-3 rounded-xl bg-seal-soft p-4">
            <b>{subject === 'ai' ? '교재 기간을 포기하고 AI 사용량만 받을까요?' : subjects.find(s => s.key === subject)?.name + ' 교재에 이용권을 쓸까요?'}</b>
            {preparing && <p className="text-sm font-bold text-seal-deep">이 교재는 웹에서 준비 중으로 표시돼요. 사용 후 기간이 지나갈 수 있으니 앱에서 문항을 확인한 후 사용해 주세요.</p>}
            <p className="text-sm">사용한 이용권은 다른 과목으로 바꿀 수 없어요.</p>
            <div className="flex gap-2"><button type="button" className={secondary} disabled={busy} onClick={() => setPending(undefined)}>취소</button>
              <button type="button" className={primary} disabled={busy} onClick={() => void apply(pending)}>사용 확정</button></div>
          </div>}
        </>}
      </div>
    </>}
    <FixedCode refresh={refresh} disabled={busy || !!pending} />
  </div>
}

// 지정형 코드는 별도 API로만 등록한다. 잘못 입력한 친구 코드를 다른 혜택으로 자동 교환하지 않는다.
function FixedCode({ refresh, disabled }: { refresh: () => void; disabled: boolean }) {
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  async function submit() {
    if (disabled || busy || !code.trim()) return
    setBusy(true)
    setNotice('')
    try {
      const trial = await redeemFixed(code)
      const end = new Intl.DateTimeFormat('ko-KR', {
        timeZone: 'Asia/Seoul', dateStyle: 'long', timeStyle: 'short',
      }).format(Date.parse(trial.until))
      setNotice(subjectName(trial.subject) + ' 체험을 등록했어요. 이용 종료 시각은 ' + end + ' (한국 시간)입니다.')
      setCode('')
      refresh()
    } catch (e) {
      setNotice(e instanceof ApiError && e.code === 'ADMIN_CONFLICT'
        ? '이미 사용했거나 등록할 수 없는 과목 지정 코드예요.' : inviteError(e))
    } finally {
      setBusy(false)
    }
  }
  return <details className="rounded-xl border border-line bg-white p-4">
    <summary className="cursor-pointer font-bold">과목이 지정된 코드를 받았나요?</summary>
    <p className="my-3 text-sm">등록 즉시 지정된 교재의 체험 기간이 시작돼요. 친구 코드와 과목을 선택하는 이벤트 코드는 위에서 등록해 주세요.</p>
    <form className="flex flex-wrap gap-2" onSubmit={e => { e.preventDefault(); void submit() }}>
      <input className={field + ' flex-1'} aria-label="과목 지정 코드" placeholder="과목 지정 코드" value={code}
        required autoComplete="off" disabled={disabled || busy} onChange={e => setCode(e.target.value)} />
      <button className={primary} type="submit" disabled={disabled || busy || !code.trim()}>지정 교재 받기</button>
    </form>
    {notice && <p role="status" className="mt-3 text-sm">{notice}</p>}
  </details>
}
