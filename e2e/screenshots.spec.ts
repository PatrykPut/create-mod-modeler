import { test } from '@playwright/test'
import { openIronChain } from './helpers.ts'

// Run with `npm run screenshots`; the images go into the README.
const OUT = 'docs/screenshots'

test('README screenshots', async ({ page }) => {
  await page.goto('./')
  await page.getByRole('button', { name: /Brass sheets/ }).waitFor()
  await page.waitForLoadState('networkidle')
  await page.screenshot({ path: `${OUT}/start.png` })

  await openIronChain(page)
  await page.getByRole('status').waitFor({ state: 'hidden' })
  await page.screenshot({ path: `${OUT}/overview.png` })

  await page.getByRole('button', { name: /needs 2 belts/ }).click()
  // away from the label, so its tooltip does not cover the popover
  await page.mouse.move(700, 800)
  await page.screenshot({ path: `${OUT}/transport.png` })
})

/** og:image in index.html: the iron chain under a title, at the 1.91:1 link preview size. */
test('link preview image', async ({ page }) => {
  await page.setViewportSize({ width: 1200, height: 630 })
  await openIronChain(page)
  await page.getByRole('status').waitFor({ state: 'hidden' })
  await page.evaluate((base) => {
    const style = document.createElement('style')
    style.textContent = `
      .app-header, .app-footer, .summary, .canvas-toolbar,
      .react-flow__attribution { display: none !important; }
      .og-band { display: flex; align-items: center; gap: 22px; padding: 44px 56px 8px; }
      .og-band img { width: 76px; height: 76px; image-rendering: pixelated; }
      .og-band h1 { font: 400 84px/0.9 var(--pixel); }
      .og-band p { margin-top: 8px; font-size: 30px; font-weight: 600; color: var(--chalk-dim); }
      .og-foot { display: flex; gap: 12px; padding: 22px 56px 36px; }
      .og-foot span { padding: 8px 16px; font-size: 24px; font-weight: 700;
        color: var(--brass-ink); background: var(--brass); }
      .og-foot span + span { color: var(--chalk); background: var(--sheet-raised); }
    `
    document.head.append(style)
    const app = document.querySelector('.app')!
    const band = document.createElement('div')
    band.className = 'og-band'
    band.innerHTML = `<img src="${base}favicon.svg" alt="">
      <div><h1>Create Mod Modeler</h1>
      <p>Production planner & stress calculator for Minecraft Create</p></div>`
    const foot = document.createElement('div')
    foot.className = 'og-foot'
    foot.innerHTML = [
      'Free, in your browser',
      'Item rates',
      'Machine counts',
      'Stress (SU)',
    ]
      .map((label) => `<span>${label}</span>`)
      .join('')
    app.prepend(band)
    app.querySelector('.app-body')!.after(foot)
  }, '/create-mod-modeler/')
  // the canvas shrank: fit the chain into what is left
  await page.locator('.react-flow__controls-fitview').click()
  await page.locator('.react-flow__controls').evaluate((controls) => {
    controls.style.visibility = 'hidden'
  })
  await page.waitForTimeout(500)
  await page.screenshot({ path: 'public/og-image.png' })
})
