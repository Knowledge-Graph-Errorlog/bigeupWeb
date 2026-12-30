import { usePrice } from '../Prices'
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { findProduct, won } from '../../data/products'
import { Container } from './ui'

// 맨 위 배너 (먹 바탕). 대성패스 배너의 구성(넓게 띄운 윗줄, 흐린 연도, 배지, 큰 이름, 아래 혜택 칸)만 빌렸다.
// 바로 아래 얼리버드 띠가 붙는다.

function Seal() {
  return (
    <span className="ml-[0.18em] inline-flex rotate-[4deg] flex-col items-center gap-[0.08em] self-start rounded-[4px] bg-pen px-[0.3em] py-[0.28em] align-top font-[Noto_Serif_KR] text-[clamp(14px,2.1vw,25px)] leading-none font-black text-white">
      <span>秘</span>
      <span>笈</span>
    </span>
  )
}

function Perk({ small, children }: { small: string; children: ReactNode }) {
  return (
    <div className="leading-[1.3]">
      <small className="block text-[clamp(13px,1.3vw,15px)] font-medium text-[#cbbfb1]">{small}</small>
      <b className="text-[clamp(18px,2vw,24px)] font-extrabold tracking-[-0.02em] text-white">{children}</b>
    </div>
  )
}

export default function TopBanner() {
  const pass = findProduct('pass-3')!
  const quote = usePrice(pass)
  return (
    <>
      <section className="tb-dark relative overflow-hidden text-center text-[#f3ede4]">
        <div className="relative px-4 pt-[clamp(30px,4.4vw,56px)] pb-[clamp(30px,4vw,48px)]">
          <p className="relative pl-[0.42em] text-[clamp(13px,1.5vw,17px)] font-medium tracking-[0.42em] text-[#d9cfc2]">교육과정이 바뀐 첫 수능</p>
          <div aria-hidden="true" className="tb-outline pointer-events-none absolute top-[clamp(52px,6.4vw,80px)] left-1/2 -translate-x-1/2 font-[Noto_Serif_KR] text-[clamp(92px,15vw,184px)] leading-none font-black tracking-[-0.02em] whitespace-nowrap text-transparent">
            2028
          </div>
          <div className="relative mt-[clamp(38px,6vw,76px)]">
            <span className="inline-block rounded-[8px_8px_8px_0] border border-[#f3ede4]/55 px-[18px] py-[5px] text-[clamp(13px,1.5vw,16px)] font-bold">수능 수학 기출을 준비한다면</span>
          </div>
          <h2 className="relative mt-1.5 inline-flex items-start justify-center font-[Song_Myung] text-[clamp(76px,13.5vw,164px)] leading-none whitespace-nowrap text-[#f6efe3]">
            기출비급
            <Seal />
          </h2>
          <span className="relative mx-auto mt-4 block h-[3px] w-[min(420px,70%)] bg-[linear-gradient(90deg,transparent,#b20f0f_20%_80%,transparent)]" />
          <div className="relative mx-auto mt-[clamp(18px,3vw,28px)] grid max-w-[980px] gap-4 sm:grid-cols-3 sm:gap-0 sm:divide-x sm:divide-[#f3ede4]/25">
            <Perk small="2022 개정 교육과정에 맞는">평가원 기출만</Perk>
            <Perk small="막힌 줄에서 바로 묻는">AI 선생님과 학습</Perk>
            <div className="leading-[1.3]">
              <small className="block text-[clamp(13px,1.3vw,15px)] font-medium text-[#cbbfb1]">대수 · 미적분Ⅰ · 확률과 통계</small>
              <b className="text-[clamp(18px,2vw,24px)] font-extrabold tracking-[-0.02em] text-white">수학 3권 패스 {quote.label}</b>
              {quote.original && <span className="mt-2 flex items-center justify-center gap-2.5">
                <span className="rounded-md bg-pen px-2.5 py-1 text-[15px] leading-none font-extrabold text-white">얼리버드</span>
                <s className="text-[17px] font-semibold text-[#cbbfb1] tabular-nums decoration-pen decoration-2">{won(quote.original)}</s>
              </span>}
            </div>
          </div>
        </div>
      </section>
      <EarlyBirdStrip />
    </>
  )
}

/** 얼리버드 띠. 가운데에서 빛이 퍼지고 몇 초마다 빛줄기가 한 번 훑고 지나간다 (2026-12-02 대표가 고른 9번 시안) */
function EarlyBirdStrip() {
  const pass = findProduct('pass-3')!
  const quote = usePrice(pass)
  if (!quote.original || !quote.price) return null
  const off = Math.round((1 - quote.price / quote.original) * 100)
  return (
    <section className="eb-light relative overflow-hidden text-white">
      <Container className="relative flex flex-col items-center justify-center gap-x-[22px] gap-y-2 py-[18px] text-center sm:flex-row sm:flex-wrap">
        <span className="text-[clamp(22px,2.4vw,28px)] font-black tracking-[-0.02em] [text-shadow:0_2px_10px_rgba(0,0,0,0.25)]">{quote.discounted ? '단권 보유 할인' : '얼리버드 특가'}</span>
        <span className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5">
          <s className="text-[clamp(19px,2vw,23px)] text-white/70 tabular-nums decoration-2">{won(quote.original)}</s>
          <svg viewBox="0 0 28 16" aria-hidden="true" className="h-3.5 w-6 shrink-0">
            <path d="M2 8h22m-6-6 6 6-6 6" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <strong className="text-[clamp(32px,3.6vw,44px)] leading-none font-black tracking-[-0.035em] tabular-nums [text-shadow:0_3px_14px_rgba(0,0,0,0.25)]">{quote.label}</strong>
          <span className="rounded-md bg-[#fff36b] px-[9px] py-[3px] text-[16px] font-black text-[#7d0a0a] sm:-rotate-3">{off}% 할인</span>
        </span>
        <Link to="/pass" className="inline-flex h-11 items-center justify-center rounded-xl bg-[linear-gradient(180deg,#fff,#ffe9e9)] px-5 text-[15px] font-bold text-pen-deep shadow-[0_4px_0_#6f0909] transition-transform hover:-translate-y-px max-sm:w-full">
          {quote.discounted ? '할인받아 구매하기' : '얼리버드로 구매하기'}
        </Link>
      </Container>
    </section>
  )
}
