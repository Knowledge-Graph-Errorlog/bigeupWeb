import { logout, type NextStep } from '../../lib/auth'
import { usePhoneVerification } from './usePhoneVerification'

const field = 'w-full min-w-0 rounded-xl border border-line bg-white px-3 py-3 tabular-nums focus:border-seal'

export function PhoneForm({ onVerified }: { onVerified: (step: NextStep) => void }) {
  const { codeInput, ...v } = usePhoneVerification(onVerified)

  return (
    <div className="mx-auto max-w-md px-4 py-14 sm:py-20">
      <h1 className="mb-4 text-2xl font-bold">휴대폰 번호 인증</h1>
      <p className="mb-6 text-sm leading-relaxed text-ink-soft">
        휴대폰 카카오톡으로 받은 인증번호 6자리를 여기에 입력해 주세요. 인증번호는 알림톡으로만 보내요.
      </p>
      <form onSubmit={(event) => {
        event.preventDefault()
        if (v.matching && v.remaining) void v.verify()
        else void v.send()
      }}>
        <label htmlFor="phone" className="text-sm font-bold">휴대폰 번호</label>
        <div className="mt-2 flex gap-2">
          <input id="phone" type="tel" autoComplete="tel-national" placeholder="01012345678" className={field}
            value={v.phone} disabled={!!v.busy} onChange={(e) => v.changePhone(e.target.value)} />
          <button type="button" disabled={!v.canSend} onClick={v.send}
            className="shrink-0 rounded-xl border border-seal text-seal-deep px-3 text-sm font-bold disabled:opacity-45">
            {v.sendLabel}
          </button>
        </div>
        {v.matching && (
          <>
            <label htmlFor="code" className="mt-5 block text-sm font-bold">인증번호</label>
            <div className="relative mt-2">
              <input ref={codeInput} id="code" inputMode="numeric" autoComplete="one-time-code" placeholder="숫자 6자리"
                className={field + ' pr-20 tracking-widest'} value={v.code} disabled={!!v.busy || v.exhausted || !v.remaining}
                onChange={(e) => v.changeCode(e.target.value)} />
              {!v.exhausted && (
                <span role="timer" aria-label="남은 시간" className="absolute top-1/2 right-4 -translate-y-1/2 text-seal-deep tabular-nums">
                  {v.timer}
                </span>
              )}
            </div>
            {!v.error && (
              <p role="status" className="mt-2 text-sm text-ink-soft">
                {v.exhausted ? '5회 틀려 이 인증번호는 사용할 수 없어요. 새 인증번호를 받아 주세요.'
                  : v.remaining ? '알림톡을 보냈어요. 3분 안에 입력해 주세요.' : '인증 시간이 지났어요. 인증번호를 다시 받아 주세요.'}
              </p>
            )}
          </>
        )}
        {v.error && <p role="alert" className="mt-3 text-sm text-seal-deep">{v.error}</p>}
        {v.matching && (
          <button type="submit" disabled={!v.canVerify} className="mt-6 w-full rounded-xl bg-seal py-4 font-bold text-white disabled:opacity-40">
            {v.busy === 'verify' ? '확인 중…' : '인증하기'}
          </button>
        )}
      </form>
      <button type="button" disabled={!!v.busy} className="mt-5 w-full py-2 text-sm text-ink-soft underline" onClick={logout}>
        다른 계정으로 로그인
      </button>
    </div>
  )
}
