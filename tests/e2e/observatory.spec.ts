import { expect, test, type Page } from '@playwright/test';

async function openObservatory(page: Page) {
  await page.addInitScript(() => {
    sessionStorage.setItem('lithosphere-intro', 'complete');
  });
  await page.goto('/');
  const engine = page.getByLabel('Interactive WebGL cutaway Earth engine');
  await expect(engine).toBeVisible({ timeout: 30_000 });
  await expect(engine.locator('canvas')).toBeVisible({ timeout: 30_000 });
}

test('renders real WebGL modes and applies layer material opacity', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'desktop renderer controls');
  await openObservatory(page);
  const outerCore = page.getByLabel('Outer Core opacity');
  const output = outerCore.locator('xpath=..').locator('output');

  await outerCore.fill('0', { force: true });
  await expect(output).toHaveText('0.00');

  await outerCore.fill('0.9', { force: true });
  await expect(output).toHaveText('0.90');
  await page
    .getByRole('button', { name: 'Planet Overview' })
    .click({ force: true });
  await expect(
    page.getByRole('button', { name: 'Planet Overview' }),
  ).toHaveAttribute('aria-pressed', 'true');

  await page
    .getByRole('button', { name: 'Exploded Layers' })
    .click({ force: true });
  await expect(page.locator('.timeline-title strong')).toContainText(
    'Exploded Layers',
  );
});

test('selects an event, propagates waves, and exposes inspector tabs', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'desktop seismic flow');
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  await openObservatory(page);

  await page
    .getByRole('button', { name: 'Seismic' })
    .click({ force: true });
  await expect(
    page.getByRole('button', { name: 'Wave propagation' }),
  ).toBeVisible();
  await page
    .getByRole('button', { name: 'Wave propagation' })
    .click({ force: true });
  await expect(page.getByRole('button', { name: 'Stop wave' })).toBeVisible();
  await expect(page.locator('.sr-live')).toContainText(
    'Wave propagation started',
  );

  await page.getByRole('tab', { name: 'Signals' }).click({ force: true });
  await expect(
    page.getByRole('heading', { name: 'Station Comparison' }),
  ).toBeVisible();
  await page.getByRole('tab', { name: 'Context' }).click({ force: true });
  await expect(
    page.getByRole('heading', { name: 'Layer Context' }),
  ).toBeVisible();
  await page.getByRole('tab', { name: 'Method' }).click({ force: true });
  await expect(page.getByText('Single WebGL2 canvas, ACES tone mapping')).toBeVisible();
  expect(errors.filter((item) => !item.includes('WebGLRenderer'))).toEqual([]);
});

test('runs borehole, field volume, and observatory workflows', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'desktop scientific tools');
  test.setTimeout(240_000);
  await openObservatory(page);

  await page
    .getByRole('button', { name: 'Boreholes' })
    .click({ force: true });
  await expect(
    page.getByRole('heading', { name: /BH-01 \/ Atacama Shear A/i }),
  ).toBeVisible();
  await page
    .getByRole('button', { name: 'Enter descent' })
    .click({ force: true });
  await expect(page.getByRole('button', { name: 'Pause descent' })).toBeVisible();
  const descent = page.getByLabel(/Descent depth/i);
  await expect
    .poll(async () => Number(await descent.inputValue()))
    .toBeGreaterThan(0);
  await page
    .getByRole('button', { name: 'Pause descent' })
    .click({ force: true });

  const fieldMode = page.getByRole('button', {
    name: 'Field Volume',
    exact: true,
  });
  await fieldMode.click({ force: true });
  await expect(fieldMode).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('heading', { name: 'Volume probe' })).toBeVisible();
  const maximumDepth = page.getByLabel('Field maximum depth');
  await expect(maximumDepth).toBeVisible();
  await maximumDepth.fill('1000', { force: true });
  await expect(maximumDepth.locator('xpath=..')).toContainText('1000 km');
  await page
    .getByRole('button', { name: 'Probe field volume' })
    .click({ force: true });
  await expect(page.getByRole('heading', { name: 'Volume probe' })).toBeVisible();

  await page
    .getByRole('button', { name: 'Enter observatory' })
    .click({ force: true });
  await expect(page.getByRole('button', { name: 'Exit observatory' })).toBeVisible();
  await page
    .getByRole('button', { name: 'Exit observatory' })
    .click({ force: true });
  await expect(page.getByRole('button', { name: 'Enter observatory' })).toBeVisible();
});

