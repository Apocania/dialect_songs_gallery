import type { FullConfig } from '@playwright/test';
export default async function setup(config: FullConfig) {
  const base = config.projects[0].use.baseURL!;
  const response = await fetch(new URL('/content/catalog.json', base));
  const data = await response.json();
  if (!response.ok || data.schemaVersion !== 1 || data.songs?.[0]?.id !== 'lai-qu-da-gong')
    throw new Error('请先启动新版 Mujica 网站，确保内容配置可读。');
}
