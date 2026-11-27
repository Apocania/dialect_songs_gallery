import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';

const songPath = '/songs/lai-qu-da-gong';
const catalog = JSON.parse(
  readFileSync(new URL('../../public/content/catalog.json', import.meta.url), 'utf8'),
);

test('地图悬停离开、预览卡移入和 Escape 均正常', async ({ page, isMobile }) => {
  test.skip(isMobile, '触屏没有悬停，另有点按测试');
  await page.goto('/songs');
  const marker = page.getByRole('button', { name: '探索来去打工' });
  await marker.hover();
  await expect(page.locator('.map-svg-label')).toBeVisible();
  await expect(page.locator('.map-preview')).toBeVisible();
  const preview = await page.locator('.map-preview').boundingBox();
  expect(preview!.y + preview!.height).toBeLessThanOrEqual(page.viewportSize()!.height);
  await page.locator('.map-preview a').hover();
  await page.waitForTimeout(400);
  await expect(page.locator('.map-preview')).toBeVisible();
  await page.mouse.move(20, 100);
  await expect(page.locator('.map-preview')).toHaveCount(0);
  await expect(page.locator('.map-svg-label')).toHaveCount(0);
  await marker.hover();
  await page.keyboard.press('Escape');
  await expect(page.locator('.map-preview')).toHaveCount(0);
});

test('键盘预览失焦关闭，Enter 可进入歌曲', async ({ page }) => {
  await page.goto('/songs');
  const marker = page.getByRole('button', { name: '探索来去打工' });
  await expect(page.locator('.province')).toHaveCount(5);
  await page.keyboard.press('Tab');
  await marker.focus();
  await expect(page.locator('.map-preview')).toBeVisible();
  await page.getByRole('button', { name: '放大地图', exact: true }).focus();
  await expect(page.locator('.map-preview')).toHaveCount(0);
  await marker.focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(songPath);
  await expect(page.locator('.song-hero h1')).toBeVisible();
  await expect(page.locator('html')).not.toHaveAttribute('data-navigation', 'atlas');
});

test('触屏点按预览可关闭、点空白收起，再进入歌曲', async ({ page, isMobile }) => {
  test.skip(!isMobile, '仅触屏点按行为');
  await page.goto('/songs');
  const marker = page.getByRole('button', { name: '探索来去打工' });
  await marker.tap();
  await expect(page.locator('.map-preview')).toBeVisible();
  await marker.tap();
  await expect(page.locator('.map-preview')).toHaveCount(0);
  await marker.tap();
  await page.getByRole('button', { name: '关闭歌曲预览' }).tap();
  await expect(page.locator('.map-preview')).toHaveCount(0);
  await marker.tap();
  await page.locator('.map-canvas').tap({ position: { x: 15, y: 15 } });
  await expect(page.locator('.map-preview')).toHaveCount(0);
  await marker.tap();
  await page.locator('.map-preview a').tap();
  await expect(page).toHaveURL(songPath);
  await expect(page.locator('.song-hero h1')).toBeVisible();
});

test('地图筛选、缩放和多曲聚合不会遗留预览', async ({ page, isMobile }) => {
  const data = structuredClone(catalog);
  data.songs.push({ ...data.songs[0], id: 'test-neighbor', title: '相邻测试歌曲' });
  await page.route('**/content/catalog.json', (route) => route.fulfill({ json: data }));
  await page.goto('/songs');
  const cluster = page.getByRole('button', { name: '2 首歌曲，展开列表' });
  await cluster.click();
  await expect(page.locator('.map-preview a')).toHaveCount(2);
  await cluster.click();
  await expect(page.locator('.map-preview')).toHaveCount(0);
  await cluster.click();
  await page.getByRole('button', { name: '放大地图', exact: true }).click();
  await expect(page.locator('.map-preview')).toHaveCount(0);
  if (isMobile) await cluster.tap();
  else await cluster.hover();
  await expect(page.locator('.map-preview')).toBeVisible();
  await page.getByRole('button', { name: '客家话', exact: true }).click();
  await expect(page.locator('.map-preview')).toHaveCount(0);
  await expect(page.locator('.map-svg-label')).toHaveCount(0);
});

