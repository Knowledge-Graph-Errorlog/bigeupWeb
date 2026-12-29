import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { useLocation } from 'react-router'
import { useLoggedIn } from '../lib/auth'
import { getPrices, type Price } from '../lib/pass'
import { matchesCatalog } from '../data/sales'
import { won, type Product } from '../data/products'

type Prices = 'guest' | 'loading' | 'error' | Price[]
const Context = createContext<Prices>('guest')

/** 한 화면의 배너와 모든 상품 카드가 같은 견적을 사용한다. 주문 금액은 서버에서 다시 결정한다. */
export function PricesProvider({ children }: { children: ReactNode }) {
  const loggedIn = useLoggedIn()
  const { pathname } = useLocation()
  const showPrice = pathname === '/' || pathname === '/pass' || pathname.startsWith('/pass/')
  return loggedIn && showPrice ? <MemberPrices>{children}</MemberPrices> : children
}

function MemberPrices({ children }: { children: ReactNode }) {
  const [prices, setPrices] = useState<Prices>('loading')
  useEffect(() => {
    let seq = 0
    function load() {
      const id = ++seq
      void getPrices().then(list => {
        if (id === seq) setPrices(Array.isArray(list) ? list : 'error')
      }, () => { if (id === seq) setPrices('error') })
    }
    load()
    window.addEventListener('focus', load)
    return () => { seq++; window.removeEventListener('focus', load) }
  }, [])
  return <Context.Provider value={prices}>{children}</Context.Provider>
}

export function usePrice(product: Product | undefined) {
  const prices = useContext(Context)
  const row = Array.isArray(prices) ? prices.find(p => p.productId === product?.id) : null
  const owned = row?.owned === true
  const unavailable = row?.available === false
  const price = prices === 'guest' ? product?.price :
    product && row?.available === true && matchesCatalog(product,row) ? row.price : undefined
  const discounted = !!row && !owned && price != null && price < row.listPrice
  const original = row ? row.listPrice : product?.listPrice
  const showOriginal = !owned && original && price != null && price > 0 && original > price ? original : null
  return {
    blocked: !owned && price == null,
    guest: prices === 'guest',
    owned, discounted, price, original: showOriginal,
    credits: !owned && price != null ? row?.credits : undefined,
    useUntil: price != null ? row?.useUntil : undefined,
    label: owned ? '구매 완료' : unavailable ? '판매 준비 중' : price === 0 ? '무료 전환' : price != null ? won(price) : prices === 'loading' ? '판매 여부 확인 중' : '판매 정보 확인 필요',
  }
}
