import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { DELETE_LOGIN, DELETE_PATH, afterLogin, loginWithKakaoCode, loginWithNaverCode, safeNext } from '../../lib/auth'
import { appReturnUrl, codeRedirectUri, takeCodeState, type CodeProvider } from '../../lib/social'

const NAME: Record<CodeProvider, string> = { kakao: '카카오', naver: '네이버' }
const LOGIN = { kakao: loginWithKakaoCode, naver: loginWithNaverCode }

// 카카오·네이버 인가 뒤 돌아오는 곳. 코드를 서버에 넘기면 서버가 그 회사에서 확인서를 받아 로그인한다.
export default function CodeCallback({ provider }: { provider: CodeProvider }) {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const [error, setError] = useState<{ message: string; retry: string } | null>(null)
  const once = useRef(false)
  const name = NAME[provider]
  // 태블릿 앱이 연 로그인이면 코드를 쓰지 않고 앱으로 돌려보낸다 (lib/social.ts appReturnUrl)
  const appUrl = useMemo(() => appReturnUrl(provider, params), [provider, params])

  useEffect(() => {
    if (once.current) return // 개발 모드에서 두 번 돌아도 코드는 한 번만 쓴다
    once.current = true
    if (appUrl) {
      window.location.replace(appUrl)
      return
    }
    const { ok, next } = takeCodeState(provider, params.get('state'))
    const code = params.get('code')
    const fail = (message: string) => setError({ message, retry: next === DELETE_PATH ? DELETE_LOGIN : '/login' })
    if (params.get('error') || !code) {
      fail(params.get('error') === 'access_denied' ? `${name} 로그인을 취소했어요.` : `${name} 로그인에 실패했어요.`)
      return
    }
    if (!ok) {
      fail('로그인 요청이 올바르지 않아요. 다시 시도해 주세요.')
      return
    }
    LOGIN[provider](code, codeRedirectUri(provider))
      .then((step) => navigate(afterLogin(step, safeNext(next)), { replace: true }))
      .catch(() => fail(`${name} 로그인에 실패했어요. 다시 시도해 주세요.`))
  }, [appUrl, name, navigate, params, provider])

  // 앱으로 자동으로 안 넘어가는 브라우저(안드로이드 크롬 등)를 위해 누르는 버튼도 둔다
  if (appUrl)
    return (
      <div className="mx-auto max-w-md px-4 py-24 text-center">
        <p className="text-ink-soft">기출비급 앱으로 돌아가는 중이에요…</p>
        <a href={appUrl} className="mt-6 inline-block rounded-xl bg-seal px-5 py-3 font-bold text-white">
          앱으로 돌아가기
        </a>
      </div>
    )

  return (
    <div className="mx-auto max-w-md px-4 py-24 text-center">
      {error ? (
        <>
          <p className="font-bold">{error.message}</p>
          <Link to={error.retry} className="mt-6 inline-block rounded-xl bg-seal px-5 py-3 font-bold text-white">
            다시 로그인
          </Link>
        </>
      ) : (
        <p className="text-ink-soft">로그인하는 중이에요…</p>
      )}
    </div>
  )
}