test('地图原生转场只执行一次，并可前进后退', async ({ page, isMobile }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.addInitScript(() => {
    const start = document.startViewTransition.bind(document);
    Object.assign(window, { transitionCount: 0, transitionReady: false, snapshotHeading: '' });
    document.startViewTransition = ((update: ViewTransitionUpdateCallback) => {
      const state = window as unknown as {
        transitionCount: number;
        transitionReady: boolean;
        snapshotHeading: string;
      };
      state.transitionCount++;
      const transition = start(update);
      void transition.ready
        .then(() => {
          state.snapshotHeading = document.querySelector('.song-hero h1')?.textContent || '';
          state.transitionReady = true;
        })
        .catch(() => {});
      return transition;
    }) as typeof document.startViewTransition;
  });
  await page.goto('/songs');
  const marker = page.getByRole('button', { name: '探索来去打工' });
  if (isMobile) {
    await marker.tap();
    await page.locator('.map-preview a').tap();
  } else {
    await marker.hover();
    // Dispatch two activations in the same frame to exercise the navigation guard.
    await marker.evaluate((element) => {
      element.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      element.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
  }
  await expect(page).toHaveURL(songPath);
  await expect
    .poll(() =>
      page.evaluate(() => (window as unknown as { transitionReady: boolean }).transitionReady),
    )
    .toBe(true);
  await expect(page.locator('html')).not.toHaveAttribute('data-navigation', 'atlas');
  expect(
    await page.evaluate(() => (window as unknown as { snapshotHeading: string }).snapshotHeading),
  ).toContain('来去');
  expect(
    await page.evaluate(() => (window as unknown as { transitionCount: number }).transitionCount),
  ).toBe(1);
  await page.goBack();
  await expect(page).toHaveURL('/songs');
  await expect(marker).toBeVisible();
  await expect(page.locator('.map-preview')).toHaveCount(0);
  await page.goForward();
  await expect(page.locator('.song-hero h1')).toBeVisible();
  await expect(page.locator('#main-content')).toBeFocused();
  expect(errors).toEqual([]);
});

test('没有原生视图过渡时仍可正常导航', async ({ page, isMobile }) => {
  await page.addInitScript(() =>
    Object.defineProperty(document, 'startViewTransition', { value: undefined }),
  );
  await page.goto('/songs');
  await page.getByRole('button', { name: '探索来去打工' }).click();
  if (isMobile) await page.locator('.map-preview a').click();
  await expect(page).toHaveURL(songPath);
  await expect(page.locator('.song-hero h1')).toBeVisible();
  await expect(page.locator('html')).not.toHaveAttribute('data-navigation', 'atlas');
});

test('静谧设置刷新后同时禁用 CSS 和入场位移', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: '减少动态效果' }).click();
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'reduced');
  await expect(page.locator('.hero-picture img')).toHaveCSS('animation-name', 'none');
  await expect(page.locator('.hero-content h1')).toHaveCSS('transform', 'none');
  await page.goto('/songs');
  await page.getByRole('button', { name: '探索来去打工' }).focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(songPath);
  await expect(page.locator('html')).not.toHaveAttribute('data-navigation', 'atlas');
  await expect(page.locator('.record-disc')).toHaveCSS('animation-name', 'none');
});

test('系统和站点减少动效均覆盖装饰动画', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'reduced');
  await expect(page.locator('.hero-content h1')).toHaveCSS('transform', 'none');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const data = structuredClone(catalog);
  data.site.theme.motion = 'reduced';
  await page.route('**/content/catalog.json', (route) => route.fulfill({ json: data }));
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'reduced');
  await expect(page.locator('.hero-picture img')).toHaveCSS('animation-name', 'none');
});

test('离屏常驻动画暂停，重新进入视口恢复', async ({ page }) => {
  await page.goto('/');
  const image = page.locator('.home-hero .hero-picture img');
  await expect(image).toHaveCSS('animation-play-state', 'running');
  await page.locator('.closing-note').scrollIntoViewIfNeeded();
  await expect(image).toHaveCSS('animation-play-state', 'paused');
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  await expect(image).toHaveCSS('animation-play-state', 'running');
});

test('音高图离开绘图区和切换坐标轴清除提示', async ({ page, isMobile }) => {
  test.skip(isMobile, '悬停仅用于精细指针');
  const data = structuredClone(catalog);
  data.songs[0].research.tracks = [
    {
      id: 'hover-test',
      label: '测试曲线',
      kind: 'singing',
      duration: 2,
      source: '隔离测试',
      points: [
        { time: 0, hz: 220 },
        { time: 2, hz: 240 },
      ],
    },
  ];
  await page.route('**/content/catalog.json', (route) => route.fulfill({ json: data }));
  await page.goto(songPath + '/research');
  const svg = page.locator('.pitch-svg svg').first();
  const area = svg.locator('rect[fill="transparent"]');
  await area.hover();
  await expect(page.locator('.pitch-tooltip')).toBeVisible();
  const box = await svg.boundingBox();
  await page.mouse.move(box!.x + 10, box!.y + 10);
  await expect(page.locator('.pitch-tooltip')).toHaveCount(0);
  await area.hover();
  await page.getByRole('button', { name: '叠合', exact: true }).first().click();
  await expect(page.locator('.pitch-tooltip')).toHaveCount(0);
});

