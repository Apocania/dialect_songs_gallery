import { test, expect } from '@playwright/test';
import { readFileSync, existsSync, unlinkSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
test.skip(process.env.E2E_STUDIO !== '1', '开发者服务检查需 E2E_STUDIO=1 及本机 8190 服务');
test('开发者工作室拒绝跨站写入，校验草稿，保存与冲突检测可用', async ({ page, request }) => {
  const base = 'http://127.0.0.1:8190';
  const html = await (await request.get(base)).text();
  const token = html.match(/const token='([^']+)'/)![1];
  const headers = { 'X-Studio-Token': token };
  const original = await (await request.get(base + '/api/content')).json();
  let current = original.revision;
  try {
    expect((await request.post(base + '/api/content', { data: original })).status()).toBe(403);
    expect(
      (
        await request.post(base + '/api/content', {
          headers: { ...headers, Origin: 'https://untrusted.example' },
          data: original,
        })
      ).status(),
    ).toBe(403);
    const draft = structuredClone(original.content);
    draft.site.intro += ' [自动验证临时草稿]';
    const saved = await request.post(base + '/api/content', {
      headers,
      data: { content: draft, revision: current },
    });
    expect(saved.status()).toBe(200);
    current = (await saved.json()).revision;
    expect(
      (
        await request.post(base + '/api/content', {
          headers,
          data: { content: draft, revision: original.revision },
        })
      ).status(),
    ).toBe(409);
    await page.goto('/');
    await expect(page.locator('.hero-bottom')).toContainText('[自动验证临时草稿]');
    draft.songs[0].regionId = 'missing-region';
    expect(
      (await request.post(base + '/api/validate', { headers, data: { content: draft } })).status(),
    ).toBe(422);
    await page.goto(base);
    await expect(page.getByRole('heading', { name: '乡音之间 / 开发者工作室' })).toBeVisible();
    const form = page.locator('#form');
    const fields = form.getByRole('textbox', { name: '潮语注音', includeHidden: true });
    await expect(fields).toHaveCount(18);
    await expect(fields.nth(16)).toHaveValue('kang1');
    await expect(fields.nth(17)).toHaveValue('kang1');
    await expect(
      form.getByRole('textbox', { name: '连读变调值', includeHidden: true }).nth(9),
    ).toHaveValue('55');
    await expect(fields.first()).toHaveValue('bho5');
    await expect(form.locator('summary').filter({ hasText: /^对照图集 · 1 项$/ })).toHaveCount(2);
    await page.getByRole('button', { name: '校验配置' }).click();
    await expect(page.getByRole('status')).toContainText('校验通过');
    await page.getByRole('button', { name: 'JSON 编辑' }).click();
    await expect(page.getByLabel('完整 JSON 配置')).toHaveValue(/lai-qu-da-gong/);
  } finally {
    const restored = await request.post(base + '/api/content', {
      headers,
      data: { content: original.content, revision: current },
    });
    expect(restored.status()).toBe(200);
  }
});
test('媒体上传可回读，主动内容文件被拒绝', async ({ request }) => {
  const base = 'http://127.0.0.1:8190';
  const html = await (await request.get(base)).text();
  const token = html.match(/const token='([^']+)'/)![1];
  const headers = { 'X-Studio-Token': token, 'Content-Type': 'application/octet-stream' };
  const rejected = await request.post(base + '/api/upload', {
    headers,
    data: Buffer.from('<svg onload="alert(1)"></svg>'),
  });
  expect(rejected.status()).toBe(422);
  const media = readFileSync(new URL('../fixtures/voice.wav', import.meta.url));
  const response = await request.post(base + '/api/upload', { headers, data: media });
  expect(response.status()).toBe(200);
  const { url } = await response.json();
  try {
    const file = await request.get(url);
    expect(file.status()).toBe(200);
    expect(file.headers()['content-type']).toContain('audio/wav');
    expect((await file.body()).equals(media)).toBe(true);
    const range = await request.get(url, { headers: { Range: 'bytes=0-127' } });
    expect(range.status()).toBe(206);
    expect((await range.body()).equals(media.subarray(0, 128))).toBe(true);
    const invalid = await request.get(url, { headers: { Range: 'bytes=999999999-' } });
    expect(invalid.status()).toBe(416);
  } finally {
    const path = resolve('public', url.slice(1));
    if (dirname(path) === resolve('public/assets/uploads') && existsSync(path)) unlinkSync(path);
  }
});
