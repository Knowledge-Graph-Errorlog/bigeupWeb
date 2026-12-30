// Chrome과 Playwright로 dist를 확인한다. 브라우저 요청은 모두 가로채며 외부로 전달하지 않는다.
const { chromium } = require('@playwright/test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')

const root = path.resolve(__dirname, '../dist')
const site = 'https://web.invalid'
const until = '2027-02-04T15:00:00Z'
const entry = { memberId: '123', closedAt: 1777777700000, keepUntil: 1877777700000 }
const day = { day: '2026-12-23', joined: 2, active: 1, sales: 0, cost: 0, cohort: 1, retained: 1 }
const headers = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': 'authorization,content-type',
  'access-control-allow-methods': 'GET,POST,OPTIONS,PUT,DELETE',
}

async function run(browser) {
  const page = await browser.newPage({ viewport: { width: 375, height: 812 }, serviceWorkers: 'block' })
  page.setDefaultTimeout(6000)
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  let kept = false, fixedUsed = false, voucher = false, owner = false, signup = false, admin = false
  let emptyStats = true, available = true, blockOrder = false, orderStatus = ''
  let refundsEnabled = false, scenario = 'normal'
  const member = { id:'123', provider:'GOOGLE', grades:0, charged:0, paid:0, joinedAt:until }
  const purchase = { id:7, memberId:123, orderId:'mock-order', store:'GOOGLE', productId:'ai_topup_100',
    questions:100, unused:60, paidWon:5900, refundableWon:3540, status:'GRANTED', sandbox:true, purchasedAt:until }
  const records = []
  const refundCalls = []
  const receipt = { id: 'sample1', product: '모의주문', memberId: '123', amount: 18900, canceled: 0,
    status: 'PAID', books: 1, createdAt: until, duplicate: 1 }
  const pending = () => ({ orderId: 'mock', status: orderStatus, productId: 'pass-3', amount: 11000 })
  let conversions = 0, free = true, reject = false
  let details = 0, grants = 0, price = 11000, listPrice = 29900, orders = 0
  await page.addInitScript(() => {
    localStorage.setItem('bigeup-web-tokens', JSON.stringify({ accessToken: 'mock', refreshToken: 'mock' }))
  })
  await page.route('**/*', async route => {
    const req = route.request()
    const { origin, pathname } = new URL(req.url())
    if (origin === site) {
      const file = path.join(root, pathname)
      const asset = file.startsWith(root + path.sep) && fs.statSync(file, { throwIfNoEntry: false })?.isFile()
      return route.fulfill({ path: asset ? file : path.join(root, 'index.html') })
    }
    if (origin !== 'https://dev-api.bigeup.com') return route.abort()
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers })
    const res = (json, status = 200) => route.fulfill({ status, headers, json })
    const endpoint = pathname.replace('/api/v1/', '')
    switch (endpoint) {
      case 'members/me':
        return res({ nextStep: signup ? 'PROFILE' : 'HOME', provider: 'GOOGLE', nickname: '연습',
          exam: 'HIGH3', consents: { questions: true, marketing: false } })
      case 'members/me/profile':
        signup = false
        return res({ nextStep: 'HOME' })
      case 'pass/orders':
        if (blockOrder) return res({ code: 'PASS_NOT_READY' }, 409)
        orders++
        return res({ amount: price === 0 ? 0 : 17900, orderId: 'mock', free: price === 0 && free })
      case 'pass/orders/mock/convert':
        assert.equal(req.method(), 'POST')
        assert.equal(req.postData(), null)
        conversions++
        if (reject) return res({ code: 'PASS_PRICE_CHANGED' }, 409)
        return res({ orderId: 'mock', productId: 'pass-3', amount: 0, status: 'PAID' })
      case 'pass/prices':
        return res([{ productId: 'pass-3', price: owner ? 0 : price, listPrice, available, owned: owner, credits: price ? 100 : 0, useUntil: "2027-11-18" }])
      case 'pass/books':
        return res({ subjects: ['math-algebra'], books: grants ? [{ subject: 'math-prob-stat', kind: 'TRIAL', until }] : [] })
      case 'ai/usage':
        return res({ left: grants ? 40 : 10 })
      case 'invites/me':
        return res({ code: 'SELF1234', sent: 0, benefits: 0, maxBenefits: 7, friendCodeUntil: until,
          landing:{received:0,max:1},friendReceived:{received:0,max:1},friendSent:{received:2,max:5,left:3,waiting:1},
          vouchers: voucher ? [{ id: 15, source: 'FRIEND_RECEIVED', months: 1, usable:true }] : [] })
      case 'invites/current':
        return res({ code: 'EVENT888', months: 2 })
      case 'invites/redeem':
        if (req.postDataJSON().code !== 'FRIEND') return res({ code: 'INVITE_NOT_FOUND' }, 404)
        voucher = true
        return res({ result: 'VOUCHER', voucherId: 15 })
      case 'invites/vouchers/15/use':
        if (req.postDataJSON().subject === 'math-calculus1') return res({code:'PASS_NOT_READY'},409)
        if (req.postDataJSON().subject !== 'math-prob-stat') return res({ code: 'INVALID_INPUT' }, 400)
        grants++
        voucher = false
        return res({ result: 'APPLIED', until })
      case 'pass/orders/mock':
        return res(pending())
      case 'pass/orders/mock/confirm':
        if (orderStatus) return res(pending())
        return res({ code: 'PASS_PRICE_CHANGED' }, 409)
      case 'pass/redeem':
        if (fixedUsed || req.postDataJSON().code !== 'FIXED') return res({ code: 'ADMIN_CONFLICT' }, 409)
        fixedUsed = true
        return res({ subject: 'math-calculus1', until })
      case 'admin/members': return res({ items:[member], more:false })
      case 'admin/members/123': return res({ member, left:60, books:[], history:[], usage:[] })
      case 'admin/members/123/topups':
        return res([purchase, { ...purchase, id:8, store:'APPLE', paidWon:null, refundableWon:null }])
      case 'admin/topups/7/refund-record':
        assert.equal(req.method(),'POST')
        records.push(req.postDataJSON())
        Object.assign(purchase, {status:'REFUNDED',unused:0,refundableWon:0})
        return route.fulfill({status:204,headers})
      case 'admin/orders': return res({ items: [receipt, { ...receipt, id: 'sample2', duplicate: 0 }], more: false })
      case 'admin/orders/sample1': return res({ order: receipt, events: [] })
      case 'admin/settings': return res({ refund: refundsEnabled })
      case 'admin/orders/sample1/refund': {
        assert.equal(req.method(), 'GET')
        const { type, requestedOn } = Object.fromEntries(new URL(req.url()).searchParams)
        const daily = type === 'TERMINATION'
        return res({ orderId:'sample1', type, requestedOn, paidAmount:18900, canceledAmount:0,
          refundAmount:daily ? 7560 : 18900, deduction:daily ? 11340 : 0, usedDays:daily ? 120 : 0, totalDays:200,
          paidOn:'2026-01-10', openedOn:daily ? '2026-01-11' : null, useUntil:'2026-07-28', creditsIssued:100,
          creditsLeft:40, partialCancelable:scenario==='offline' ? null : true, bankTransfer:scenario==='manual',
          duplicate:true, refundsBefore:1, solvedSincePaid:35, conversionOrderId:null,
          blocked:scenario==='blocked' ? '전환을 먼저 취소하세요' : null })
      }
      case 'admin/orders/sample1/cancel':
      case 'admin/orders/sample1/manual-refund': {
        assert.equal(req.method(), 'POST')
        refundCalls.push({ endpoint, body:req.postDataJSON() })
        if (scenario==='changed') return res({ code:'PASS_REFUND_CHANGED' },409)
        if (scenario==='unknown') return res({ code:'PASS_REFUND_UNKNOWN' },503)
        return res({ orderId:'sample1',status:'PARTIAL_CANCELED' })
      }
      case 'admin/me':
        return admin ? res({}) : res({ code: 'FORBIDDEN' }, 403)
      case 'admin/dashboard':
        return res({ current: emptyStats ? [] : [day], previous: emptyStats ? [] : [day], features: [], average: 1, median: 1, users: 1,
          buyers: 0, revenuePerBuyer: 0, costPerBuyer: 0, asOf: until })
      case 'admin/pending-counts':
        return res({ inquiries: 0, reports: 0 })
      case 'admin/support/threads':
        return res({ threads: [{ memberId: '556', nickname: '모의회원', waitingSince: 1777777777000,
          lastFrom: 'STUDENT', lastText: '질문' }], next: null, waitingCount: 1 })
      case 'admin/support/threads/556/messages':
        return res({ memberId: '556', nickname: '모의회원', keep: kept, contact: null,
          messages: [{ id: '1', at: 1777777777000, from: 'STUDENT', text: '확인 부탁' }] })
      case 'admin/support/threads/556/keep':
        kept = req.method() === 'PUT' && req.postDataJSON().keep
        return route.fulfill({ headers, status: 204 })
      case 'admin/support/archive':
        return res({ threads: [entry], next: null })
      case 'admin/support/archive/123':
        details++
        return res({ ...entry, contact: null, messages: [{ id: '2', from: 'STUDENT', text: '모의 보관 문의 내용', at: 1777777700000 }] })
      default:
        errors.push('미등록 요청 ' + endpoint)
        return res({ code: 'OFFLINE' }, 503)
    }
  })

  const go = p => page.goto(site + p, { waitUntil: 'domcontentloaded' })
  const show = t => page.getByText(t).first().waitFor()
  const click = name => page.getByRole('button', { name, exact: true }).first().click()
  await go('/me')
  await page.locator('#invite-input').fill('friend')
  await click('등록하기')
  await show('미사용 이용권 1장')
  const subject = page.locator('select#voucher-subject')
  await subject.selectOption('math-calculus1')
  await click('이용권 사용')
  await show('이 교재는 준비 중')
  await click('사용 확정')
  await show('이용권은 그대로 남아')
  await show('첫 학습 대기 1명')
  await show('친구 코드는 가입 후 3일')
  assert.equal(grants, 0)
  await subject.selectOption('math-prob-stat')
  await click('이용권 사용')
  await click('사용 확정')
  await show('AI 선생님 40개 남음')
  await show('미사용 이용권 0장')
  assert.equal(grants, 1)
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 375)

  await page.locator('details summary').first().click()
  await page.getByLabel('과목 지정 코드').fill('fixed')
  await click('지정 교재 받기')
  await show('미적분Ⅰ 체험을 등록했어요')
  await page.getByLabel('과목 지정 코드').fill('fixed')
  await click('지정 교재 받기')
  await show('이미 사용했거나 등록할 수 없는')

  available = false
  await go('/pass')
  await page.getByRole('button', { name: '판매 준비 중' }).first().waitFor()
  assert.equal(await page.locator('a[href="/checkout/pass-3"]').count(), 0)
  await go('/pass/pass-3')
  await page.getByRole('button', { name: '판매 준비 중' }).waitFor()
  assert.equal(await page.locator('a[href="/checkout/pass-3"]').count(), 0)
  await go('/checkout/pass-3')
  await show('아직 준비 중인 교재가')
  available = undefined
  await go('/checkout/pass-3')
  await show('판매 여부를 확인할 수 없어요')
  assert.equal(orders, 0)
  available = true
  blockOrder = true
  await go('/checkout/pass-3')
  await show('아직 준비 중인 교재가')
  blockOrder = false
  await go('/pass/pass-3')
  await show('₩11,000')
  await show('2027-11-18까지')
  await show('AI 질문권 100개')
  await go('/checkout/pass-3')
  await show('상품 가격이 변경 중이에요')
  assert.equal(orders,1)
  price = 0
  await go('/pass/pass-3')
  await show('무료 전환 안내')
  await go('/checkout/pass-3')
  await show('추가 지급되는 AI 질문권 0개')
  const convert = page.getByRole('button', { name: '무료 전환하기' })
  await convert.waitFor()
  assert.equal(await convert.isDisabled(), true)
  assert.equal(conversions, 0)
  await page.getByRole('checkbox').first().check()
  await convert.click()
  await show('패스 무료 전환을 완료했어요')
  assert.equal(conversions, 1)
  free = false
  await go('/checkout/pass-3')
  await show('상품 가격이 변경 중이에요')
  assert.equal(conversions, 1)
  free = true
  reject = true
  await go('/checkout/pass-3')
  await convert.waitFor()
  await page.getByRole('checkbox').first().check()
  await convert.click()
  await show('가격이 달라졌어요')
  assert.equal(conversions, 2)
  assert.equal(await convert.isDisabled(), true)
  price = 18600
  listPrice = 27900
  await go('/checkout/pass-3')
  await show('상품 가격이 변경 중이에요')
  assert.equal(orders,4)
  price = 11000
  listPrice = 29900
  await go('/refund')
  await show('정식 열람과 전액 환불')
  await show('구매 건별 환불액')
  owner = true
  await go('/pass/pass-3')
  await show('구매 완료')
  owner = false
  await go('/checkout/success?paymentKey=test&orderId=mock&amount=11000')
  await show('새 가격 확인하기')
  orderStatus = 'PARTIAL_CANCELED'
  await go('/checkout/success?paymentKey=test&orderId=mock&amount=11000&attempt=2')
  await show('일부 금액이 환불된 주문이에요')
  assert.equal(await page.getByText('다시 결제하기').count(), 0)
  orderStatus = 'CONFIRMING'
  await go('/checkout/success?paymentKey=test&orderId=mock&amount=11000&attempt=3')
  await page.getByText('결제 승인을 기다리고 있어요').waitFor({ timeout: 30000 })
  assert.equal(await page.getByText('다시 결제하기').count(), 0)

  signup = true
  await go('/signup?next=%2Fme')
  await page.fill('#nickname', '모의학생')
  await page.fill('#signup-code', 'badcode')
  await click('가입 마치기')
  await show('코드를 찾을 수 없어요')
  await click('계속하기')
  await page.waitForURL(site + '/me')
  await go('/')
  await show('EVENT888')
  await show('₩11,000')

  admin = true
  await page.setViewportSize({ width: 1440, height: 1000 })
  await go('/admin')
  await show('비교할 기간의 일별 통계')
  emptyStats = false
  await click('다시 불러오기')
  await show('일별 추이')
  await page.getByText('보관 문의', { exact: true }).first().click()
  await show('회원 #123')
  assert.equal(details, 0)
  await page.getByText('회원 #123', { exact: true }).first().click()
  await show('모의 보관 문의 내용')
  assert.equal(details, 1)
  await page.getByText('고객센터', { exact: true }).first().click()
  await page.getByText('모의회원', { exact: true }).first().click()
  page.once('dialog', d => d.dismiss())
  await click('보관 대상으로 지정')
  assert.equal(kept, false)
  page.once('dialog', d => d.accept())
  await click('보관 대상으로 지정')
  await show('일반 문의로 변경')
  assert.equal(kept, true)
  await page.getByText('결제 관리', { exact: true }).first().click()
  await show('중복 결제 확인 필요')
  assert.equal(await page.getByText('중복 결제 확인 필요').count(), 1)
  await click('sample1 상세')
  await show('자동 환불되지 않습니다')
  const dialog = page.getByRole('dialog')
  const calculate = async () => {
    await dialog.getByLabel('신청일 (한국 시간)').fill('2026-05-10')
    await click('환불액 계산')
    await dialog.getByText(/예상 환불액/).waitFor()
  }
  const reopen = async () => {
    await dialog.getByRole('button', { name:'닫기' }).click()
    await click('sample1 상세')
  }
  const submitRefund = async (action='환불 처리') => {
    await dialog.getByLabel('환불 사유').fill('테스트')
    page.once('dialog', d => d.accept())
    await click(action)
  }
  await calculate()
  await show('실제 이용 내역을 확인해 주세요')
  await show('결제일 0시부터 풀이 35회')
  await show('서버에서 환불 처리가 비활성화')
  assert.equal(await dialog.getByLabel('환불 사유').count(), 0)
  refundsEnabled = true
  await reopen()
  scenario = 'blocked'
  await calculate()
  await show('전환을 먼저 취소하세요')
  assert.equal(await dialog.getByLabel('환불 사유').count(),0)
  scenario = 'offline'
  await calculate()
  await show('결제사 조회가 필요합니다')
  assert.equal(await dialog.getByLabel('환불 사유').count(),0)
  await dialog.getByLabel('환불 유형').selectOption('TERMINATION')
  assert.equal(await dialog.getByText(/예상 환불액/).count(),0)
  scenario = 'changed'
  await calculate()
  await show('예상 환불액 7,560원')
  await dialog.getByLabel('환불 사유').fill('테스트')
  page.once('dialog', d => d.dismiss())
  await click('환불 처리')
  assert.equal(refundCalls.length,0)
  await submitRefund()
  await show('환불 금액이 바뀌어 중단했습니다')
  assert.equal(await dialog.getByLabel('환불 사유').count(),0)
  assert.equal(refundCalls.length,1)
  const { requestId,...args } = refundCalls[0].body
  assert.match(requestId,/^[a-f0-9-]{36}$/)
  assert.deepEqual(args, { type:'TERMINATION', requestedOn:'2026-05-10', expectedAmount:7560, reason:'테스트' })
  scenario = 'normal'
  await calculate()
  await submitRefund()
  await show('환불 처리 완료')
  assert.equal(refundCalls.length,2)
  assert.notEqual(refundCalls[1].body.requestId,requestId)
  await reopen()
  scenario = 'manual'
  await dialog.getByLabel('환불 유형').selectOption('COMPANY_FAULT')
  await calculate()
  await dialog.getByLabel('송금일').fill('2026-05-11')
  await dialog.getByLabel('실제 송금을 완료했습니다').check()
  await submitRefund('직접 송금 기록')
  await show('직접 송금 기록 완료')
  assert.equal(refundCalls[2].endpoint,'admin/orders/sample1/manual-refund')
  assert.equal(refundCalls[2].body.refund.expectedAmount,18900)
  assert.equal(refundCalls[2].body.sentOn,'2026-05-11')
  assert.deepEqual(Object.keys(refundCalls[2].body).sort(),['refund','sentOn'])
  await reopen()
  scenario = 'unknown'
  await calculate()
  await submitRefund()
  await show('10분 뒤 주문 내역을 확인')
  assert.equal(await dialog.getByRole('button',{ name:'환불액 계산' }).isDisabled(),true)
  assert.equal(refundCalls.length,4)
  await dialog.getByRole('button', {name:'닫기'}).click()
  await page.getByText('회원 관리', {exact:true}).first().click()
  await click('123 상세')
  await click('질문권 구매 내역 보기')
  await show('설정가 기준 예상 결제액 5,900원')
  await show('예상 환불액 3,540원')
  await show('주문 번호와 실결제액을 대조')
  await show('Apple에서 환불 여부')
  assert.equal(await dialog.getByRole('button',{name:'Google 환불 기록'}).count(),1)
  await dialog.getByLabel('질문권 환불 사유').fill('테스트')
  await click('Google 환불 기록')
  assert.equal(records.length,0)
  await dialog.getByLabel('Google Play에서 이 주문의 환불 완료').check()
  page.once('dialog', d => d.accept())
  await click('Google 환불 기록')
  await show('REFUNDED')
  assert.equal(records.length,1)
  assert.deepEqual(Object.keys(records[0]).sort(),['reason','requestId'])
  assert.match(records[0].requestId,/^[a-f0-9-]{36}$/)
  assert.equal(await dialog.getByRole('button',{name:'Google 환불 기록'}).count(),0)
  assert.equal(refundCalls.length,4)
  assert.deepEqual(errors, [])
  console.log('가입·초대·이용권·판매 제한·전환·승인 대기·부분 환불·중복 결제·문의 보관·환불액 변경·중도해지·수동 송금 기록·처리 불명·질문권 환불 기록 검사 통과')
}

async function main() {
  const browser = await chromium.launch({
    channel: 'chrome', headless: true,
    args: ['--disable-background-networking', '--disable-component-update', '--disable-sync', '--host-resolver-rules=MAP * ~NOTFOUND'],
  })
  try {
    await run(browser)
  } finally {
    await browser.close()
  }
}
main().catch(e => { console.error(e.stack); process.exitCode = 1 })