for (const interruption of ['resize', 'history'] as const) {
  test(`转场期间${interruption === 'resize' ? '调整窗口' : '后退'}会清理画面且不阻塞后续导航`, async ({
    page,
    isMobile,
  }) => {
    const data = structuredClone(catalog);
    data.site.theme.motionScale = 2;
    await page.route('**/content/catalog.json', (route) => route.fulfill({ json: data }));
    await page.goto('/songs');
    await page.getByRole('button', { name: '探索来去打工' }).click();
    if (isMobile) await page.locator('.map-preview a').click();
    await expect(page).toHaveURL(songPath);
    await expect(page.locator('html')).toHaveAttribute('data-navigation', 'atlas');
    if (interruption === 'resize') {
      const viewport = page.viewportSize()!;
      await page.setViewportSize({ width: viewport.width - 10, height: viewport.height });
    } else {
      await page.goBack();
      await expect(page).toHaveURL('/songs');
    }
    await expect(page.locator('html')).not.toHaveAttribute('data-navigation', 'atlas');
    if (interruption === 'history') await page.goForward();
    await expect(page.locator('.song-hero h1')).toBeVisible();
    await page.locator('.chapter-card').first().click();
    await expect(page).toHaveURL(songPath + '/materials');
    await expect(page.locator('.chapter-hero h1')).toBeVisible();
  });
}

test('系统减少动画时开关显示真实状态，明确开启后画面确实移动并可保存', async ({
  page,
  isMobile,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const image = page.locator('.home-hero .hero-picture img');
  await expect(page.getByRole('button', { name: '开启丰富动效' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(image).toHaveCSS('animation-name', 'none');
  await page.getByRole('button', { name: '开启丰富动效' }).click();
  await expect(page.getByRole('button', { name: '减少动态效果' })).toHaveText('动效已开启');
  await expect(image).toHaveCSS('animation-name', 'hero-drift');
  const width = await image.evaluate((element) => element.getBoundingClientRect().width);
  await expect
    .poll(() => image.evaluate((element) => element.getBoundingClientRect().width))
    .toBeGreaterThan(width + 1);
  const ripple = () =>
    page
      .locator('.hero-shade')
      .evaluate((element) => getComputedStyle(element, '::before').transform);
  const initialRipple = await ripple();
  await expect.poll(ripple).not.toBe(initialRipple);
  if (!isMobile) {
    const explore = page.getByRole('link', { name: '启程，寻找一首歌' });
    await explore.hover();
    await expect(explore.locator('.arrow')).not.toHaveCSS('transform', 'none');
  }
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'full');
  await expect(image).toHaveCSS('animation-name', 'hero-drift');
  await page.getByRole('button', { name: '减少动态效果' }).click();
  await expect(image).toHaveCSS('animation-name', 'none');
  await expect
    .poll(() =>
      page
        .locator('.hero-shade')
        .evaluate((element) => getComputedStyle(element, '::before').animationName),
    )
    .toBe('none');
});

test('系统减少动画但手动开启后地图仍实际执行展开动画', async ({ page, isMobile }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/songs');
  await page.getByRole('button', { name: '开启丰富动效' }).click();
  await page.evaluate(() => {
    const start = document.startViewTransition.bind(document);
    Object.assign(window, { renderedTransitionNames: [] });
    document.startViewTransition = ((update: ViewTransitionUpdateCallback) => {
      const transition = start(update);
      void transition.ready
        .then(() => {
          Object.assign(window, {
            renderedTransitionNames: document
              .getAnimations()
              .filter((animation) => animation instanceof CSSAnimation)
              .map((animation) => (animation as CSSAnimation).animationName),
          });
        })
        .catch(() => {});
      return transition;
    }) as typeof document.startViewTransition;
  });
  await page.getByRole('button', { name: '探索来去打工' }).click();
  if (isMobile) await page.locator('.map-preview a').click();
  await expect(page).toHaveURL(songPath);
  await expect
    .poll(() =>
      page.evaluate(
        () => (window as unknown as { renderedTransitionNames: string[] }).renderedTransitionNames,
      ),
    )
    .toEqual(expect.arrayContaining(['atlas-arrive', 'atlas-depart']));
  await expect(page.locator('html')).not.toHaveAttribute('data-navigation', 'atlas');
});

for (const legacy of ['true', 'false']) {
  test(`旧版静谧记录 ${legacy} 可正确迁移且不会阻止主动开启`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.addInitScript((value) => localStorage.setItem('mujica-quiet', value), legacy);
    await page.goto('/');
    await expect(page.getByRole('button', { name: '开启丰富动效' })).toBeVisible();
    await page.getByRole('button', { name: '开启丰富动效' }).click();
    await page.reload();
    await expect(page.getByRole('button', { name: '减少动态效果' })).toBeVisible();
    await expect(page.locator('.hero-picture img')).toHaveCSS('animation-name', 'hero-drift');
  });
}
