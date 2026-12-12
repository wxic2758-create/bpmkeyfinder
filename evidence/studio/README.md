# TuneBPMKey 工作台验收 · 2026-12-11

[独立预览](https://tbk-ab-e770bc80.wxic2758.workers.dev/) · [从分享进入](https://tbk-ab-e770bc80.wxic2758.workers.dev/#mix-note) · [试听和下载三段测试音频](https://tbk-ab-e770bc80.wxic2758.workers.dev/about/#tests)

选“分析示例”，播放原曲与节拍，切换到 60 BPM。点“核对调性”，交替试听 C 大调与 A 小调的主和弦，再关闭。点“加一首对比”，在 B 选择示例。两首会显示 120 BPM / C 大调 / 8B 与 60 BPM / A 小调 / 8A。手机上在深色对比区点 A、B 就能轮流试听。可替换 B，或移除 B 回到单曲。预览分享卡后可自选色调、保存图片或复制文字，支持系统分享的浏览器另有分享按钮。不会自动发送。

本次基线为 fetch 后的 `origin/shipsite/run_71561b76-6db`，即 PR #2 的 `8f9e729d1bbab93b83f65a874ba0cd1af7b9409d`。核对了线上英文 H1、标题与基线构建加载的脚本名。未向生产、已有预览或数据库写入。独立静态预览禁用联系表单、统计和 API，无自定义路由、数据库或收费绑定。所有 8 页、robots 和 sitemap 均在线返回 200 与 X-Robots-Tag noindex，robots 禁爬，sitemap 为空。预览链接可公开打开，内容仅供评审。

## 体验与截图

| Before | After | Why |
| --- | --- | --- |
| [线上手机入口](live-390.png) · [线上桌面入口](live-1440.png) 的诗句和重复说明将文件选择推到下方，未选文件也能点分析 | [手机](new-390.png) · [桌面](new-1440.png) · [窄屏](new-320.png) 先列用途、限制、文件与样本。脚本就绪前按钮禁用 | 减少空操作。文件需选中后确认，样本一步出结果，播放始终由用户发起 |
| [线上手机结果](live-result-390.png) · [线上桌面结果](live-result-1440.png) 的播放、复制均在首屏外 | [单曲手机](one-390.png) · [桌面](one-1440.png) · [320](one-320.png) 读数、分析范围、真实峰值图和试听在一起 | 用户能核实估算。主动操作其他控件后不抢焦点，减少动态效果时游标按秒更新 |
| 有节拍器但调性无法试听核对 | [英文 320](chords-a-320.png) · [中文 320](chords-b-320.png) · [中文 WebKit 390](chords-b-390.png) 点按试听估算调或关系调的主和弦，可随时停止 | 两调共用音阶音，比较哪个和弦更像乐句落点。短音在本机生成，约 1.5 秒，调性不明时隐藏入口 |
| 更换曲目会丢失前一首的参考值 | [双轨手机](pair-390.png) · [桌面](pair-1440.png) · [320](pair-320.png) 保留 A、轮换 B，播放互斥，标明 B−A 和关系大小调 | 只在本标签页复用音轨。不持久化曲目历史、标识或音频。换歌、清除或关闭页面释放对应状态 |
| 单曲复制后没有收件人入口 | [手机预览](card-390.png) · [桌面预览](card-1440.png) · [320](card-320.png) · [PNG 原图](mix-note.png) · [回访](recipient-390.png) | 仅给出估算与固定工具链接，可选氛围。收件人可试同一示例或自己的下一首 |
| 方法页缺乏可复现材料 | [测试页](method.png) 提供可试听、下载的正反例和计算边界 | 用户能听到估算从何时开始偏离 |

以上为真实网页 Chrome 与 WebKit 视口截图，手机尺寸为模拟。线上截图只允许本站 GET，屏蔽了外部统计和字体。英文和弦核对截图来自本地预览构建，其余新版截图来自同址独立预览。

## 同维度观察

2026-12-11 使用 Chrome 在 1440 和 390 宽访问公开页，仅操作厂商自己的示例。没有登录、购买或给竞品选取本机音频。样本结果来自各站自身，不用于比较胜率。

| 公开页 | 入口和输入 | 核对方式 | 后续工作与实际观察 |
| --- | --- | --- | --- |
| [Tunebat Analyzer](https://tunebat.com/Analyzer) | 浏览器分析器，公开说明支持多文件和 MP3、WAV、FLAC、AAC、OGG、M4A | 表格显示估算。与[曲库查询](https://tunebat.com/)来源不同 | Chrome 403，未绕过验证。仅依据索引可见官方说明，未实测付费模式与下载 |
| [KeyBPMKit](https://keybpmkit.com/) | 本地多格式，页面标示可同时分析五首 | 点 House 示例，见 124 BPM、A 小调、8A、半倍和双倍、节拍与循环控件 | 见队列、复制表格、CSV、改名入口，未导出 |
| [bpmkeys](https://bpmkeys.com/) | 本地多格式、多选 | 点示例得到 120 BPM、A 小调、8A，可听和弦并切换计数 | 见标签写入与自测方法入口。未复核其曲库或百分比 |
| [FindKeyBPM](https://findkeybpm.com/) | 单首 MP3/WAV，页面标明 40 MB，4 秒到 10 分钟 | 有半倍、双倍与修正说明 | 点示例六秒时仍在下载示范片段，未据此判断失败或速度。页面另列复制和历史 |
| [Mixed In Key](https://mixedinkey.com/learn-more/) | 桌面产品介绍，非同类在线投放框 | 官方介绍钢琴核对、节奏及 cue 点 | 官方介绍 ID3 与导出至 DJ 软件。只查看介绍，未安装或购买 |
| TuneBPMKey 候选版 | 每次选择一个本地 MP3/WAV，4 秒到 10 分钟，每首 ≤25,000,000 字节 | 两个已解码片段轮流听，原声或节拍，倍半速、读数差、相对调、主和弦核对 | 参考曲复用、无文件名的单曲或双曲卡、接歌入口、可复验反例。没有多格式批处理、标签写回、CSV 或自动混音 |

免费、本地、倍半速、试听和标准调号都是已有能力。此次把价值集中在听过第一首后能快速核对下一首，并能不交出音频地分享判断依据。尚未观察真实留存与分享增量。

## 测量证据

同机 macOS 26.6.2、Apple M4 Pro，Chrome 158.0.8127.108，简体中文。两次静态导出均由本地 HTTP 服务提供，同样限制为本机 GET。每宽度各跑 5 次新页面，交替顺序，等网络空闲再点内置样本。记录 DOM 首次变为 success 的时间，按钮坐标为相对视口顶端的 CSS px。下表取中位数，[原始记录](snapshot.jsonl) 中 4582 为基线，4583 为候选。

| 指标 | 390×844 基线 → 候选 | 1440×900 基线 → 候选 |
| --- | --- | --- |
| 文件 / 样本按钮 y | 523 / 701 → 304 / 368 | 582 / 700 → 431 / 495 |
| 结果后试听 / 复制 y | 1454 / 1569 → 460 / 570 | 1222 / 1283 → 559 / 669 |
| 页面 load 事件结束 ms | 79 → 73 | 77 → 92 |
| 样本点击到结果 ms | 70 → 118 | 75 → 134 |
| DOM 元素数，初始 / 单曲 | 211 / 244 → 189 / 222 | 211 / 244 → 189 / 222 |
| 页面可见脚本未压缩字节 | 709429 → 746147 | 709429 → 746147 |
| JS 堆 MB，初始 / 结果后 200 ms | 4.46 / 7.57 → 4.65 / 9.62 | 4.46 / 7.52 → 4.66 / 9.69 |

代价是多了约 37 KB 页面脚本，估算也更慢。数字受 JIT 和垃圾回收影响，脚本统计不含 Worker 内部的二级请求，JS 堆不代表进程峰值、音频原生内存或手机速度。每轨只保留最长 16 秒的 PCM 供试听，并保留所选 File 供再次分析。解码时仍可能需要完整缓冲，10 分钟 44.1 kHz 双声道 Float32 PCM 约 212 MB，快速并发替换在低内存手机上仍需压测。

## 估算核查

- 自制可复验基准为 6 个不同组合的 16 秒 WAV，60/75/90/120/150/180 BPM，覆盖 A 小调、D 大调、D 小调和 C 大调。Chrome 6/6 严格命中（±1 BPM，实际均零误差），仅倍半速命中 0，key exact 6/6，relative only 0。原回归断言保留 ±2 BPM。120 BPM 的 MP3 是相同内容转码，另测通过，未扩充样本量。
- [A](../../public/practice/a.wav) 和 [B](../../public/practice/b.wav) 实测 120 C 大调、60 A 小调。B−A = −60，B × 2 = A，反向则 B ÷ 2 = A。[变速反例](../../public/practice/change.wav) 在 8 秒从 120 到 90，结果仍为 120 A 小调，后半段快 30。三者是产品示范，不计入独立命中率。
- 24 个移调三和弦均保留调性且无 BPM。24 调映射、两种方向的主和弦音程、576 个有向组合、未知值、125 的半速 62.5 通过。纯音和白噪声留空。四种采样率下的 4 秒、16 秒噪声及纯节拍通过。C 大调上弱鼓点 72/120/128 均命中，但更弱的鼓点可能被拒绝。
- 额外以同一批公开曲目做开发对照。按[WSOS](https://wsos.app/music/) 可用 Camelot 编码各取一个循环，共 22 段，整段转 PCM WAV。[Kevin MacLeod](https://incompetech.com/music/royalty-free/) 有作者速度的前 12 首 MP3 保留原格式，未提供参考调性。基线来自相同文件的线上隔离读取记录，候选在本机 Chrome 原文件复验，阻断外网。作者 BPM 四舍五入后以 ±1 判严格，再单独检查其一半或两倍 ±1。调性按标准编码，相对大小调单列。没有将任何外部音乐提交到仓库。

| 开发样本 | 严格 BPM | 仅倍半 | 其他 BPM | 调性完全 | 仅相对 | 调性不明 | 其他调性 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| WSOS 基线 | 12 | 3 | 7 | 12 | 5 | 0 | 5 |
| WSOS 候选 | 15 | 6 | 1 | 13 | 6 | 1 | 2 |
| MacLeod 基线 | 8 | 1 | 3 | — | — | — | — |
| MacLeod 候选 | 9 | 1 | 2 | — | — | — | — |

这些标签和局部听感可能不同。早期无拍保护在 22 个循环上仅 7 个调性完全一致、8 个不明，促使我们对不同时间窗归一化、突出邻近半音中的峰、仅在接近时参考低音，并将宽频与高频起音分开统计。算法选择看过本组结果，数据不能作为独立准确率、产品排名或领先结论。相对调仍容易混淆。个别 180 被识别为 60，204 与 214 超出 60–190 搜索范围。低能量、切分、转调和局部变速时应听原声核对。

独立验收方对另一组未用于开发的音频复测了冻结的算法。34 首严格 BPM 从 23 到 24。22 首带调性标注的曲目中，严格调性仍为 7，候选有 8 首判为相对调，其他错调从 6 降到 2。未据留出集调整参数。为此增加了按需试听估算调与关系调主和弦的入口。试听不会重写读数或分享内容。

## 收录与数据边界

[线上 sitemap](https://tunebpmkey.com/sitemap.xml) 实测仅首页和 pricing，线上 [about](https://tunebpmkey.com/about/) 无索引，存在重复 robots 标签。按 [Google 生成式搜索指南](https://developers.google.com/search/docs/fundamentals/ai-optimization-guide) 与 [sitemap 指南](https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap)，候选以可复验资料、直接可读的静态内容和规范 URL 为主。离线构建的生产模式仅收录首页、pricing 和 about。方法页与工作台互链，其余原 URL 保留。八页逐页验证单一 H1、canonical、robots、OG 与可解析 JSON-LD。首页 FAQ 与可见原文一致，未增加评分、特殊 AI 标注或 hreflang。既有 llms 文件不作排名依据。实测 www 带路径和查询的请求 301 至 HTTPS 主域，Worker 另测 HTTP 和 HTTPS。未动搜索控制台，未提交 sitemap。

没有启用新的真实追踪。预览仅在页面内派发 `tunebpmkey:studio` 事件，detail 只有动作名。visit → sample 或 start → result → listen / compare → preview → download_requested / copy_text / share_open。share_cancel 和 share_error 供诊断，均不代表已发送。link_result 表示页面哈希匹配且得到有效结果，不等于确认收件人或唯一用户。生产仍沿用原有 task_start、readable_file、task_complete、check_play。新漏斗在生产构建不派发，不持久化 BPM、调性、文件名或用户标识。固定 #mix-note 不发送给服务器，不解析链接参数，不产生新索引页或个性化 OG。PNG 和复制文字只在主动导出时带上可见估算与可选氛围。

后续如获同意并接通数据源，可按相同日期窗口、页面、国家和设备对比四周的 Google/Bing 展现、点击、CTR 和有效收录页数。为固定问题集按周记录引擎、语言、日期、实际引用 URL 和事实错误。产品侧另测分析成功、试听、第二首、预览导出及来自分享入口的有效分析占比，区分样本与本地文件，不把复制或调起当发送。当前无搜索、生成式引用、回访或转化成效数据。

## 复验方法与余项

Chrome 158 与 macOS 上 Playwright WebKit 26.0，未使用真机 iOS。320×640、390×844 触屏模拟及 1440×900。让脚本延迟 1450 ms 后核查首击和键盘、焦点不被迟到的任务夺走、拖放、即时替换、取消、暂停恢复、原声与节拍、坏文件、静音、过长、过短和超限。测试 storage 抛错和 reduced motion。移动回归包含 [Chrome 320](tap-b-320.png) 和 [WebKit 390](tap-b-390.png) 的实际按下 B 后状态，以及 A/B hover、触摸、键盘切换的前景背景对比度。未观察到分析文件上传。Web Share 使用测试桩覆盖文件、仅文字、不可用、取消和异常，未向外发送。PNG 实际下载并检查 1080×1200。联系表单只在本机拦截提交，验证字段和换语言后状态。

本机 Node 26.7.0，CI 使用 Node 24。在独立工作目录执行以下命令。浏览器套件需要 Chrome，MP3 转码使用 ffmpeg。无本地 WebKit 时可跳过最后的可选命令。

```sh
npm ci
npm run qa
NEXT_PUBLIC_BUILD_ENV=preview npm run build
node scripts/qa-seo.mjs
node scripts/qa-generate-audio.mjs /tmp/tbk-fixtures
python3 -m http.server 4175 -b 127.0.0.1 -d dist &
server=$!
export TUNEBPMKEY_TEST_URL=http://127.0.0.1:4175
export TUNEBPMKEY_FIXTURES=/tmp/tbk-fixtures
npm run qa:browser
node scripts/qa-studio.cjs
TEST_WEBKIT=1 node scripts/qa-studio.cjs
kill "$server"
```

在 Linux 指定 CHROME_PATH。WebKit 可用 WEBKIT_PATH 指向本地 pw_run.sh。三段示范可通过 `node --experimental-strip-types scripts/practice.mjs` 重新合成。对照性能用两个单独端口分别服务基线和候选静态目录，运行 `node scripts/qa-snapshot.cjs 4582 4583`。候选独立评审包另设 NEXT_PUBLIC_STATIC_REVIEW=1 来禁用联系表单，仅包含静态文件。生产模式只在离线目录执行 `NEXT_PUBLIC_BUILD_ENV=production npm run build` 和 `NEXT_PUBLIC_BUILD_ENV=production node scripts/qa-seo.mjs`，不对外发布该目录。

36 种现有语言的选项、102 个首页字段、94 个内页字段和 RTL 已检查。切换时保留结果，7 个内页逐语言检查 320 宽。新增的深入方法说明提供英文和简中，部分帮助语、和弦提示、氛围和错误提示以英文回退，尚未覆盖全部语言。下一轮优先做真机内存与系统分享验收，再评估可选分析区间、独立标注的曲库及剩余文案。批处理和更多格式需单独验证资源成本。
