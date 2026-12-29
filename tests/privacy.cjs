// 빌드한 웹에서 2027년 1월 5일 21시(한국 시간) 시행 경계를 확인한다. 외부 통신은 차단한다.
const { chromium } = require('@playwright/test')
const fs = require('node:fs')
const path = require('node:path')
const assert = require('node:assert/strict')
const root = path.resolve(__dirname, '../dist')
const site = 'https://local.invalid'

async function check(browser, updated) {
  const page = await browser.newPage({
    viewport: { width: updated ? 1280 : 375, height: 810 },
    timezoneId: 'America/Los_Angeles',
    serviceWorkers: 'block',
  })
  page.setDefaultTimeout(5000)
  await page.clock.setFixedTime(new Date(updated ? '2027-01-05T12:00:00Z' : '2027-01-05T11:59:59Z'))
  await page.route('**/*', route => {
    const url = new URL(route.request().url())
    if (url.origin !== site) return route.abort()
    const file = path.join(root, url.pathname)
    const asset = file.startsWith(root + path.sep) && fs.statSync(file, { throwIfNoEntry: false })?.isFile()
    return route.fulfill({ path: asset ? file : path.join(root, 'index.html') })
  })
  await page.goto(site)
  await page.locator('header').waitFor()
  const link = page.getByRole('link', { name: /개인정보 처리방침 변경 안내/ })
  assert.equal(await link.count(), updated ? 0 : 1)
  if (!updated) await link.click()
  else await page.goto(site + '/privacy')
  await page.getByRole('heading', { name: 'AI 선생님 개인정보 처리방침 변경 안내' }).waitFor()
  const section = page.locator('section').filter({ hasText: '4. 처리 위탁과 국외 이전' })
  const current = section.locator('table').first()
  assert.ok((await current.innerText()).includes('Anthropic'))
  assert.equal((await current.innerText()).includes('OpenAI'), updated)
  assert.equal(await section.locator('details').evaluate(el => el.open), !updated)
  assert.equal((await section.locator('details').textContent()).includes('OpenAI'), !updated)
  await page.getByText(/기본적으로 최대 30일/).waitFor()
  assert.ok((await page.locator('h1 + p').innerText()).includes(updated ? '2027년 1월 5일' : '2026년 11월 13일'))
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  await page.goto(site + '/terms')
  assert.ok((await page.locator('h1 + p').innerText()).includes('2026년 11월 13일'))
  await page.close()
}

async function run() {
  const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--disable-background-networking', '--host-resolver-rules=MAP * ~NOTFOUND'] })
  try {
    await check(browser, false)
    await check(browser, true)
    console.log('PASS: notice, effective date, previous policy, AI data, unrelated terms, mobile and desktop')
  } finally {
    await browser.close()
  }
}
run().catch(e => { console.error(e.stack); process.exitCode = 1 })