test('draws a great-circle transect and distance measurement on the globe', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'desktop pointer workflow');
  test.setTimeout(180_000);
  await openObservatory(page);
  const canvas = page
    .getByLabel('Interactive WebGL cutaway Earth engine')
    .locator('canvas');
  const box = await canvas.boundingBox();
  expect(box).not.toBeNull();
  if (!box) return;

  await page
    .getByRole('button', { name: 'Transect' })
    .first()
    .click({ force: true });
  await expect(
    page.getByRole('button', { name: 'Transect' }).first(),
  ).toHaveAttribute('aria-pressed', 'true');
  await canvas.click({
    position: { x: box.width * 0.36, y: box.height * 0.68 },
    force: true,
  });
  const transectProfile = page.getByRole('region', {
    name: 'Transect profile',
  });
  await expect(transectProfile).toContainText('1 point placed');
  await canvas.click({
    position: { x: box.width * 0.33, y: box.height * 0.36 },
    force: true,
  });
  await expect(transectProfile).toBeVisible();
  await expect(transectProfile).toContainText('samples');

  await page
    .getByRole('button', { name: 'Measure distance' })
    .click({ force: true });
  await expect(
    page.getByRole('button', { name: 'Measure distance' }),
  ).toHaveClass(/active/);
  await canvas.click({
    position: { x: box.width * 0.35, y: box.height * 0.61 },
    force: true,
  });
  await canvas.click({
    position: { x: box.width * 0.31, y: box.height * 0.32 },
    force: true,
  });
  await expect(
    page.getByRole('heading', { name: 'Great-circle measurement' }),
  ).toBeVisible();
});

test('timeline range, magnitude, depth, playback, and reset are functional', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'desktop timeline controls');
  await openObservatory(page);
  const timeline = page.getByLabel('Seismic timeline');
  const initialCount = Number(await timeline.getAttribute('data-visible-events'));

  await page
    .getByRole('button', { name: 'Show timeline data provenance' })
    .click({ force: true });
  const provenance = page.getByRole('dialog', {
    name: 'Timeline data provenance',
  });
  await expect(provenance).toContainText('USGS ComCat / FDSN Event');
  await expect(provenance).toContainText('17,833 catalog');
  await page
    .getByRole('button', { name: 'Close timeline data provenance' })
    .click({ force: true });

  await page.getByRole('button', { name: '6H', exact: true }).click({
    force: true,
  });
  const sixHourStart = Date.parse(
    (await timeline.getAttribute('data-window-start'))!,
  );
  const sixHourEnd = Date.parse(
    (await timeline.getAttribute('data-window-end'))!,
  );
  expect(sixHourEnd - sixHourStart).toBe(6 * 60 * 60 * 1000);

  await page
    .getByRole('button', { name: 'Earlier timeline window' })
    .click({ force: true });
  await expect
    .poll(async () =>
      Date.parse((await timeline.getAttribute('data-window-end'))!),
    )
    .toBeLessThan(sixHourEnd);

  const chart = page.locator('.histogram');
  const chartBox = await chart.boundingBox();
  expect(chartBox).not.toBeNull();
  const beforeDrag = Date.parse(
    (await timeline.getAttribute('data-window-end'))!,
  );
  await page.mouse.move(
    chartBox!.x + chartBox!.width * 0.52,
    chartBox!.y + chartBox!.height * 0.48,
  );
  await page.mouse.down();
  await page.mouse.move(
    chartBox!.x + chartBox!.width * 0.65,
    chartBox!.y + chartBox!.height * 0.48,
    { steps: 5 },
  );
  await page.mouse.up();
  await expect
    .poll(async () =>
      Date.parse((await timeline.getAttribute('data-window-end'))!),
    )
    .toBeLessThan(beforeDrag);

  await page.getByRole('button', { name: '7D' }).click({ force: true });
  await expect(page.getByRole('button', { name: '7D' })).toHaveClass(/active/);
  await page
    .getByRole('spinbutton', { name: /Magnitude Filter/i })
    .fill('7', { force: true });
  await page
    .locator('.depth-filter input[type="range"]')
    .fill('120', { force: true });
  await expect
    .poll(async () => Number(await timeline.getAttribute('data-visible-events')))
    .toBeLessThan(initialCount);

  await page
    .getByRole('button', { name: 'Play timeline' })
    .click({ force: true });
  await expect(page.getByRole('button', { name: 'Pause timeline' })).toBeVisible();
  await page
    .getByRole('button', { name: 'Reset view' })
    .click({ force: true });
  await expect(page.locator('.sr-live')).toContainText('View reset');
  await expect(page.getByRole('button', { name: 'Cutaway' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
});

test('exports both the WebGL scene and full dashboard as PNG downloads', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'desktop export workflow');
  test.setTimeout(240_000);
  await openObservatory(page);
  const exportButton = page
    .getByRole('button', { name: 'Export PNG', exact: true })
    .first();

  await exportButton.dispatchEvent('click');
  await expect(page.getByRole('dialog', { name: 'Export PNG' })).toBeVisible();
  await page.getByRole('button', { name: '1x' }).dispatchEvent('click');
  const sceneDownloadPromise = page.waitForEvent('download');
  await page
    .getByRole('button', { name: 'Render and download' })
    .dispatchEvent('click');
  const sceneDownload = await sceneDownloadPromise;
  expect(sceneDownload.suggestedFilename()).toMatch(
    /^lithosphere-scene-.*\.png$/,
  );
  const sceneStream = await sceneDownload.createReadStream();
  let sceneSize = 0;
  for await (const chunk of sceneStream) sceneSize += chunk.length;
  expect(sceneSize).toBeGreaterThan(10_000);

  await exportButton.dispatchEvent('click');
  await page
    .getByRole('button', { name: 'Full dashboard' })
    .dispatchEvent('click');
  await page.getByRole('button', { name: '1x' }).dispatchEvent('click');
  const dashboardDownloadPromise = page.waitForEvent('download');
  await page
    .getByRole('button', { name: 'Render and download' })
    .dispatchEvent('click');
  const dashboardDownload = await dashboardDownloadPromise;
  expect(dashboardDownload.suggestedFilename()).toMatch(
    /^lithosphere-dashboard-.*\.png$/,
  );
  const dashboardStream = await dashboardDownload.createReadStream();
  let dashboardSize = 0;
  for await (const chunk of dashboardStream) dashboardSize += chunk.length;
  expect(dashboardSize).toBeGreaterThan(20_000);
});

