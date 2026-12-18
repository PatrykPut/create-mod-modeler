import { expect, test, type Locator, type Page } from '@playwright/test'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

// Run with `npm run demo` (needs ffmpeg on the PATH); the GIF goes into the README.
const OUT = 'docs/screenshots/demo.gif'
const SIZE = { width: 1280, height: 760 }

/** Headless video has no pointer: draw one that follows the mouse. */
function showPointer() {
  addEventListener('DOMContentLoaded', () => {
    const dot = document.createElement('div')
    dot.style.cssText =
      'position:fixed;z-index:9999;left:0;top:0;width:22px;height:22px;margin:-11px 0 0 -11px;' +
      'border-radius:50%;background:rgb(240 184 68 / 85%);box-shadow:0 0 0 3px #0a2140;pointer-events:none'
    document.body.append(dot)
    addEventListener('mousemove', (e) => {
      dot.style.transform = `translate(${e.clientX}px, ${e.clientY}px)`
    })
  })
}

/** Moves the pointer to the element in steps a viewer can follow, then clicks it. */
async function glide(page: Page, target: Locator) {
  await target.waitFor()
  const box = (await target.boundingBox())!
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, {
    steps: 30,
  })
  await page.waitForTimeout(250)
  await target.click()
}

test('demo GIF', async ({ browser }) => {
  test.setTimeout(90_000)
  const dir = mkdtempSync(join(tmpdir(), 'demo-'))
  const context = await browser.newContext({
    viewport: SIZE,
    recordVideo: { dir, size: SIZE },
  })
  await context.addInitScript(showPointer)
  const page = await context.newPage()
  await page.goto('./')
  await page.mouse.move(640, 600)
  await page.getByRole('button', { name: /Brass sheets/ }).waitFor()
  await page.waitForTimeout(1200)

  await glide(page, page.getByRole('button', { name: /Search for an item/ }))
  await page
    .getByPlaceholder('Search recipes by item…')
    .pressSequentially('gravel', { delay: 120 })
  await page.waitForTimeout(500)
  await glide(page, page.locator('.result', { hasText: 'Millstone' }).first())
  await page.waitForTimeout(1000)

  await glide(
    page,
    page.getByRole('button', { name: 'Find what makes Cobblestone' }),
  )
  await page.waitForTimeout(500)
  await glide(page, page.locator('.result', { hasText: 'Generator' }).first())
  await expect(page.locator('.react-flow__edge')).toHaveCount(1)
  await page.waitForTimeout(1200)

  // ask for more: every step and the stress follow
  await glide(
    page,
    page
      .locator('.react-flow__node', { hasText: 'Millstone' })
      .locator('.node-title'),
  )
  const target = page.getByLabel('Make per minute')
  await target.fill('')
  await target.pressSequentially('240', { delay: 150 })
  await page.waitForTimeout(800)
  await page.mouse.move(850, 480, { steps: 30 })
  await page.waitForTimeout(2500)

  await context.close()
  const video = await page.video()!.path()
  execFileSync('ffmpeg', [
    '-y',
    '-loglevel',
    'error',
    '-i',
    video,
    '-vf',
    'fps=10,scale=880:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=96:stats_mode=diff[p];[b][p]paletteuse=dither=none:diff_mode=rectangle',
    OUT,
  ])
  rmSync(dir, { recursive: true, force: true })
})
