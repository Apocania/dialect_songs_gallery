# 乡音之间（Mujica）潮语资料接入与全站 UI 重构详细执行方案（定稿 v3.0）

> **最终决策锁定（已确认执行策略）**：
> 1. **视觉对比度**：确定采用 **「深海玄夜 × 岭南霓虹」高对比双极视觉系统**（主舞台、声音星图、歌曲主展页、视频剧场、DAW 声学工作台与悬浮播放器统一采用深邃高对比暗底配高饱和岭南文化霓虹光影；长文阅读区保留温润宣纸白高可读底色）。
> 2. **数据结构**：确定同步拓展后端与前端内容契约（[content.py](file:///E:/mujica/mujica/backend/app/content.py)、[types.ts](file:///E:/mujica/mujica/frontend/src/content/types.ts)、[schema.json](file:///E:/mujica/mujica/frontend/public/content/schema.json)、[studio/index.html](file:///E:/mujica/mujica/scripts/studio/index.html) 与 [catalog.json](file:///E:/mujica/mujica/frontend/public/content/catalog.json)），原生支持**歌词逐字注音（`lyricNotes`带声调轮廓）**、**文物对开双图画廊（`gallery`）** 与 **双色光晕配置（`secondaryAccent`）**。
> 3. **实施范围**：按 **Phase 1 → Phase 4 完整流程** 对全站实施端到端改造与全套自动化回归验证。
> 4. **新增四项交互重构**（v3.0 新增）：① 移除动效开关按钮、② 播放条可折叠、③ 导航栏下滑自动隐藏、④ 依字行腔双轨图全面重设计（详见第六部分）。

---

## 第一部分：已完成的《潮语资料》接入明细（Phase 0 · 已落地）

`E:\mujica\潮语资料` 素材围绕潮语歌曲**《来去打工》（王以诺）**、银幕联动电影**《给阿嬷的情书》**及**百年侨批文化**展开，已全部处理并落位至 [frontend/public/assets/teochew/](file:///E:/mujica/mujica/frontend/public/assets/teochew) 与 [catalog.json](file:///E:/mujica/mujica/frontend/public/content/catalog.json)：

- **3 段视频 + 1 条全曲音频**：王以诺吉他弹唱（HEVC 已转码 H.264/AAC，另提取 51.7s MP3 绑定至 `songs[0].audio`）、广东卫视 4K 现场合唱（已优化 `+faststart`）、徐培涌大喇叭翻唱（HEVC 已转码 H.264/AAC），并保留原有 B 站/YouTube 链接与抽帧 `.webp` 封面。
- **5 幅电影海报 + 5 张馆藏侨批实物**：《给阿嬷的情书》五款海报与从 `侨批.docx` 提取的张翼美侨批、泉州正大信局封套、林史臣抗战侨批正反页全部转为双规格 `.webp`。
- **3 份文字材料结构化与初版适配**：已合并拆分至 `background` 10 节并完成 [Background.tsx](file:///E:/mujica/mujica/frontend/src/exhibit/Background.tsx)、[global.css](file:///E:/mujica/mujica/frontend/src/styles/global.css) 与 [site.spec.ts](file:///E:/mujica/mujica/frontend/tests/e2e/site.spec.ts) 适配，通过 `load_content()` 与 Prettier 校验。

---

## 第二部分：锁定「高对比双极视觉系统」Token 规范

彻底移除现有 [global.css](file:///E:/mujica/mujica/frontend/src/styles/global.css) 中的 `sepia(0.55)` 脏滤镜、`-0.3em` 句号重叠 Bug 与发灰米绿调，在新建 `src/styles/tokens.css` 中锁定以下高对比色彩 Token（并通过 Tailwind v4 `@theme` 映射）：

| 区域 / 方言主题 | 底色 Token | 主高光色 (`--accent`) | 辅助光晕 (`--accent-secondary`) |
| :--- | :--- | :--- | :--- |
| **首页 / 星图 / 暗色主舞台** | `#070B12`（深海玄夜） / `#0E1522` | `#00F0B5`（珠江电青） | `#FF8A3D`（骑楼暖灯） |
| **潮语《来去打工》** | `#120B0D`（炭木深褐） | `#FF4D3D`（木棉朱砂） | `#FFB020`（工夫茶琥珀） |
| **粤语 / 客家 / 琼雷闽 / 壮语** | `#0A1124` / `#0B1714` / `#081624` | `#00E5A3` / `#F06A3E` / `#FF785A` / `#38BDF8` | `#8B5CF6` / `#34D399` / `#FACC15` |
| **长文阅读白昼展区** | `#FAF5EB`（暖宣纸白） / `#F2EADC` | `#C83E2B`（批局印泥红） | `#16201C`（高对比墨正文） |

---

## 第三部分：数据结构正式拓展规范（Schema + Studio 全同步）

1. **[backend/app/content.py](file:///E:/mujica/mujica/backend/app/content.py)**（严格模式 `extra="forbid"` 下新增）：

   ```python
   # 新增字段（在 LyricNote 模型中）
   class LyricNote(BaseModel):
       id: str                              # 字词唯一标识，如 "wu-5"
       phrase: str                          # 汉字原词，如 "无"
       pronunciation: str                  # 潮拼，如 "bho5"
       tone_class: str                      # 声调类别名，如 "阳去"
       tone_value: str                      # 调值，如 "11"（低平）
       sandhi_tone_value: str = ""          # 连读变调值，如 "55"（若有）
       tonal_contour_points: list[float]    # 归一化[0,1]声调走向，如 [0.4,0.2]（降调）
       meaning: str = ""                    # 字词释义
       note: str = ""                       # 文化注释

   # 在 SongContent 中新增
   secondaryAccent: Color = "#ffb020"
   lyricNotes: list[LyricNote] = Field(default_factory=list)

   # 在 Section 中新增
   gallery: list[Artwork] = Field(default_factory=list)
   ```

   同时在 `references()` 校验中添加 `LyricNote.id` 唯一性检查。

2. **[frontend/src/content/types.ts](file:///E:/mujica/mujica/frontend/src/content/types.ts)** & **[schema.json](file:///E:/mujica/mujica/frontend/public/content/schema.json)**：同步补充 `LyricNote`（含 `tone_class`、`tone_value`、`sandhi_tone_value`、`tonal_contour_points`）、`gallery` 与 `secondaryAccent`，并重新导出 `schema.json`。

3. **[scripts/studio/index.html](file:///E:/mujica/mujica/scripts/studio/index.html)**：在 `labels`（L4）和 `templates`（L23）中补全 `secondaryAccent`、`lyricNotes`、`phrase`、`pronunciation`、`tone_class`、`tone_value`、`sandhi_tone_value`、`tonal_contour_points`、`meaning`、`gallery` 的中文标签与表单新增模板。

4. **[catalog.json](file:///E:/mujica/mujica/frontend/public/content/catalog.json) 升级**：为《来去打工》写入 `accent: "#ff4d3d"`、`secondaryAccent: "#ffb020"` 与完整 `lyricNotes`（见下方第六部分详细数据）；并将张翼美封套+内信、林史臣抗战侨批第1页+续页合并为 `gallery` 双页对开展示。

---

## 第四部分：Phase 1 → Phase 4 完整施工蓝图

```mermaid
flowchart TD
    P1["Phase 1: 依赖、Tailwind v4 与 Schema 拓展<br/>npm ci + 安装组件库 + 扩content.py/types/Studio<br/>移除动效开关 + 导航栏下滑隐藏"] --> P2["Phase 2: 首页与声音星图重构<br/>R3F流体Shader + SplitText/TiltedCard Hero + 方言Marquee + 发光地图与试听声卡"]
    P2 --> P3["Phase 3: 歌曲舞台与三章节重塑<br/>3D环形声谱黑胶 + lyricNotes交互歌词 + Bento章节卡 + 剧场视频 + Timeline侨批画廊"]
    P3 --> P4["Phase 4: 依字行腔双轨图 + 可折叠播放器 + 全量回归<br/>逐字归一化三轨图 + 播放器折叠胶囊 + 全量Playwright验证"]
```

---

## 第五部分：各 Phase 详细施工说明

### Phase 1：工程地基、组件库与底层修复

**A. 依赖与构建基础**
- `frontend` 执行 `npm ci` 重建 Windows 原生包；安装 `tailwindcss @tailwindcss/vite clsx tailwind-merge lucide-react lenis three @types/three @react-three/fiber @react-three/drei`。
- 修改 [vite.config.ts](file:///E:/mujica/mujica/frontend/vite.config.ts)（添加 `@tailwindcss/vite` 插件）、[index.html](file:///E:/mujica/mujica/frontend/index.html)（Noto Serif SC / Noto Sans SC 字体、`theme-color`）。
- 新建 `src/styles/tokens.css`（全套色彩与间距 Token）；修复 [global.css](file:///E:/mujica/mujica/frontend/src/styles/global.css) 的 `-0.3em` 句号重叠（L463, L1077, L1367）与 `sepia()` 滤镜（L890, L1054）。
- 在 `src/components/fx/` 拷贝并适配 **React Bits**（`SplitText`、`TiltedCard`、`Magnet`）、**Magic UI**（`AnimatedBeam`、`BorderBeam`、`Marquee`）、**Aceternity UI**（`Card3D`、`Spotlight`、`Timeline`）与 **Motion Primitives**（`MorphingDialog`、`AnimatedTabs`），全部通过 `useSiteMotion().reduced` 自动降级。
- 新建 `src/components/SmoothScroll.tsx`（Lenis 平滑滚动，`reduced` 时 `lerp=1` 禁用动效）。

**B. 🆕 移除动效开关按钮（原 UI 保留 `prefers-reduced-motion` 自动响应）**

> [!IMPORTANT]
> 移除 UI 中的「开启丰富动效 / 减少动态效果」切换按钮；保留 CSS `@media (prefers-reduced-motion)` 与 `data-motion` 属性，改为纯粹跟随系统偏好自动切换，不再由用户手动触发。

修改位置：
- **[App.tsx](file:///E:/mujica/mujica/frontend/src/app/App.tsx)**（动效开关按钮所在，约 L106–L116 区域）：
  - 删除渲染动效切换按钮的 JSX（`<button onClick={toggleMotion}>` 一整段）。
  - 保留 `useSiteMotion()` Hook 与 `useEffect` 中读取 `prefers-reduced-motion` 并写入 `document.documentElement.dataset.motion` 的逻辑（改为监听 `matchMedia` 变化，自动同步，无需按钮触发）。
- **[motion.tsx](file:///E:/mujica/mujica/frontend/src/app/motion.tsx)**：去掉 `toggleMotion` 导出，只保留 `useSiteMotion`（只读 `reduced` 状态）。
- **[motion.spec.ts](file:///E:/mujica/mujica/frontend/tests/e2e/motion.spec.ts)**（⚠️ 必须同步更新，否则 CI 失败）：
  - 删除所有通过按钮点击切换动效的断言（`getByRole('button', { name: '开启丰富动效' })` / `'减少动态效果'` 等）。
  - 改为测试：强制 `page.emulateMedia({ reducedMotion: 'reduce' })` 时 `html[data-motion="reduced"]`，以及 `'no-preference'` 时 `html[data-motion="full"]`。
- **[site.spec.ts](file:///E:/mujica/mujica/frontend/tests/e2e/site.spec.ts)**：同步移除所有引用 `'开启丰富动效'` / `'减少动态效果'` 的测试行。

**C. 🆕 导航栏下滑自动隐藏 / 上滑复现**

修改位置：
- **新建 `src/hooks/useScrollDirection.ts`**：
  ```typescript
  import { useEffect, useRef, useState } from "react";
  export type Direction = "up" | "down" | "idle";
  export function useScrollDirection(threshold = 8): Direction {
    const [dir, setDir] = useState<Direction>("idle");
    const lastY = useRef(0);
    useEffect(() => {
      const onScroll = () => {
        const y = window.scrollY;
        const delta = y - lastY.current;
        if (Math.abs(delta) < threshold) return;
        setDir(delta > 0 ? "down" : "up");
        lastY.current = y;
      };
      window.addEventListener("scroll", onScroll, { passive: true });
      return () => window.removeEventListener("scroll", onScroll);
    }, [threshold]);
    return dir;
  }
  ```
- **[App.tsx](file:///E:/mujica/mujica/frontend/src/app/App.tsx)** 导航栏容器：
  ```tsx
  const scrollDir = useScrollDirection();
  // 在 nav 外层 wrapper 上：
  <nav
    style={{
      transform: scrollDir === "down" ? "translateY(-100%)" : "translateY(0)",
      transition: "transform 0.35s cubic-bezier(0.4,0,0.2,1)",
    }}
    ...
  >
  ```
  滚动方向为 `down` 时导航栏上移完全隐藏，`up` / `idle` 时平滑下移复现；不影响任何现有 `aria-label`。
- **全站 CSS**：确保 `nav` 有 `position: sticky; top: 0; z-index: 100` 并保留 `backdrop-filter` 毛玻璃效果；不新增任何 Playwright 选择器依赖。

**D. Schema 拓展**（见第三部分详细规范，Phase 1 中实施）

---

### Phase 2：首页与声音星图

- **[Home.tsx](file:///E:/mujica/mujica/frontend/src/exhibit/Home.tsx)**：R3F `SonicShaderBg` 流体背景 + `SplitText` 标题 + 内置王以诺音频试听胶囊 + `Magnet/BorderBeam` 主按钮 + 右侧 `TiltedCard` 3D 海报拼贴；Hero 下方加双层反向方言词条 `Marquee`；歌曲档案改用 `Card3D` 宽画幅海报视窗与实时试听按钮。
- **[Atlas.tsx](file:///E:/mujica/mujica/frontend/src/exhibit/Atlas.tsx)**：深海图网格 + SVG 发光海岸线 + 多层方言脉冲光环与 `AnimatedBeam` 连线；Motion `layoutId` 筛选滑块；`.map-preview` 升级为带海报微缩图与 5 秒试听条的深色玻璃声卡。

---

### Phase 3：歌曲主展页与三章节

- **[Song.tsx](file:///E:/mujica/mujica/frontend/src/exhibit/Song.tsx)**：Aceternity `Spotlight` 舞台 + `VinylTurntable` 3D 黑胶唱片（接入 Web Audio 64 柱环形声谱）；基于 `lyricNotes` 渲染带潮语注音下标与悬浮释义气泡的交互歌词台；`1 大 + 2 小` 非对称 Bento 章节入口。
- **[Materials.tsx](file:///E:/mujica/mujica/frontend/src/exhibit/Materials.tsx)**：`.video-frame` 底层加高模糊封面环境背光 + 视频来源彩色分类胶囊。
- **[Background.tsx](file:///E:/mujica/mujica/frontend/src/exhibit/Background.tsx)**：暗色页头衔接 `#FAF5EB` 宣纸白阅读区，使用 Aceternity `Timeline` 滚动发光进度轴 + `gallery` 双页文物展柜 + Motion Primitives `MorphingDialog` 全屏灯箱。

---

### Phase 4：依字行腔双轨图 + 可折叠播放器 + 全量回归

#### 4-A. 🆕 依字行腔「三轨归一化」音高图全面重构

> [!NOTE]
> 这是 v3.0 最核心的技术改造。现有 `PitchChart + Recorder` 拆分架构将被整合为单一「依字行腔可视化工作台」。

**设计概念**：用一张图同时展示「字的声调方向」与「旋律走向」是否一致（依字行腔），用户的录音作为第三条可选线叠合对照，三条线共享同一坐标系。

**坐标系设计**：
- **X 轴**：以每个汉字为一格（逐字分栏），每格等宽，底部标注：
  - 第一行：汉字（如 `无`）
  - 第二行：潮拼（如 `bho5`，来自 `lyricNotes.pronunciation`）
  - 第三行：调值（如 `11`，来自 `lyricNotes.tone_value`）
- **Y 轴（归一化[0,1]）**：
  - 声调线（Track 1）：将潮州八音调值度（1=最低，5=最高）归一化至 [0,1]，如调值 `11`（低平）→ `[0.1, 0.1]`，`55`（高平）→ `[0.9, 0.9]`，`213`（低降再升）→ `[0.2, 0.05, 0.25]`。
  - 旋律线（Track 2）：将 `research.tracks[singing]` 的 Hz 音高数据以 MIDI 音阶归一化：`normPitch = (midi - minMidi) / (maxMidi - minMidi)`，然后按字的时间段取中位数，映射到该字所在列中心点。
  - 录音线（Track 3）：与 Track 2 同一归一化方法，实时来自 YIN 算法输出。

**三条线视觉设计**：
| 轨道 | 含义 | 颜色 | 线型 |
|:--|:--|:--|:--|
| Track 1 · 声调走向 | 该字的声调升降方向（来自潮拼音调） | `#FFB020`（工夫茶琥珀） | 粗虚线 `stroke-dasharray="6 3"` + 箭头符号 |
| Track 2 · 旋律线 | 歌手实际演唱的旋律高低 | `#FF4D3D`（木棉朱砂） | 实线 + 发光描边 `filter: drop-shadow` |
| Track 3 · 我的录音 | 用户实时录音的音高曲线 | `#00F0B5`（珠江电青） | 点划线 + 实时绘制 |

在每个字列内，若 Track 1 与 Track 2 趋势一致（同升/同降），以淡绿色 `#00F0B510` 填充背景（高亮依字行腔一致区）；若相反则以淡红 `#FF4D3D10` 标注。

**文件修改清单**：
- **[PitchChart.tsx](file:///E:/mujica/mujica/frontend/src/research/PitchChart.tsx)**：完全重写。移除旧的双比较图，改为逐字 SVG 网格图，使用 `D3-scale` 管理归一化映射，`D3-shape` 的 `line()` 绘制三条曲线，`D3-axis` 生成底部汉字/潮拼/调值标签。保留 `.pitch-svg svg`、`.chart-empty`、`.pitch-tooltip` 选择器契约。
- **[audio.ts](file:///E:/mujica/mujica/frontend/src/research/audio.ts)** / **`pitch.worker.ts`**：无需改动，YIN 音高输出格式不变；新增导出函数 `normalizePitchToMidi(hz: number, minHz: number, maxHz: number): number` 给 PitchChart 调用。
- **[Recorder.tsx](file:///E:/mujica/mujica/frontend/src/research/Recorder.tsx)**：移除独立的子图渲染，改为在录音过程中实时向父组件 `PitchChart` 传递归一化音高点（通过 `onPitchData` 回调），触发 Track 3 实时绘制。保留 `.record-disc` 选择器。
- **[ResearchPage.tsx](file:///E:/mujica/mujica/frontend/src/research/ResearchPage.tsx)** / **`Research.tsx`**：整合 `PitchChart` 与 `Recorder` 为同一父容器，提供「显示/隐藏我的录音」切换开关（`aria-label="显示录音轨迹"`）。
- **[Waveform.tsx](file:///E:/mujica/mujica/frontend/src/research/Waveform.tsx)**：重做为 `#0C1117` 底色 + WaveSurfer 波峰颜色 `#00F0B5`、波谷颜色 `#FF5E4D`，与深色 DAW 风格统一。

**catalog.json 中的 `lyricNotes` 数据**（逐字声调数据，共 16 字）：

> [!NOTE]
> 以下潮拼与调值基于**潮州话标准音（丹霞口音）**，`tonal_contour_points` 为归一化 [0,1] 声调走向点列（从字头到字尾），用于 Track 1 渲染。

| 字 | 潮拼 | 调类 | 调值 | 变调 | `tonal_contour_points` |
|:--:|:--|:--|:--|:--|:--|
| 无 | `bho5` | 阳去 | 11 | — | `[0.1, 0.1]` |
| 钱 | `ziang5` | 阳去 | 11 | — | `[0.1, 0.1]` |
| 我 | `ua2` | 上声 | 53 | — | `[0.9, 0.5]` |
| 个 | `gai7` | 阴去 | 21 | — | `[0.3, 0.1]` |
| 早 | `za2` | 上声 | 53 | — | `[0.9, 0.5]` |
| 餐 | `zang1` | 阴平 | 33 | — | `[0.5, 0.5]` |
| 得 | `dig4` | 阳入 | 2 | — | `[0.15]` |
| 撒 | `sag4` | 阳入 | 2 | — | `[0.15]` |
| 风 | `huang1` | 阴平 | 33 | — | `[0.5, 0.5]` |
| 无 | `bho5` | 阳去 | 11 | 55（前字） | `[0.9, 0.9]`（变调） |
| 钱 | `ziang5` | 阳去 | 11 | — | `[0.1, 0.1]` |
| 我 | `ua2` | 上声 | 53 | — | `[0.9, 0.5]` |
| 个 | `gai7` | 阴去 | 21 | — | `[0.3, 0.1]` |
| 口 | `kao2` | 上声 | 53 | — | `[0.9, 0.5]` |
| 袋 | `doi7` | 阴去 | 21 | — | `[0.3, 0.1]` |
| 内 | `lai7` | 阴去 | 21 | — | `[0.3, 0.1]` |

> [!TIP]
> 潮拼声调数字对照：1=阴平(33)、2=阴上(53)、3=阴去(21)、4=阳入(短促)、5=阳去(11)、6=阳上(35，较少)、7=阴去(21)。连读变调（变调）在前字发生，需在 `sandhi_tone_value` 和 `tonal_contour_points` 中特别标注。

---

#### 4-B. 🆕 播放条可折叠

> [!IMPORTANT]
> 播放条默认展开，点击折叠按钮后缩小为右下角 48px 悬浮圆形胶囊（仍保留播放/暂停控制），再次点击复展。

修改位置：
- **[PlayerBar.tsx](file:///E:/mujica/mujica/frontend/src/audio/PlayerBar.tsx)**：
  ```tsx
  const [collapsed, setCollapsed] = useState(false);
  // 折叠态：
  if (collapsed) return (
    <motion.button
      className="fixed bottom-6 right-6 w-12 h-12 rounded-full bg-[#1a2030]/90
                 backdrop-blur-md border border-white/10 shadow-2xl
                 flex items-center justify-center z-50"
      onClick={() => setCollapsed(false)}
      aria-label="展开播放器"
      title="展开播放器"
      whileHover={{ scale: 1.08 }}
      whileTap={{ scale: 0.95 }}
    >
      {/* 旋转封面缩略图 */}
      <img src={currentSong?.poster} className="w-8 h-8 rounded-full object-cover animate-spin-slow" />
    </motion.button>
  );
  // 展开态：在现有 bar 右侧加折叠按钮
  <button
    onClick={() => setCollapsed(true)}
    aria-label="收起播放器"
    className="p-1.5 rounded-md hover:bg-white/10"
  >
    <ChevronDown className="w-4 h-4" />
  </button>
  ```
- **[PlayerProvider.tsx](file:///E:/mujica/mujica/frontend/src/audio/PlayerProvider.tsx)**：通过 `Ref` 暴露单实例 `AnalyserNode` 频率数据，供 `VinylTurntable` 实时声谱使用。
- **[global.css](file:///E:/mujica/mujica/frontend/src/styles/global.css)**：确保播放条 `main` 区域底部 padding 随折叠状态动态调整（折叠时 `padding-bottom: 0`；展开时 `padding-bottom: var(--player-height)`）。

---

## 第六部分：测试守卫与回归验证

**全量验证命令序列（Phase 4 结束后运行）**：

```powershell
# 1. 后端内容校验
$env:PYTHONPATH = "E:\mujica\mujica\backend"
python -c "from app.content import load_content; c = load_content(); print('OK:', len(c.songs), 'songs')"

# 2. 重建 Windows 原生包
npm --prefix E:\mujica\mujica\frontend ci

# 3. TypeScript 类型检查
node E:\mujica\mujica\frontend\node_modules\typescript\bin\tsc --noEmit -p E:\mujica\mujica\frontend\tsconfig.json

# 4. 生产构建
npm --prefix E:\mujica\mujica\frontend run build

# 5. 格式检查
node E:\mujica\mujica\frontend\node_modules\prettier\bin\prettier.cjs --check "E:\mujica\mujica\frontend\src\**\*.{ts,tsx,css}" "E:\mujica\mujica\frontend\public\content\catalog.json"

# 6. 全量 Playwright E2E（含 motion 更新后的测试）
npx --prefix E:\mujica\mujica\frontend playwright test
```

**Playwright 契约保护清单**（以下选择器/aria-label 修改时必须同步更新测试）：

| 类别 | 保护契约 |
|:--|:--|
| CSS 类选择器 | `.province`（5 个）、`.map-preview`、`.map-svg-label`、`.chart-empty`、`.pitch-svg svg`、`.pitch-tooltip`、`.record-disc`、`.hero-picture img` |
| Aria-label | `探索来去打工`、`放大地图`、`关闭歌曲预览`、`导入参考片段`、`导入我的录音`、`播放 · A / 参考声音`、`面包屑`、`收起播放器`（新增）、`展开播放器`（新增）、`显示录音轨迹`（新增） |
| ⚠️ 已移除 | ~~`开启丰富动效`~~ / ~~`减少动态效果`~~ — 已从 UI 和测试中移除 |

**v3.0 新增测试用例**（需在 Phase 4 后写入测试文件）：
1. **motion.spec.ts**：`emulateMedia({ reducedMotion: 'reduce' })` → 验证 `html[data-motion="reduced"]` 自动设置；`'no-preference'` → 验证 `html[data-motion="full"]`。
2. **player.spec.ts**（如有）：点击「收起播放器」→ 播放器展开区消失、圆形胶囊出现；点击胶囊 → 展开复现。
3. **research.spec.ts**（如有）：双轨图 `.pitch-svg svg` 存在、`.chart-empty` 在无数据时显示；录音轨道切换按钮 `[aria-label="显示录音轨迹"]` 存在。

---

## 附录：v2.0 → v3.0 变更摘要

| # | 变更类别 | v2.0 状态 | v3.0 新增/修改 |
|:--:|:--|:--|:--|
| 1 | 动效开关 | UI 中有「开启/减少动效」按钮 | **移除按钮**，改为跟随 `prefers-reduced-motion` 系统偏好自动切换 |
| 2 | 播放条 | 固定底部展开状态，无法收起 | **新增折叠/展开**，折叠态为右下角 48px 旋转封面圆形胶囊 |
| 3 | 导航栏 | 固定不动，向下滚动时遮挡内容 | **下滑自动隐藏，上滑复现**（`useScrollDirection` Hook + CSS transform） |
| 4 | 双轨音高图 | 音高 vs 参考声音双比较图，无字符注音 | **全面重构**：逐字分栏 X 轴（汉字/潮拼/调值）+ Track 1 声调走向线（`#FFB020`）+ Track 2 旋律线（`#FF4D3D`）+ Track 3 录音线（`#00F0B5`，可选），三轨归一化[0,1]统一坐标系 |
| 5 | LyricNote 模型 | `id/phrase/pronunciation/meaning/note` | **新增** `tone_class`、`tone_value`、`sandhi_tone_value`、`tonal_contour_points` |
