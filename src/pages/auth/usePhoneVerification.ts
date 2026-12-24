import { useEffect, useRef, useState } from 'react'
import { getMe, sendPhone, verifyPhone, type NextStep } from '../../lib/auth'
import { ApiError } from '../../lib/api'

const VALID_SECONDS = 180
const RESEND_SECONDS = 60
const MAX_INVALID = 5
const INVALID_CODE = '인증번호가 틀렸거나 만료되었습니다. 가장 최근에 받은 6자리를 다시 입력해 주세요.'

function failure(error: unknown, sending: boolean) {
  if (error instanceof ApiError) {
    if (error.code === 'PHONE_SEND_LIMIT') return '발송 한도에 도달했어요. 잠시 후 다시 시도해 주세요. 재발송은 60초 간격으로, 계정과 전화번호별로 각각 1시간에 최대 5회까지 가능해요.'
    if (error.code === 'PHONE_SEND_FAILED') return '알림톡을 보내지 못했어요. 카카오톡 인증번호를 다시 받아 주세요.'
    if (error.code === 'PHONE_CODE_INVALID') return INVALID_CODE
    if (error.code === 'PHONE_DUPLICATE') return '이미 다른 계정에 등록된 번호예요. 처음 가입한 소셜 계정으로 로그인해 주세요.'
    if (error.status === 429) return '요청이 너무 많아요. 잠시 후 다시 시도해 주세요.'
    if (error.status === 0 || error.code === 'NETWORK_ERROR') return '인터넷 연결을 확인해 주세요.'
    if (error.status === 400 || error.status === 410 || error.status === 422) {
      return sending ? '휴대폰 번호를 확인해 주세요.' : '인증번호를 확인해 주세요. 시간이 지났다면 새로 받아 주세요.'
    }
  }
  return sending ? '알림톡을 보내지 못했어요. 잠시 후 다시 시도해 주세요.' : '인증하지 못했어요. 잠시 후 다시 시도해 주세요.'
}

export function usePhoneVerification(onVerified: (step: NextStep) => void) {
  const [phone, setPhone] = useState('')
  const [code, setCode] = useState('')
  const [sent, setSent] = useState<{ phone: string; at: number; invalid: number } | null>(null)
  const [now, setNow] = useState(Date.now)
  const [busy, setBusy] = useState<'send' | 'verify' | null>(null)
  const [message, setError] = useState('')
  const codeInput = useRef<HTMLInputElement>(null)

  const elapsed = sent ? Math.max(0, Math.floor((now - sent.at) / 1000)) : VALID_SECONDS
  const wait = Math.max(0, RESEND_SECONDS - elapsed)
  const remaining = Math.max(0, VALID_SECONDS - elapsed)
  const matching = sent?.phone === phone
  const exhausted = matching && sent.invalid >= MAX_INVALID
  // 오입력과 만료는 같은 오류다. 입력이 막히면 재발송 안내만 남긴다.
  const error = message === INVALID_CODE && (exhausted || !remaining) ? '' : message
  const canSend = !busy && !wait && /^01(?:0\d{8}|[16789]\d{7,8})$/.test(phone)
  const canVerify = !busy && matching && !exhausted && remaining > 0 && code.length === 6

  // 전환 중 타이머가 멈춰도 카카오톡에서 돌아오면 실제 경과 시간으로 계산한다.
  const ticking = remaining > 0
  useEffect(() => {
    if (!ticking) return
    const update = () => setNow(Date.now())
    const id = window.setInterval(update, 1000)
    document.addEventListener('visibilitychange', update)
    return () => {
      window.clearInterval(id)
      document.removeEventListener('visibilitychange', update)
    }
  }, [ticking])

  useEffect(() => {
    if (sent) codeInput.current?.focus()
  }, [sent])

  function changePhone(value: string) {
    const digits = value.trim().replace(/^\+82[ -]?/, '0').replace(/\D/g, '')
    if (digits !== phone) {
      setPhone(digits)
      setCode('')
      setError('')
    }
  }

  function changeCode(value: string) {
    setCode(value.replace(/\D/g, '').slice(0, 6))
    setError('')
  }

  // 다른 기기에서 이미 인증했거나 가입 단계가 바뀐 경우 서버 상태를 다시 확인한다.
  async function handleFailure(e: unknown, sending: boolean) {
    if (!(e instanceof ApiError) || e.code !== 'PHONE_NOT_REQUIRED') {
      setError(failure(e, sending))
      return
    }
    const step = await getMe().then((me) => me.nextStep, () => null)
    if (step && step !== 'PHONE') onVerified(step)
    else setError('인증 단계를 확인하지 못했어요. 잠시 후 다시 시도해 주세요.')
  }

  async function send() {
    if (!canSend) return
    setBusy('send')
    setError('')
    try {
      await sendPhone(phone)
      const at = Date.now()
      setSent({ phone, at, invalid: 0 })
      setNow(at)
      setCode('')
    } catch (e) {
      await handleFailure(e, true)
    } finally {
      setBusy(null)
    }
  }

  async function verify() {
    if (!canVerify || !sent) return
    const time = Date.now()
    if (time >= sent.at + VALID_SECONDS * 1000) {
      setNow(time)
      return
    }
    setBusy('verify')
    setError('')
    try {
      const result = await verifyPhone(phone, code)
      onVerified(result.nextStep)
    } catch (e) {
      // 같은 발급 건의 오입력만 센다. 시간당 한도와 실제 코드 유효성은 서버가 판정한다.
      if (e instanceof ApiError && e.code === 'PHONE_CODE_INVALID') {
        setSent({ ...sent, invalid: sent.invalid + 1 })
        setCode('')
      }
      await handleFailure(e, false)
    } finally {
      setBusy(null)
    }
  }

  const timer = Math.floor(remaining / 60) + ':' + String(remaining % 60).padStart(2, '0')
  const sendLabel = busy === 'send' ? '보내는 중…' : wait ? `재발송 ${wait}초 후` : matching ? '재발송' : '인증번호 받기'
  return { phone, changePhone, code, changeCode, codeInput, matching, exhausted, remaining, timer, busy, error, canSend, send, sendLabel, canVerify, verify }
}
