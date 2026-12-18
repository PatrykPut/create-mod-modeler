import { expect, test } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { openIronChain, testAddonJar } from './helpers.ts'

let errors: string[]

test.beforeEach(({ page }) => {
  errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text())
  })
})

test.afterEach(() => expect(errors).toEqual([]))

test('starts with an empty plan', async ({ page }) => {
  await page.goto('./')
  await expect(
    page.getByRole('heading', { name: 'Create Mod Modeler' }),
  ).toBeVisible()
  await expect(
    page.getByRole('heading', { name: 'What do you want to make?' }),
  ).toBeVisible()
  await expect(page.locator('.summary')).toHaveCount(0)
})

test('links from the footer to the about text and FAQ', async ({ page }) => {
  await page.goto('./')
  await page.getByRole('link', { name: 'About & FAQ' }).click()
  await expect(
    page.getByRole('heading', { name: 'How is stress (SU) calculated?' }),
  ).toBeInViewport()
})

test('adds a recipe through the search', async ({ page }) => {
  await page.goto('./')
  await page.getByRole('button', { name: 'Add recipe' }).click()
  await page.getByPlaceholder('Search recipes by item…').fill('Andesite Alloy')
  await page.locator('.result').first().click()
  await expect(page.locator('.react-flow__node')).toHaveCount(1)
  await expect(page.locator('.react-flow__node')).toContainText(
    'Andesite Alloy',
  )
})

test('opens an example plan from the empty canvas', async ({ page }) => {
  await page.goto('./')
  await page.getByRole('button', { name: /Iron from cobblestone/ }).click()
  await expect(page.getByLabel('Plan name')).toHaveValue(
    'Iron from cobblestone',
  )
  await expect(page.locator('.react-flow__node')).toHaveCount(5)
  await expect(page.locator('.summary')).toContainText('Iron Ingot')
})

test('builds a chain by clicking items', async ({ page }) => {
  await page.goto('./')
  await page.getByRole('button', { name: /Search for an item/ }).click()
  await page.getByPlaceholder('Search recipes by item…').fill('gravel')
  await page.locator('.result', { hasText: 'Millstone' }).first().click()
  // the first step gets a target, so the plan has numbers right away
  await expect(page.getByLabel('Make per minute')).toHaveValue('60')
  await page
    .getByRole('button', { name: 'Find what makes Cobblestone' })
    .click()
  await page.locator('.result', { hasText: 'Generator' }).first().click()
  await expect(page.locator('.react-flow__node')).toHaveCount(2)
  await expect(page.locator('.react-flow__edge')).toHaveCount(1)
  // the new step is selected and shows its settings
  await expect(page.getByLabel('Unlimited')).toBeChecked()
  await expect(page.locator('.summary')).not.toContainText('Shortage')
})

test('keeps a typed rate as typed in every time unit', async ({ page }) => {
  await openIronChain(page)
  await page.getByText('Settings', { exact: true }).click()
  await page.getByLabel('Show rates').selectOption('hour')
  await page.keyboard.press('Escape')
  await page
    .locator('.react-flow__node', { hasText: 'Mechanical Press' })
    .locator('.node-title')
    .click()
  const target = page.getByLabel('Make per hour')
  await target.fill('')
  await target.pressSequentially('1000')
  await expect(target).toHaveValue('1000')

  // switching the unit shows a rounded rate, not the full float
  await page.getByText('Settings', { exact: true }).click()
  await page.getByLabel('Show rates').selectOption('minute')
  await expect(page.getByLabel('Make per minute')).toHaveValue('16.666667')
  await page.getByLabel('Show rates').selectOption('hour')
  await expect(target).toHaveValue('1000')
})

test('offers only farms, generators and pumps as sources', async ({ page }) => {
  await page.goto('./')
  await page.getByRole('button', { name: 'Add source' }).click()
  const search = page.getByPlaceholder('Search sources…')
  await search.fill('boat')
  await expect(page.locator('.dialog-results')).toContainText('Nothing found.')
  await search.fill('oak log')
  await expect(page.locator('.result').first()).toContainText(
    'Oak LogTree farm',
  )
})

test('imports a plan and solves it', async ({ page }) => {
  await openIronChain(page)
  const summary = page.locator('.summary')
  await expect(summary).toContainText('Iron Ingot')
  await expect(summary).toContainText('2/min')
  await expect(summary).toContainText('needs 2 lanes')
  await expect(page.locator('.react-flow__node')).toHaveCount(5)
})

test('selects every node with Ctrl+A, but not inside a text field', async ({
  page,
}) => {
  await openIronChain(page)
  const selected = page.locator('.react-flow__node.selected')
  await page.getByLabel('Plan name').press('ControlOrMeta+a')
  await expect(selected).toHaveCount(0)
  await page.locator('.react-flow__pane').click()
  await page.keyboard.press('ControlOrMeta+a')
  await expect(selected).toHaveCount(5)
  // settings stay folded while several nodes are selected
  await expect(page.locator('.node-details')).toHaveCount(0)
})

