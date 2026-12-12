# TuneBPMKey 接歌与回访验收

在本地导出的页面验收。分析原始文件、生成旋律、制作图片和解码邀请都由浏览器完成。收藏沿用 `tunebpmkey-prints-v1`，只存每组最近两首的节拍、Camelot 编码和封面编号。收藏需要主动点击，只在当前浏览器可用。邀请网址的片段可被持有链接的人读到，公开链接预览图只取决于语言与页面。

## 体验路径

1. 从中文首页点击「听两首歌怎么接」。A 为 120 BPM，B 为 116 BPM。切换 B 至 58 后按两倍计数，仍差 −4 BPM，跟上 A 需提速约 3.4%。实际试听按原速交叉淡化。打开首页常见问题可以对照听 58、116、120 三种节拍。
2. 分享整组、只分享 A、只分享 B，分别解码下载的二维码。打开 `/zh-CN/studio/#mix=120-8B-0` 作为单曲邀请，或 `/zh-CN/studio/#mix=116-8A-1~120-8B-0` 作为双曲邀请。最新一首在链接最前面，画面按播放顺序展示。
3. 无需准备文件即可选择示例，或者选落日、午夜、花开试听不同的旋律。选择心情会改变生成的旋律和调性。普通音频的卡片只切换封面。系统分享、复制链接和保存图片都要用户亲自操作。
4. 收藏后刷新首页，再从「继续接歌」打开。接入新歌后只带走最近两首。逐个替换批量操作中的过短和损坏文件，核对其余曲目与顺序。

## 上线后怎么判断改动有没有用

按会话去重，按首次打开邀请的先后顺序看各步骤。区分 `sample`、`upload`、`mixed`、`daily` 和 `melody`。比较前后同星期、同语言和同设备类型的数据，避免流量构成变化导致误判。

| 要回答的问题 | 建议统计口径 |
| --- | --- |
| 收到邀请后能不能参与 | 出现 `invite_open` 后有 `invite_match` 的会话数，除以打开邀请的会话数。旋律路径一键生成默认搭配，单独分析该路径，另看 `card_style` 和 `motif_play` 确认主动试听。 |
| 生成之后有没有回传意愿 | `invite_reply_open` 后发生 `invite_copy`、`card_download` 或 `invite_shared` 的会话占比。优先查看 `reply=true` 且 `pair=true`，按三种动作分别列出，再去重合计。 |
| 有多少人能回来继续 | 有过 `card_save` 的访客中，次日、第七日重新访问的占比。在有 `saved_available` 的回访页面，比较 `saved_open` 的 `continue` 与 `library` 入口。仅在已有统计工具可以计算访客群组时报告次日和七日数据。 |
| 有无损伤主功能 | 同时看 `task_start` 至 `task_complete`、播放核对和 CSV 导出。分别看上传、示例和邀请场景。 |

`invite_reply_open` 只表示打开编辑器。剪贴板失败使用 `invite_copy_fallback`，系统分享出错使用 `invite_share_fallback`，主动取消不计成功。系统分享返回、下载触发和复制成功都不能证明对方收到了邀请。没有引入邀请者 ID，不能推算每人实际带来几个新访客。新旧事件口径不同，不能直接把旧 `invite_reply` 当成发送量。已有本地收藏也可能来自同日刷新或其他标签页，不代表次日留存。

## 复测

在本地执行 `npm run qa`、`npm run build`、`npm run qa:discovery`。用本地静态服务器提供 `dist`，运行 `node scripts/qa-generate-audio.mjs`，将 `TUNEBPMKEY_TEST_URL` 设为本地地址后运行 `npm run qa:browser` 和 `npm run qa:accessibility`。接歌用例可以单独执行 `node scripts/qa-relay.cjs`。已安装匹配的 Playwright WebKit 时，用 `TUNEBPMKEY_TEST_ENGINE=webkit` 运行同一组接歌测试。

浏览器测试使用合成音频，模拟系统分享、拒绝授权和剪贴板异常。发布后仍需借助实际访问数据判断留存和分享变化。编辑预览标题或封面后运行 `npm run render:social`，也可以追加语言代码单独生成该语言的五张图片。
