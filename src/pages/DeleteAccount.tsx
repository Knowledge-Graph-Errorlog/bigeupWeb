import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { Link, useNavigate } from 'react-router'
import { COMPANY, contactText } from '../data/company'
import { ApiError, deleteMe, hasServer, sameSession, tokens, type Tokens } from '../lib/api'
import { DELETE_LOGIN, getMe, hasDeletionLogin, logout, type Me } from '../lib/auth'
import { hasSocialLogin } from '../lib/social'

const providers = new Map([['KAKAO', '카카오'], ['NAVER', '네이버'], ['GOOGLE', 'Google'], ['APPLE', 'Apple']])
const primary = 'w-full rounded-xl bg-seal px-4 py-3 font-bold text-white hover:bg-seal-deep disabled:cursor-not-allowed disabled:opacity-50'
const secondary = 'rounded-lg px-3 py-2 text-sm text-ink-soft underline underline-offset-4'

export default function DeleteAccount() {
  const session = useSyncExternalStore(tokens.subscribe, tokens.get)
  const navigate = useNavigate()
  const [deleted, setDeleted] = useState(false)
  const [loginError, setLoginError] = useState('')

  const login = () => {
    // 기존 세션을 지우는 동작도 사용자가 직접 선택할 때만 한다.
    if (session && !sameSession(session)) {
      window.location.reload()
      return
    }
    if (session) void logout()
    navigate(DELETE_LOGIN)
  }

  return (
    <div className="mx-auto max-w-2xl break-keep px-5 py-10 leading-relaxed sm:py-16">
      <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">{COMPANY.service} 계정 삭제</h1>
      <p className="mt-2 text-ink-soft">앱을 설치하지 않고 여기서 계정과 관련 데이터를 삭제할 수 있어요.</p>

      <section aria-label="삭제 절차" className="my-7 rounded-2xl border border-line bg-sheet p-5 sm:p-7">
        {deleted ? (
          <div role="status">
            <h2 className="text-xl font-bold">기출비급 계정이 삭제됐어요.</h2>
            <p className="mt-2">아래에 안내한 보관 기록은 남아요. 같은 소셜 계정으로 다시 로그인하면 새 계정이 만들어질 수 있어요.</p>
            <Link to="/" className="mt-4 inline-block font-bold underline">홈으로 돌아가기</Link>
          </div>
        ) : (
          <>
            <h2 className="text-lg font-bold">삭제 요청 방법</h2>
            <ol className="mt-3 list-decimal space-y-1.5 pl-5 marker:font-bold marker:text-seal">
              <li>앱에서 사용한 소셜 계정으로 로그인하세요.</li>
              <li>로그인 방법과 닉네임, 삭제되는 데이터를 확인하세요.</li>
              <li>확인란에 체크하고 <strong>계정 영구 삭제</strong>를 누르세요.</li>
            </ol>
            <div className="mt-5 border-t border-line pt-5">
              {!hasServer() || !hasSocialLogin ? (
                <p role="alert">현재 웹에서 본인 확인을 진행할 수 없어요. 아래 연락처로 문의해 주세요.</p>
              ) : session && hasDeletionLogin(session) ? (
                <Confirm
                  session={session}
                  onLogin={login}
                  onDeleted={() => setDeleted(true)}
                  onUnauthorized={setLoginError}
                />
              ) : (
                <>
                  {loginError && <p role="alert" className="mb-3 text-seal-deep">{loginError}</p>}
                  <p className="mb-4 text-sm text-ink-soft">
                    {session && '본인 확인을 위해 현재 웹 계정에서 로그아웃하고 다시 로그인해 주세요. '}
                    처음 쓰는 소셜 계정으로 로그인하면 새 계정이 생길 수 있어요. 로그인만으로는 삭제되지 않아요.
                  </p>
                  <button type="button" onClick={login} className={primary}>
                    {session ? '로그아웃하고 다시 로그인' : '로그인하고 삭제할 계정 확인'}
                  </button>
                </>
              )}
            </div>
          </>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-bold">계정과 함께 삭제되는 데이터</h2>
        <p className="text-sm text-ink-soft">
          최종 확인을 누르면 서버에서 계정 삭제를 바로 처리해요. 손풀이와 AI 첨부 파일은 계정 삭제 후에 삭제 작업을 진행해요.
        </p>
        <ul className="list-disc space-y-1 pl-5 text-ink-soft">
          <li>기출비급 회원 정보, 서버에 저장된 소셜 로그인 식별자와 약관 동의 이력</li>
          <li>서버에 저장된 풀이·채점 기록, 오답 노트와 손풀이</li>
          <li>AI 선생님 대화·첨부 이미지와 남은 사용량, 구매한 교재의 이용 권한</li>
          <li>고객센터 대화와 연락처 (아래 보관 대상 제외)</li>
        </ul>
        <p className="text-sm text-ink-soft">
          기기에만 저장된 자료와 로그인에 쓴 소셜 서비스 계정은 웹에서 지워지지 않아요. 결제 취소·환불은{' '}
          <Link className="underline" to="/refund">환불 정책</Link>을 확인해 주세요.
        </p>
      </section>

      <section className="mt-7 space-y-3 border-t border-line pt-6">
        <h2 className="text-lg font-bold">삭제 후에도 남는 기록</h2>
        <p className="my-3">불만·분쟁 보관 기능이 적용되면 결제 이력이 있는 회원의 문의를 기본 대상으로 하고, 문의별 분류에 따라 보관 여부가 달라져요. 해당 대화와 회원 번호, 이름, 전화번호는 자동 안내를 제외한 마지막 글부터 3년간 보관해요.</p>
        <p>혜택 중복 지급을 막기 위해 탈퇴 후에도 전화번호로 만든 확인값을 보관해요. 이 목적으로 전화번호 원문을 따로 보관하지 않아요.</p>
        <p className="text-sm text-ink-soft"><Link to="/privacy" className="underline">개인정보 처리방침</Link>에 기재된 보관 기간이에요.</p>
        <dl className="divide-y divide-line rounded-xl border border-line bg-sheet px-4 text-sm">
          {[
            ['계약·청약철회, 주문·결제와 공급 기록(회원 번호 포함)', '5년'],
            ['무료체험·초대 중복 지급 방지용 전화번호 확인값(HMAC)', '2028학년도 수능일까지'],
            ['소비자 불만·분쟁 처리 기록', '3년'],
            ['접속 기록', '3개월'],
          ].map(([item, period]) => (
            <div key={item} className="flex justify-between gap-4 py-3">
              <dt>{item}</dt><dd className="shrink-0 font-bold">{period}</dd>
            </div>
          ))}
        </dl>
        <p className="text-sm text-ink-soft">
          오류 신고는 회원과의 연결을 끊고 오류 확인을 위해 보관해요. 직접 적은 내용도 남아요.
          신고 기록의 보관 기간과 백업에서 삭제되는 시점은 확인 중이에요.
        </p>
        <p className="text-sm text-ink-soft">
          얼리버드 안내를 신청할 때 남긴 휴대폰 번호는 개인정보 처리방침에 따라 안내가 끝나면 파기해요.
        </p>
      </section>
      <p className="mt-7 text-sm text-ink-soft [overflow-wrap:anywhere]">로그인 또는 삭제에 도움이 필요하면 문의해 주세요.<br />{contactText()}</p>
    </div>
  )
}

type ConfirmProps = {
  session: Tokens
  onLogin: () => void
  onDeleted: () => void
  onUnauthorized: (message: string) => void
}

function Confirm({ session, onLogin, onDeleted, onUnauthorized }: ConfirmProps) {
  const [me, setMe] = useState<Me | null>(null)
  const [checked, setChecked] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const sent = useRef(false)

  useEffect(() => {
    let active = true
    getMe().then((account) => {
      if (!active) return
      if (!providers.has(account?.provider) || !sameSession(session)) {
        setError('삭제할 소셜 계정을 확인할 수 없어요. 브라우저 저장 설정과 로그인 계정을 확인해 주세요.')
        return
      }
      setMe(account)
    }).catch(() => {
      if (active) setError('계정 정보를 불러오지 못했어요. 연결을 확인하고 다시 시도해 주세요.')
    })
    return () => { active = false }
  }, [session])

  const submit = async () => {
    if (sent.current || !checked || !me) return
    if (!hasDeletionLogin(session) || !sameSession(session)) {
      setError('로그인이 바뀌었거나 확인 시간이 지났어요. 다시 본인 확인을 해 주세요.')
      return
    }
    sent.current = true
    setBusy(true)
    try {
      await deleteMe(session)
      onDeleted()
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) {
        onUnauthorized(e.code === 'ACCOUNT_DELETED'
          ? '이 계정을 더 이상 찾을 수 없어요. 삭제 여부는 아래 연락처로 문의해 주세요.'
          : '로그인 시간이 지났어요. 다시 로그인하고 삭제할 계정을 확인해 주세요.')
        return
      }
      setError(e instanceof ApiError && e.status === 403
        ? '삭제 요청이 거부됐어요. 계정을 확인하거나 아래 연락처로 문의해 주세요.'
        : '삭제 결과를 확인하지 못했어요. 다시 로그인하면 새 계정이 생길 수 있으니 아래 연락처로 문의해 주세요.')
    }
  }

  if (error) return (
    <>
      <p role="alert" className="text-seal-deep">{error}</p>
      {!busy && <button type="button" className={secondary} onClick={onLogin}>본인 확인 다시 하기</button>}
    </>
  )
  if (!me) return <p role="status">계정을 확인하고 있어요…</p>

  return (
    <div>
      <p className="font-bold [overflow-wrap:anywhere]">{providers.get(me.provider)} 로그인 · {me.nickname || '닉네임 설정 전'}</p>
      <p className="mt-2 text-sm text-seal-deep">삭제하면 공부 기록과 교재 이용 권한을 복구할 수 없어요.</p>
      <label className="my-4 flex cursor-pointer items-start gap-2 text-sm">
        <input type="checkbox" className="mt-0.5 size-5 shrink-0 accent-seal" checked={checked} disabled={busy} onChange={(e) => setChecked(e.target.checked)} />
        이 계정과 관련 데이터의 삭제 및 보관 내용을 확인했어요.
      </label>
      <button type="button" className={primary} disabled={!checked || busy} onClick={submit}>
        {busy ? '삭제 요청 중…' : '계정 영구 삭제'}
      </button>
      {!busy && (
        <div className="mt-2 flex flex-wrap justify-center">
          <Link to="/" className={secondary}>취소</Link>
          <button type="button" className={secondary} onClick={onLogin}>다른 계정으로 로그인</button>
        </div>
      )}
    </div>
  )
}
