import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { currentInvite } from '../lib/invites'

export default function PublicInvite() {
  const [campaign, setCampaign] = useState<Awaited<ReturnType<typeof currentInvite>>>()
  useEffect(() => {
    let active = true
    void currentInvite().then(value => { if (active) setCampaign(value) }).catch(() => {})
    return () => { active = false }
  }, [])
  if (!campaign?.code) return null
  // 개발 서버를 공유하더라도 공개 사이트에 내부 시험용 코드를 광고하지 않는다.
  if (campaign.code === 'BIGEUPTEST' && ['www.bigeup.com', 'bigeup.com'].includes(location.hostname)) return null
  return <section className="mx-auto max-w-5xl px-5 py-8">
    <div className="flex flex-wrap items-center justify-between gap-5 rounded-2xl bg-ink p-6 text-white">
      <div>
        <h2 className="text-xl font-bold">이번 이벤트 코드　<span className="select-all tracking-widest">{campaign.code}</span></h2>
        <p className="mt-2 text-sm">내 정보에서 등록하고 한 과목을 {campaign.months}개월 체험해 보세요. 구매 이력과 참여 횟수에 따라 혜택이 달라져요.</p>
      </div>
      <Link to="/me" className="rounded-xl bg-white px-5 py-3 font-bold text-ink">내 정보에서 등록하기</Link>
    </div>
  </section>
}
