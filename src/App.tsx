import { lazy, Suspense } from 'react'
import { Route, Routes } from 'react-router'
import { ComingSoonProvider } from './components/ComingSoon'
import Layout from './components/Layout'
import Checkout from './pages/Checkout'
import { CheckoutFail, CheckoutSuccess } from './pages/CheckoutResult'
import CodeCallback from './pages/auth/CodeCallback'
import GoogleCallback from './pages/auth/GoogleCallback'
import Login from './pages/auth/Login'
import Signup from './pages/auth/Signup'
import DeleteAccount from './pages/DeleteAccount'
import Landing from './pages/Landing'
import MyPage from './pages/MyPage'
import NotFound from './pages/NotFound'
import PassShop from './pages/PassShop'
import ProductDetail from './pages/ProductDetail'
import Privacy from './pages/legal/Privacy'
import Refund from './pages/legal/Refund'
import Terms from './pages/legal/Terms'

// 관리자 화면은 그 주소에 들어갈 때만 불러온다 (랜딩 방문자에게는 내려가지 않는다)
const Admin = lazy(() => import('./pages/admin/Admin'))

export default function App() {
  return (
    <ComingSoonProvider>
      <Routes>
        {/* 운영자 화면: 랜딩 머리말·꼬리말 없이, 메뉴에 링크도 없다 */}
        <Route
          path="admin"
          element={
            <Suspense fallback={null}>
              <Admin />
            </Suspense>
          }
        />
        <Route element={<Layout />}>
          <Route index element={<Landing />} />
          <Route path="pass" element={<PassShop />} />
          <Route path="pass/:id" element={<ProductDetail />} />
          <Route path="checkout/success" element={<CheckoutSuccess />} />
          <Route path="checkout/fail" element={<CheckoutFail />} />
          <Route path="checkout/:id" element={<Checkout />} />
          <Route path="login" element={<Login />} />
          <Route path="signup" element={<Signup />} />
          <Route path="delete-account" element={<DeleteAccount />} />
          <Route path="me" element={<MyPage />} />
          <Route path="auth/kakao/callback" element={<CodeCallback provider="kakao" />} />
          <Route path="auth/naver/callback" element={<CodeCallback provider="naver" />} />
          <Route path="auth/google/callback" element={<GoogleCallback />} />
          {/* 약관류: 앱도 이 주소를 연다 (frontend VITE_TERMS_URL·VITE_PRIVACY_URL·VITE_REFUND_URL) */}
          <Route path="terms" element={<Terms />} />
          <Route path="privacy" element={<Privacy />} />
          <Route path="refund" element={<Refund />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </ComingSoonProvider>
  )
}
