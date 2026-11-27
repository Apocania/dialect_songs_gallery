import { expect, test } from '@playwright/test';
test.use({ reducedMotion: 'reduce' });
const song = '/songs/lai-qu-da-gong';

test('逐词释义包含重复歌词，支持点按与 Escape', async ({ page }) => {
  await page.goto(song);
  await expect(page.locator('.lyric-desk button').filter({ hasText: '无钱' })).toHaveCount(2);
  const word = page.getByRole('button', { name: '得撒风 · tit-sat-hong' });
  await word.click();
  await expect(page.locator('.lyric-gloss')).toContainText('空腹挨饿');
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