test('undoes and redoes changes with Ctrl+Z and Ctrl+Y', async ({ page }) => {
  await openIronChain(page)
  const nodes = page.locator('.react-flow__node')
  const first = nodes.first()
  const start = await first.boundingBox()

  // a whole drag is one step
  await first.locator('.node-header').hover()
  await page.mouse.down()
  await page.mouse.move(start!.x + 60, start!.y + 40, { steps: 10 })
  await page.mouse.move(start!.x + 160, start!.y + 90, { steps: 10 })
  await page.mouse.up()
  await expect
    .poll(async () => (await first.boundingBox())!.x)
    .not.toBeCloseTo(start!.x, 0)
  await page.keyboard.press('ControlOrMeta+z')
  await expect
    .poll(async () => (await first.boundingBox())!.x)
    .toBeCloseTo(start!.x, 0)

  // deleting a node and its edges is one step
  const edges = page.locator('.react-flow__edge')
  const edgeCount = await edges.count()
  await page.locator('.react-flow__pane').click()
  await first.locator('.node-header').click()
  await page.keyboard.press('Delete')
  await expect(nodes).toHaveCount(4)
  await page.keyboard.press('ControlOrMeta+z')
  await expect(nodes).toHaveCount(5)
  await expect(edges).toHaveCount(edgeCount)
  await page.keyboard.press('ControlOrMeta+y')
  await expect(nodes).toHaveCount(4)
  await page.keyboard.press('ControlOrMeta+Shift+z')
  await expect(nodes).toHaveCount(4)
  await page.keyboard.press('ControlOrMeta+z')
  await expect(nodes).toHaveCount(5)
  await expect(page.locator('.summary')).toContainText('Iron Ingot')
})

test('changes the belt speed on an edge', async ({ page }) => {
  await openIronChain(page)
  await page.getByRole('button', { name: /needs 2 belts/ }).click()
  await page.getByLabel('Belt RPM').fill('64')
  // 64 RPM carries 160 items/min, enough for 144 cobblestone
  await expect(
    page.getByRole('button', { name: '144/min by belt' }),
  ).toHaveCount(2)
  await expect(page.locator('.summary')).not.toContainText('Bottlenecks')
})

test('opens a share link as a new plan', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await openIronChain(page)
  await page.getByRole('button', { name: 'Copy share link' }).click()
  await expect(page.getByRole('status')).toContainText('copied')
  const link = await page.evaluate(() => navigator.clipboard.readText())
  expect(link).toContain('#plan=')

  await page.goto(link)
  await expect(page.getByLabel('Plan name')).toHaveValue('Iron chain (2)')
  await expect(page.locator('.react-flow__node')).toHaveCount(5)
  expect(new URL(page.url()).hash).toBe('')
})

test('explains assumptions in tooltips', async ({ page }) => {
  await openIronChain(page)
  await page.locator('.react-flow__node .info').first().hover()
  await expect(page.getByRole('tooltip')).toContainText('optimised generator')
})

test('loads addon recipes from a mod jar', async ({ page }) => {
  await page.goto('./')
  await page.getByRole('button', { name: 'Addons' }).click()
  const chooser = page.waitForEvent('filechooser')
  await page.getByRole('button', { name: /Drop mod \.jar/ }).click()
  await (await chooser).setFiles(testAddonJar())
  const dialog = page.getByRole('dialog', { name: 'Addon recipes' })
  await expect(dialog).toContainText('Loaded Test Addon.')
  await expect(dialog.locator('.pack-row')).toContainText(
    'Test Addon 1.01 recipe · 1 skipped',
  )
  await dialog.getByRole('button', { name: 'Close' }).click()

  await page.getByRole('button', { name: 'Add recipe' }).click()
  await page.getByPlaceholder('Search recipes by item…').fill('Test Plate')
  await page.locator('.result').first().click()
  const node = page.locator('.react-flow__node')
  await expect(node).toContainText('Test Plate')
  await expect(node.locator('img[src^="blob:"]')).toHaveCount(1)

  // packs and the plan survive a reload
  await page.reload()
  await expect(page.getByRole('button', { name: 'Addons (1)' })).toBeVisible()
  await expect(page.locator('.react-flow__node')).toContainText('Test Plate')

  // the plan keeps its addon recipe, so exports work without the pack
  await page.getByText('Plans', { exact: true }).click()
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Export plan file' }).click()
  const file = JSON.parse(
    readFileSync(await (await download).path(), 'utf-8'),
  ) as { plan: { addons: { recipes: { id: string }[] } } }
  expect(file.plan.addons.recipes.map((r) => r.id)).toEqual([
    'testaddon:pressing/test_plate',
  ])

  await page.getByRole('button', { name: 'Addons (1)' }).click()
  await page.getByRole('button', { name: 'Remove Test Addon' }).click()
  await page.getByRole('button', { name: 'Close' }).click()
  await expect(node).toContainText('Test Plate')
  await expect(node).toContainText(
    'Test Addon 1.0 is not loaded; using the copy saved in this plan.',
  )
  await expect(node.locator('img[src^="data:image/png"]')).toHaveCount(1)
})
