import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
test.use({ reducedMotion: 'reduce' });
const song = '/songs/lai-qu-da-gong';
const tone = readFileSync(new URL('../fixtures/voice.wav', import.meta.url));
test('首页、地图筛选与歌曲章节构成完整浏览路径', async ({ page, isMobile }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('循着乡音');
  await page.getByRole('link', { name: '启程，寻找一首歌' }).click();
  await expect(page.locator('.province')).toHaveCount(5);
  await page.getByRole('button', { name: '客家话', exact: true }).click();
  await expect(page.locator('.map-song-list')).toContainText('等待更多歌曲');
  await page.getByRole('button', { name: '潮语', exact: true }).click();
  const marker = page.getByRole('button', { name: '探索来去打工' });
  await marker.click();
  if (isMobile) await page.locator('.map-preview a').click();
  await expect(page).toHaveURL(song);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('来去');
  await page.locator('.chapter-card').filter({ hasText: '音乐研究' }).click();
  await expect(page).toHaveURL(song + '/research');
  await expect(page.getByRole('heading', { name: '音乐研究', exact: true })).toBeVisible();
  await page
    .getByRole('navigation', { name: '面包屑' })
    .getByRole('link', { name: '来去打工' })
    .click();
  await expect(page).toHaveURL(song);
  await page.goBack();
  await expect(page).toHaveURL(song + '/research');
});
test('每个页面可直接刷新，图片可用，无脚本异常或窄屏溢出', async ({ page }, info) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  for (const route of [
    '/',
    song,
    song + '/materials',
    song + '/background',
    song + '/research',
    '/about',
    '/songs',
  ]) {
    await page.goto(route);
    await page.locator('h1,h2').first().waitFor();
    await page.evaluate(() => document.fonts.ready);
    for (const image of await page.locator('img').all()) {
      await image.evaluate((node) => node.scrollIntoView({ behavior: 'instant', block: 'center' }));
      await expect(image).toHaveJSProperty('complete', true);
      await expect
        .poll(() => image.evaluate((e: HTMLImageElement) => e.naturalWidth))
        .toBeGreaterThan(0);
    }
    await expect
      .poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))
      .toBe(true);
    if (route === song + '/research')
      await page.screenshot({
        path: `../.runtime/research-${info.project.name}.png`,
        fullPage: true,
      });
  }
  expect(errors).toEqual([]);
});
test('原始视频按点击加载，来源可访问，切换视频卸载旧播放器', async ({ page }) => {
  await page.goto(song + '/materials');
  await expect(page.locator('iframe')).toHaveCount(0);
  await expect(page.locator('video')).toHaveCount(0);
  await page
    .getByRole('button', { name: '加载视频：王以诺《来去打工》潮语原创吉他弹唱版' })
    .click();
  await expect(page.locator('video')).toHaveAttribute('src', /wang-yinuo-original\.mp4/);
  await page.locator('.video-choice').nth(3).click();
  await expect(page.locator('video')).toHaveCount(0);
  await page.getByRole('button', { name: '加载视频：潮语原创《来去打工》' }).click();
  await expect(page.locator('iframe')).toHaveAttribute('src', /player.bilibili.com.*BV1VfWBenEyT/);
  await expect(page.getByRole('link', { name: '打开原始资料' })).toHaveAttribute(
    'href',
    'https://www.bilibili.com/video/BV1VfWBenEyT/',
  );
  await page.locator('.video-choice').nth(4).click();
  await expect(page.locator('iframe')).toHaveCount(0);
  await expect(page.getByRole('button', { name: '加载视频：《来去打工》发行音源' })).toBeVisible();
});
test('研究空态不画假曲线，本地双录音导入可分析与比较', async ({ page }) => {
  await page.goto(song + '/research');
  await expect(page.locator('.chart-empty')).toContainText('等待真实声音');
  await expect(page.locator('.pitch-svg path')).toHaveCount(0);
  await page
    .getByLabel('导入参考片段', { exact: true })
    .setInputFiles({ name: 'reference.wav', mimeType: 'audio/wav', buffer: tone });
  await expect(page.getByRole('button', { name: '播放 · A / 参考声音' })).toBeEnabled({
    timeout: 20000,
  });
  await page
    .getByLabel('导入我的录音', { exact: true })
    .setInputFiles({ name: 'mine.wav', mimeType: 'audio/wav', buffer: tone });
  await expect(page.getByRole('button', { name: '播放 · B / 我的录音' })).toBeEnabled({
    timeout: 20000,
  });
  await expect(page.locator('.recording-workbench .pitch-svg path')).toHaveCount(2);
  await page.getByRole('button', { name: '播放 · A / 参考声音' }).click();
  await expect(page.getByRole('button', { name: '暂停 · A / 参考声音' })).toBeVisible();
  await page.getByRole('button', { name: '播放 · B / 我的录音' }).click();
  await expect(page.getByRole('button', { name: '播放 · A / 参考声音' })).toBeVisible();
  await page.getByLabel('录音对齐偏移').fill('1.5');
  await expect(page.locator('.offset-control')).toContainText('1.50');
  await page.getByRole('button', { name: '清除录音' }).click();
  await expect(page.getByRole('link', { name: '下载我的录音' })).toHaveCount(0);
});
test('麦克风拒绝有恢复路径', async ({ page }) => {
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = async () => {
      throw new DOMException('denied', 'NotAllowedError');
    };
  });
  await page.goto(song + '/research');
  await page.getByRole('button', { name: '开始录音' }).click();
  await expect(page.getByRole('alert')).toContainText('麦克风未获授权');
  await expect(page.getByLabel('导入我的录音', { exact: true })).toBeEnabled();
});
test('无设备限制的录音链路和离页释放麦克风', async ({ page }) => {
  await page.addInitScript(() => {
    Object.assign(window, { __stopped: false });
    navigator.mediaDevices.getUserMedia = async () => {
      const audio = new AudioContext();
      const osc = audio.createOscillator();
      osc.frequency.value = 220;
      const target = audio.createMediaStreamDestination();
      osc.connect(target);
      osc.start();
      const track = target.stream.getAudioTracks()[0];
      const stop = track.stop.bind(track);
      track.stop = () => {
        Object.assign(window, { __stopped: true });
        stop();
        osc.stop();
        void audio.close();
      };
      return target.stream;
    };
  });
  await page.goto(song + '/research');
  await page.getByRole('button', { name: '开始录音' }).click();
  await expect(page.getByRole('button', { name: '停止录音' })).toBeVisible();
  await page.waitForTimeout(1200);
  await page.getByRole('button', { name: '停止录音' }).click();
  await expect(page.getByRole('link', { name: '下载我的录音' })).toBeVisible({ timeout: 20000 });
  expect(await page.evaluate(() => (window as unknown as { __stopped: boolean }).__stopped)).toBe(
    true,
  );
  await page.getByRole('button', { name: '开始录音' }).click();
  await page
    .getByRole('navigation', { name: '面包屑' })
    .getByRole('link', { name: '来去打工' })
    .click();
  await expect(page).toHaveURL(song);
  expect(await page.evaluate(() => (window as unknown as { __stopped: boolean }).__stopped)).toBe(
    true,
  );
});
test('本地音高分析识别测试音且保持静音缺失', async ({ page }) => {
  await page.goto(song + '/research');
  await page.route('**/test-analysis.wav', (r) =>
    r.fulfill({ body: tone, contentType: 'audio/wav' }),
  );
  const result = await page.evaluate(async () => {
    const path = '/src/research/audio.ts';
    const { analyze } = await import(/* @vite-ignore */ path);
    const blob = await (await fetch('/test-analysis.wav')).blob();
    return analyze(blob);
  });
  const voiced = result.points.filter((p: { hz: number | null }) => p.hz !== null);
  expect(voiced.length).toBeGreaterThan(10);
  expect(voiced.every((p: { hz: number }) => Math.abs(p.hz - 220) < 3)).toBe(true);
  expect(result.points.some((p: { hz: number | null }) => p.hz === null)).toBe(true);
});
test('动效设置保持，键盘导航与 320px 布局正常', async ({ page, isMobile }) => {
  await page.goto('/');
  await expect(page.getByRole('button', { name: '开启丰富动效' })).toBeVisible();
  await page.getByRole('button', { name: '开启丰富动效' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'full');
  await page.getByRole('button', { name: '减少动态效果' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'reduced');
  await page.reload();
  await expect(page.getByRole('button', { name: '开启丰富动效' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  if (isMobile) {
    await page.getByRole('button', { name: '打开菜单' }).click();
    await expect(page.getByRole('navigation', { name: '主导航' })).toBeVisible();
    await page
      .getByRole('navigation', { name: '主导航' })
      .getByRole('link', { name: '声音地图' })
      .focus();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('button', { name: '打开菜单' })).toBeFocused();
  }
  await page.setViewportSize({ width: 320, height: 740 });
  for (const route of ['/', song, song + '/research']) {
    await page.goto(route);
    await page.locator('h1').waitFor();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  }
});
test('配置缺失可重试，未知页面提供返回入口', async ({ page }) => {
  let fail = true;
  await page.route('**/content/catalog.json', (r) =>
    fail ? r.fulfill({ status: 503, body: 'unavailable' }) : r.continue(),
  );
  await page.goto('/');
  await expect(page.getByText('暂时无法打开声音档案。')).toBeVisible();
  fail = false;
  await page.getByRole('button', { name: '重新加载' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('循着乡音');
  await page.goto('/songs/unknown/research');
  await expect(page.getByText('声音还未抵达这里。')).toBeVisible();
  await page.getByRole('link', { name: '回到首页' }).click();
  await expect(page).toHaveURL('/');
});

test('双轨真实数据接口支持音节对齐、点字定位与播放游标', async ({ page }) => {
  const data = JSON.parse(
    readFileSync(new URL('../../public/content/catalog.json', import.meta.url), 'utf8'),
  );
  const words = data.songs[0].lyric.replace(/，/g, '').split('');
  data.songs[0].research = {
    status: 'ready',
    note: '隔离的测试数据，不发布',
    tracks: ['speech', 'singing'].map((kind) => ({
      id: kind,
      label: kind === 'speech' ? '测试朗读' : '测试演唱',
      kind,
      url: '/test-track.wav',
      duration: 3,
      source: '隔离合成测试',
      points: Array.from({ length: 20 }, (_, i) => ({
        time: 0.2 + i * 0.12,
        hz: kind === 'speech' ? 220 : 246.94,
      })),
    })),
    syllables: words.map((text: string, i: number) => ({
      text,
      start: i * 0.12,
      end: (i + 1) * 0.12,
      speechStart: i * 0.1,
      speechEnd: (i + 1) * 0.1,
    })),
  };
  await page.route('**/content/catalog.json', (r) => r.fulfill({ json: data }));
  await page.route('**/test-track.wav', (r) => r.fulfill({ body: tone, contentType: 'audio/wav' }));
  await page.goto(song + '/research');
  const first = page.locator('.research-body > div').first();
  await expect(first.locator('.pitch-svg path')).toHaveCount(2);
  await first.getByRole('button', { name: '叠合', exact: true }).click();
  await first.getByLabel('横轴', { exact: true }).selectOption('syllable');
  await expect(first.locator('.pitch-panel')).toContainText('音节视图');
  await page.locator('.research-lyric button').nth(3).click();
  await expect(page.locator('.research-lyric button').nth(3)).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(first.getByRole('button', { name: '播放 · 测试朗读' })).toBeEnabled();
  await first.getByRole('button', { name: '播放 · 测试朗读' }).click();
  await expect(first.getByRole('button', { name: '暂停 · 测试朗读' })).toBeVisible();
  await first.getByLabel('横轴', { exact: true }).selectOption('time');
  await first.getByLabel('曲线缩放').fill('2');
  await expect(first.getByLabel('移动曲线视窗')).toBeVisible();
  await first.getByRole('button', { name: '重置片段' }).click();
});
