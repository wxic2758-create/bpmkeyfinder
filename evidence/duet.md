# TuneBPMKey 双碟首页与混音工作室

本地验收日期为 2026 年 12 月 12 日（UTC）。代码在 `feat/tunebpmkey-duet`，基线为 `8f9e729`。本次使用同一套导航、蓝色样式和音频分析器，保留了独立的首页与工作室网址。页面尚未发布。

## 一分钟体验

1. 打开[双碟首页](http://127.0.0.1:4622/zh-CN/)，点「试听两首示例曲」。Golden Hour 为 120 BPM、C 大调、8B，Midnight Drive 为 116 BPM、A 小调、8A。两者相差 4 BPM。保持第一首原速时，第二首需要提速约 3.4%。试听以原速对齐交接处的一拍，随后交叉淡化，调速建议供混音时参考。
2. 点「C 大调」试听同一段结尾接上两个不同和弦的效果，点「8B」打开 Camelot 轮盘。切换半速数拍，再从导航进入[混音工作室](http://127.0.0.1:4622/zh-CN/studio/)。原来的两首歌和速度选择仍在。再加一首歌，试试片段重测、排序、下一首建议和 CSV 导出。
3. 回到首页，在比较结果上点「分享卡片」。接收人可以听按速度和调性生成的短旋律，再选一首歌接上。[单曲邀请](http://127.0.0.1:4622/zh-CN/studio/#mix=120-8B-0) 和 [双人合辑](http://127.0.0.1:4622/zh-CN/studio/#mix=116-8A-1~120-8B-0) 都可以直接试。第三人接歌时仅保留最近两首，也能取消勾选上一首。

| 画面 | 桌面 | 手机 |
| --- | --- | --- |
| 首页 | [双碟入口](screenshots/duet-home-zh.png) | [双入口导航](screenshots/duet-home-mobile-zh.png) |
| 混音工作室 | [蓝色山景和示例曲](screenshots/duet-studio-zh.png) | [文件选择](screenshots/duet-studio-mobile-zh.png) |
| 试听和分享 | [A、B 对照](screenshots/duet-pair-zh.png) · [听和弦](screenshots/duet-chords-zh.png) | [接歌卡](screenshots/duet-share-zh.png) |
| 继续使用 | [工作室结果](screenshots/duet-queue-zh.png) · [曲目列表](screenshots/duet-list-zh.png) | [朋友收到的邀请](screenshots/duet-invite-zh.png) |

预览二维码包含本机地址，无法跨设备使用。正式站点通过当前域名生成链接。分享卡导出为 1080 × 1350 PNG，网页链接另有一张[蓝色预览图](../public/records/social.jpg)。浏览器支持系统分享时提供系统按钮，其他环境可复制链接、保存图片。

## 与同类工具的差距

下表按产品公开页面对照，未对各家进行同曲库准确率排名。

| 公开能力 | 本次产品取舍 |
| --- | --- |
| [Vocal Remover](https://vocalremover.org/key-bpm-finder) 支持批量分析、手动打拍，也提供变调入口。 | 补齐批量与空格打拍。分析时可打开打拍器，曲目留在当前页面。本工具不导出变调音频。 |
| [Crate Cleaner](https://cratecleaner.com/tools/bpm-key-finder/) 提供本地四格式分析、Camelot 编码、排序和 CSV。 | 支持 MP3、WAV、FLAC、M4A，按速度或 Camelot 编码排序，导出按当前顺序排列。再用节拍器、可选片段和交接试听核对结果。 |
| [VoiceFinch](https://voicefinch.com/en/bpm-key-finder) 标明每批 50 首、单文件 100 MB，并分别给出调性和节拍置信度。 | 目前每批最多 12 首、每首 25 MB、4 秒至 10 分钟。浏览器依次解码并保留最长 16 秒供回放。大批量能力仍有差距。证据不足时显示无法判断，未做真实曲库校准前不显示精确置信百分比。 |
| [Mixed In Key](https://mixedinkey.com/harmonic-mixing-guide/) 介绍和声衔接方法。 | 用同调、关系大小调、相邻调和速度差给候选曲排序。点调名可比较原曲结尾接不同主和弦，点编码可打开 24 调轮盘。建议只决定试听顺序。 |

**产品差异点**是让用户用耳朵确认结果，再把「下一首接什么」交给朋友。用户可以切换半速或倍速数拍，用同一段音频核对拍点和和声，再试听两首歌的过渡。朋友无需持有原曲也能听到卡片的生成旋律、选歌和回传合辑。

## 搜索与生成式搜索

- 现有 36 种语言各有 11 个静态页面，共 396 页。首页、混音工作室、手动打拍、Camelot 轮盘与价格页共 180 个正式网址进入站点地图。其余 216 页保留为可访问的支持页面，标记为不索引。预览站整体禁止索引。
- 每个可索引页面都有自身规范网址、36 个语言版本和 `x-default`。语言、路径、标题、分享元数据和 JSON-LD 随页内切换同步。详见 [Google 多语言网页指南](https://developers.google.com/search/docs/specialty/international/localized-versions)。
- 首页公开六组问答，介绍测量方法、弱节拍和变调等局限。独立的[打拍页](http://127.0.0.1:4622/zh-CN/tap-tempo/)与[轮盘页](http://127.0.0.1:4622/zh-CN/camelot-wheel/)直接在 HTML 中提供 12 组节拍换算、24 组调性与相容编码。无需上传文件或执行脚本即可读取。
- [站点地图](http://127.0.0.1:4622/sitemap.xml)、[简版索引](http://127.0.0.1:4622/llms.txt)和[英文说明与表格](http://127.0.0.1:4622/llms-full.txt)共用页面内容来源。额外的文本索引只作为阅读辅助。抓取、收录、排名和 AI 引用需要在正式站上线后观察。[Google 生成式搜索优化指南](https://developers.google.com/search/docs/fundamentals/ai-optimization-guide)

## 如何判断用户是否喜欢

| 目标 | 观察方式 | 解释边界 |
| --- | --- | --- |
| 首次使用 | 按 `source` 分开比较 `task_start`、`readable_file`、`task_complete`，再看 `check_play` 和 `key_audition`。 | 一次批量会产生多次曲目事件。示例曲与用户文件分开看，避免把示例体验当成真实文件转化。 |
| 回访 | 区分 `studio_open` 的入口，观察 `next_pick`、`transition_play`、`card_save` 和之后的 `saved_open`。 | 收藏后再次打开是复用信号。次日、七日留存需要按实际会话分组。 |
| 分享接力 | 区分 `card_open`、`card_download`、`invite_copy`、`invite_shared`。接收端检查 `invite_open`、`motif_play`、`invite_match`、`invite_reply`。 | 复制、下载和打开回复面板均不能证明对方已收到。链接无个人追踪标识，无法据此逐人归因。 |

当前没有可验证的线上增长数据。正式站可先比较邀请访客中完成自己曲目分析的比例，再看其中有多少人继续分享。搜索部分单独观察各语言网址的有效收录和非品牌词点击。

## 已验证及边界

- 在独立临时目录执行干净依赖安装、生产构建、静态检查及类型检查。预览构建检查了禁止索引和统计脚本隔离，生产构建检查了正式域名、站点地图、元数据、问答与 HTML 的一致性。
- Chrome 实测四种格式共 9 个文件样本，另测 12 首队列、格式与长度错误、取消、重试、长文件名和 CSV 转义。用三个独立浏览器上下文走完单曲邀请、接歌、再分享。两种 PNG 中的二维码均实际解码验证。测试没有向外部提交表单或发送分享消息。
- 节拍与调性检查包括 24 种大小调、三类音色、弱鼓点叠加持续和弦、四种采样率、错位起拍、噪声和静音。另验证 24 个主和弦及 576 种有序调性组合。合成测试不能代表所有录音的准确率。
- 检查首页、双碟结果和工作室在 36 种语言、12 个宽度上的布局。自动无障碍检查覆盖 15 个页面或操作状态。WebKit 使用手机尺寸和触控模拟，系统分享用替身验证，未在实体手机或社交平台实发。
- 当前标签页内切换两种布局、前进后退和切换语言保留曲目。刷新或关闭会释放所选文件。收藏和邀请只含速度、Camelot 编码及封面选项，CSV 含文件名。
- 本轮在既有语言范围内补齐工作室、文件时长、试听和弦及过渡提示。[第一组译文记录](duet-locales-a.md)和[第二组译文记录](duet-locales-b.md)对应较早的翻译批次。最终自动检查覆盖每种语言 158 条工具文本和 94 条页面及表单文本。

### 复测

安装 Node、Chrome、FFmpeg 和项目依赖后，在项目目录运行。下列命令使用本机服务，可将 `CHROME_PATH` 指向本机 Chrome。

```sh
npm run qa
NEXT_PUBLIC_BUILD_ENV=preview NEXT_PUBLIC_SITE_URL=http://127.0.0.1:4622 npm run build
npm run qa:discovery
node scripts/qa-generate-audio.mjs
python3 -m http.server 4622 --directory dist --bind 127.0.0.1
```

服务运行时，在另一个终端执行浏览器检查。

```sh
export TUNEBPMKEY_TEST_URL=http://127.0.0.1:4622
npm run qa:browser
npm run qa:accessibility
```
