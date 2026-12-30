import { usePrice } from './Prices'
import { Link } from 'react-router'
import { won, type Product } from '../data/products'
import BookCover from './BookCover'

export default function ProductCard({ product }: { product: Product }) {
  const quote = usePrice(product)
  const isPass = product.kind === 'pass'
  return (
    <article className="flex flex-col">
      <Link
        to={`/pass/${product.id}`}
        className="group block rounded-2xl bg-paper-deep p-5 transition hover:bg-line sm:p-7"
      >
        <BookCover product={product} className="mx-auto w-full max-w-44 text-[13px] transition group-hover:-translate-y-1" />
      </Link>

      <div className="mt-4 flex flex-1 flex-col">
        <span
          className={`self-start rounded px-2 py-0.5 text-xs font-bold ${
            isPass ? 'bg-seal text-white' : 'bg-ink/10 text-ink'
          }`}
        >
          {product.badge}
        </span>
        <Link to={`/pass/${product.id}`} className="mt-2 font-bold hover:underline sm:text-lg">
          {product.name}
        </Link>
        <p className="mt-1 text-sm text-ink-soft">{quote.credits != null ? '추가 지급 AI 질문권 ' + quote.credits + '개' : 'AI 선생님 질문 ' + (isPass ? '합계 ' : '') + product.aiQuestions + '개 포함'}</p>
        {quote.original && <s className="mt-3 text-sm text-ink-faint decoration-seal">{won(quote.original)}</s>}
        <p className={`${quote.original ? 'mt-0.5' : 'mt-3'} text-xl font-bold`}>
          {quote.label}
          {quote.original && <span className="ml-2 rounded bg-seal px-1.5 py-0.5 align-middle text-xs text-white">{quote.discounted ? '단권 보유 할인' : '얼리버드'}</span>}
        </p>
        {isPass && <p className="text-sm text-ink-soft">단권 구매 시 패스 전환가 적용</p>}
        <div className="mt-auto grid gap-2 pt-4 sm:grid-cols-2">
          <Link
            to={`/pass/${product.id}`}
            className="rounded-lg border border-line bg-white py-2.5 text-center text-sm font-bold hover:bg-paper-deep"
          >
            자세히 보기
          </Link>
          {quote.owned ? <Link className="py-2.5 text-center font-bold" to="/me">내 교재 보기</Link> : quote.blocked ?
            <button disabled className="rounded-lg bg-paper-deep py-2.5 text-sm font-bold text-ink-soft">{quote.label}</button> :
          <Link
            to={`/checkout/${product.id}`}
            className="rounded-lg bg-seal py-2.5 text-center text-sm font-bold text-white hover:bg-seal-deep"
          >
            {quote.guest ? '로그인 후 확인' : quote.price === 0 ? '무료 전환' : '바로 구매'}
          </Link>}
        </div>
      </div>
    </article>
  )
}
