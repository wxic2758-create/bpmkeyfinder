import type { Locale } from '../lib/home-i18n';
const en = {
  keyTitle: 'Check key', stop: 'Stop',
  keyHint: 'Try each chord. Which sounds like the end of the phrase? The estimate stays the same.',
  tests: 'Hear the A/B test tracks',
  pairHelp: 'Keep A here and swap B to try another transition. Listen one at a time. Tracks aren’t synced.',
  check: 'Listen to confirm', mix: 'Mix note',
  canceled: 'Canceled. You can still save the PNG.',
  privacy: 'Estimates and a tool link only. No audio or filenames. Optionally pick a mood.',
  failed: 'Sharing unavailable. Try downloading or copying instead.', renderError: 'Could not create the image. Copy the text instead.',
  color: 'Cover color',
};
const zh: typeof en = {
  keyTitle: '核对调性', stop: '停止',
  keyHint: '分别听两个主和弦，哪个更像乐句结束时的落点？试听不会改变估算值。',
  tests:'试听两首测试曲',pairHelp:'保留 A，替换 B 就能试下一首。两段音频可轮流试听，不会同步混音。',
  check:'建议试听核对',
  mix:'混音备忘',canceled:'已取消。仍可下载图片。',
  privacy:'只包含估算值与工具链接，不含音频或文件名。可选一个氛围标签。',failed:'无法分享，请尝试下载或复制。',renderError:'生成图片失败，请改用复制文字。',color:'封面颜色',
};
const tw: typeof en = {
  keyTitle: '核對調性', stop: '停止',
  keyHint: '分別聽兩個主和弦，哪個更像樂句結束時的落點？試聽不會改變估計值。',
  tests:'試聽兩首測試曲',pairHelp:'保留 A，替換 B 即可試下一首。兩段音訊可輪流試聽，不會同步混音。',
  check:'建議試聽核對',
  mix:'混音備忘',canceled:'已取消。仍可下載圖片。',
  privacy:'只包含估算值與工具連結，不含音訊或檔名。可選一個氛圍標籤。',failed:'無法分享，請嘗試下載或複製。',renderError:'圖片產生失敗，請改用複製文字。',color:'封面顏色',
};
export function studio(locale: Locale) {
  return locale === 'zh-CN' ? zh : locale === 'zh-TW' ? tw : en;
}
