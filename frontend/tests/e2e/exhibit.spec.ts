import { expect, test } from '@playwright/test';
test.use({ reducedMotion: 'reduce' });
const song = '/songs/lai-qu-da-gong';

test('同字在不同字位显示本调和变调，支持点按与 Escape', async ({ page }) => {
  await page.goto(song);
  const words = page.getByRole('button', { name: '无 · bho5', exact: true });
  await expect(words).toHaveCount(2);
  await words.last().click();
  await expect(page.locator('.lyric-gloss')).toContainText('11 → 55');
  await words.first().click();
  await expect(page.locator('.lyric-gloss')).toContainText('阳去 · 11');
  await expect(page.locator('.lyric-gloss')).not.toContainText('55');
  const syllables = page.locator('.lyric-desk blockquote button');
  await expect(syllables).toHaveCount(18);
  for (const syllable of (await syllables.all()).slice(-2)) {
    await expect(syllable.locator('strong')).toHaveText('空');
    await expect(syllable.locator('small')).toHaveText('kang1');
    await syllable.click();
    await expect(syllable).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('.lyric-gloss')).toContainText('阴平 · 33');
  }
  await page.keyboard.press('Escape');
  await expect(page.locator('.lyric-gloss')).not.toHaveClass(/open/);
});
test('两组侨批均可对读、放大并返回原件', async ({ page }) => {
  await page.goto(song + '/background');
  await expect(page.locator('.story-section')).toHaveCount(8);
  await expect(page.locator('.story-gallery img')).toHaveCount(10);
  await expect(page.locator('.story-gallery.paired')).toHaveCount(2);
  const trigger = page.locator('.story-gallery.paired button').nth(1);
  await trigger.click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.locator('img')).toHaveAttribute('src', /zhangyimei-letter\.webp$/);
  await dialog.getByRole('button', { name: '放大细节' }).click();
  await expect(dialog.locator('.lightbox-viewport')).toHaveClass(/zoomed/);
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(trigger).toBeFocused();
});
test('地图原声试听在五秒处暂停，全曲可重新开始并拖动', async ({ page, isMobile }) => {
  await page.goto('/songs');
  const marker = page.getByRole('button', { name: '探索来去打工' });
  if (isMobile) await marker.tap();
  else {
    await page.keyboard.press('Tab');
    await marker.focus();
    await page.keyboard.press('ArrowDown');
    await expect(page.locator('.map-preview a')).toBeFocused();
  }
  await page.getByRole('button', { name: '试听 5 秒' }).click();
  const audio = page.locator('audio').first();
  await expect
    .poll(() => audio.evaluate((el: HTMLAudioElement) => el.currentTime))
    .toBeGreaterThan(0.15);
  await expect(audio).toHaveJSProperty('paused', true, { timeout: 10000 });
  const time = await audio.evaluate((el: HTMLAudioElement) => el.currentTime);
  expect(time).toBeGreaterThan(4.8);
  expect(time).toBeLessThan(5.5);
  await page.locator('.player-title a').click();
  const full = page.getByRole('button', { name: '播放这首歌' });
  await full.click();
  await expect(audio).toHaveJSProperty('paused', false);
  expect(await audio.evaluate((el: HTMLAudioElement) => el.currentTime)).toBeLessThan(2);
  await page.getByRole('slider', { name: '播放进度' }).fill('18');
  await expect
    .poll(() => audio.evaluate((el: HTMLAudioElement) => el.currentTime))
    .toBeGreaterThanOrEqual(18);
  await page.getByRole('button', { name: '暂停', exact: true }).click();
  await expect(audio).toHaveJSProperty('paused', true);
});
test('三段本地影像能实际解码播放', async ({ page }) => {
  await page.goto(song + '/materials');
  for (let i = 0; i < 3; i++) {
    await page.locator('.video-choice').nth(i).click();
    await page.locator('.video-poster').click();
    const video = page.locator('video');
    await expect
      .poll(() => video.evaluate((el: HTMLVideoElement) => el.currentTime))
      .toBeGreaterThan(0.1);
    expect(await video.evaluate((el: HTMLVideoElement) => el.videoWidth)).toBeGreaterThan(0);
  }
});

test('播放器收起后可暂停、继续、跨页与键盘展开', async ({ page }) => {
  await page.goto(song);
  await page.getByRole('button', { name: '播放这首歌' }).click();
  const audio = page.locator('audio').first();
  await expect(audio).toHaveJSProperty('paused', false);
  await page.getByRole('slider', { name: '播放进度' }).fill('12');
  await page.getByRole('button', { name: '收起播放器' }).click();
  const mini = page.locator('.player-mini');
  await expect(mini).toBeVisible();
  await expect(page.locator('.player-bar')).toHaveCount(0);
  await mini.getByRole('button', { name: '暂停' }).click();
  await expect(audio).toHaveJSProperty('paused', true);
  expect(await audio.evaluate((el: HTMLAudioElement) => el.currentTime)).toBeGreaterThanOrEqual(12);
  await page.locator('.chapter-card').first().click();
  await expect(mini).toBeVisible();
  await mini.getByRole('button', { name: '播放', exact: true }).click();
  await expect(audio).toHaveJSProperty('paused', false);
  await mini.getByRole('button', { name: '展开播放器' }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: '收起播放器' })).toBeFocused();
  await expect(audio).toHaveJSProperty('paused', false);
});
