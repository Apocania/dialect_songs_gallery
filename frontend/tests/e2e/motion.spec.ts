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

test('系统偏好实时切换，并覆盖旧版动效偏好', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('mujica-motion', 'full'));
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const root = page.locator('html'),
    picture = page.locator('.home-hero .hero-picture img');
  await expect(root).toHaveAttribute('data-motion', 'reduced');
  await expect(picture).toHaveCSS('animation-name', 'none');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await expect(root).toHaveAttribute('data-motion', 'full');
  await expect(picture).toHaveCSS('animation-name', 'hero-drift');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(picture).toHaveCSS('animation-name', 'none');
  await page.goto(songPath);
  await expect(page.locator('.record-disc')).toHaveCSS('animation-name', 'none');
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

test('音高图失焦和切换视图时清除字调提示', async ({ page, isMobile }) => {
  test.skip(isMobile, '悬停仅用于精细指针');
  await page.goto(songPath + '/research');
  await page.locator('[data-column="9"]').hover();
  await expect(page.locator('.pitch-tooltip')).toContainText('11 → 55');
  await page.mouse.move(5, 5);
  await expect(page.locator('.pitch-tooltip')).toHaveCount(0);
  await page.locator('[data-column="0"]').focus();
  await expect(page.locator('.pitch-tooltip')).toBeVisible();
  await page.getByRole('button', { name: '片段时间' }).click();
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

test('导航下滑收起、上滑和返回顶部恢复，焦点与移动菜单可用', async ({ page, isMobile }) => {
  await page.goto('/');
  const header = page.locator('.site-header');
  await page.evaluate(() => window.scrollTo({ top: 520, behavior: 'instant' }));
  await expect(header).toHaveAttribute('data-tucked', 'true');
  await expect
    .poll(() => header.evaluate((h) => h.getBoundingClientRect().bottom))
    .toBeLessThanOrEqual(0);
  await page.evaluate(() => window.scrollBy({ top: -90, behavior: 'instant' }));
  await expect(header).toHaveAttribute('data-tucked', 'false');
  await expect.poll(() => header.evaluate((h) => h.getBoundingClientRect().top)).toBeGreaterThan(0);
  if (isMobile) {
    await page.getByRole('button', { name: '打开菜单' }).click();
    await page.evaluate(() => scrollBy(0, 200));
    await expect(page.getByRole('navigation', { name: '主导航' })).toBeVisible();
  }
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  await expect(header).toHaveAttribute('data-tucked', 'false');
});