test('restores state from URL hash', async ({ page, isMobile }) => {
  test.skip(isMobile, 'desktop rail active state');
  await page.addInitScript(() => {
    sessionStorage.setItem('lithosphere-intro', 'complete');
  });
  await page.goto('/#mode=seismic&range=7d&mag=4.2');
  await expect(page.getByLabel('Seismic timeline')).toBeVisible({
    timeout: 30_000,
  });
  await expect(page.locator('.rail-button.active')).toContainText('Seismic', {
    timeout: 30_000,
  });
});

test('mobile portrait exposes dock and bottom sheet', async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, 'mobile only');
  await openObservatory(page);
  await expect(
    page.getByRole('navigation', { name: 'Mobile tools' }),
  ).toBeVisible();
  await expect(page.getByLabel('Dynamic inspector')).toBeVisible();
  await page
    .getByRole('navigation', { name: 'Mobile tools' })
    .getByRole('button', { name: /Seismic/i })
    .click({ force: true });
  const mobileRange = page.getByLabel('Timeline range selector');
  await expect(mobileRange).toBeVisible();
  await mobileRange.selectOption('6h');
  const timeline = page.getByLabel('Seismic timeline');
  await expect
    .poll(async () => {
      const start = Date.parse(
        (await timeline.getAttribute('data-window-start')) ?? '',
      );
      const end = Date.parse(
        (await timeline.getAttribute('data-window-end')) ?? '',
      );
      return (end - start) / 3_600_000;
    })
    .toBe(6);
  const endBeforeShift = Date.parse(
    (await timeline.getAttribute('data-window-end')) ?? '',
  );
  await page
    .getByRole('button', { name: 'Earlier timeline window' })
    .click();
  await expect
    .poll(async () =>
      Date.parse(
        (await timeline.getAttribute('data-window-end')) ?? '',
      ),
    )
    .toBeLessThan(endBeforeShift);
  await page.getByRole('button', { name: /Transect/i }).click({ force: true });
  await expect(page.getByRole('button', { name: /Transect/i })).toBeVisible();
});

test('reduced motion still allows core interaction', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'desktop reduced-motion flow');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openObservatory(page);
  await page.keyboard.press('5');
  await expect(page.locator('.timeline-title strong')).toContainText(
    'Seismic',
    { timeout: 30_000 },
  );
  await page.keyboard.press(' ');
  await expect(page.getByRole('button', { name: /Pause timeline/i })).toBeVisible();
});

test('static fallback appears when WebGL is unavailable', async ({
  browser,
}) => {
  const context = await browser.newContext({
    viewport: { width: 1024, height: 768 },
  });
  await context.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function getContext(
      this: HTMLCanvasElement,
      type: string,
      ...args: unknown[]
    ) {
      if (
        type === 'webgl' ||
        type === 'webgl2' ||
        type === 'experimental-webgl'
      )
        return null;
      return original.call(this, type, ...args);
    } as typeof HTMLCanvasElement.prototype.getContext;
  });
  const page = await context.newPage();
  await page.goto('/');
  await page
    .getByLabel('Observatory intro')
    .getByRole('button', { name: /Skip intro/i })
    .dispatchEvent('click');
  await expect(page.getByText(/fallback mode/i)).toBeVisible();
  await page
    .getByRole('button', { name: /Open data table/i })
    .click({ force: true });
  await expect(
    page.getByRole('heading', { name: /Accessible Data Table/i }),
  ).toBeVisible();
  await context.close();
});

test('does not make external API requests', async ({ page, isMobile }) => {
  test.skip(isMobile, 'desktop data table button lives in the rail');
  const external: string[] = [];
  page.on('request', (request) => {
    const url = new URL(request.url());
    if (!['127.0.0.1', 'localhost'].includes(url.hostname))
      external.push(request.url());
  });
  await openObservatory(page);
  await page.getByRole('button', { name: /Data table/i }).click({
    force: true,
  });
  expect(external).toEqual([]);
});
