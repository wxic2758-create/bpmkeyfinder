export const method = {
  en: {
    test: 'Reproduce the estimates',
    intro: 'Download a WAV, choose it in the analyzer and start analysis. Or run sample A, then add sample B. Each clip is 16 seconds of synthesized mono audio at 22,050 Hz. You may reuse these original clips for testing.',
    rows: [
      ['120 BPM · C major', 'C, E and G pulse every 0.5 seconds. The result was 120 BPM and C major (8B). The tempo error was 0 BPM. Try 60 BPM to hear every other beat.'],
      ['60 BPM · A minor', 'A, C and E pulse once per second. The result was 60 BPM and A minor (8A), also 0 BPM off. Double the click rate and compare it with A.'],
      ['120 → 90 BPM · A minor', 'The beat slows at 8 seconds. The result was 120 BPM and A minor. That fits the first half but runs 30 BPM fast in the second. Listen for the clicks drifting.'],
    ],
    download: 'Download WAV',
    try: 'Open the free BPM and key finder',
    limits: 'What the numbers mean',
    window: 'The analyzer checks up to 16 seconds. For longer files it starts 40% of the way through the available start times. A 96-second song is checked from 32 to 48 seconds. Energy changes suggest a repeating beat between 60 and 190 BPM, with a preference for counts near 105. Both the overall pulse and sharper attacks contribute. We check repetition across up to four beats. We smooth the volume over 100 ms. We ignore bands that vary by 2% or less of their peak. A beat needs normalized onset autocorrelation of at least 0.15. This can miss a quiet beat behind a loud chord. The readout rounds to whole BPM. Changing the click rate leaves the recording untouched.',
    key: 'We emphasize peaks above neighboring semitones and balance pitch energy across up to 48 windows of 375 ms, then compare four octaves with 24 major and minor profiles. If the two strongest correlations differ by less than 0.10, the bass adds up to 25% of the score based on the tonic and fifth. Nearly uniform pitch energy (coefficient of variation below 0.12), a weak match (score below 0.45) or a gap below 0.04 between the top two scores returns an unclear key. These thresholds are heuristics. For shorter clips the pulse and pitch contrast thresholds (0.15 and 0.12) scale by the square root of 16 divided by seconds, doubling at 4 seconds. A sustained chord can have a clear key without a beat. Conversely, repeated noise bursts can mark a beat without a key. A major key and its relative minor share a scale but have different tonal centers. The 8B and 8A labels are Camelot codes for C major and A minor.',
    pair: 'B minus A compares the two primary BPM estimates. A negative number means B is slower. A factor appears for an exact two-to-one ratio. Play both passages separately to check the transition. The tool does not synchronize them. These three controlled examples illustrate the method and cannot predict accuracy on a music library.'
  },
  zh: {
    test: '复现测量结果',
    intro: '下载 WAV 后在分析工具中选择文件并开始分析，也可先分析示例 A，再添加示例 B。每段都是我们合成的 16 秒单声道音频，采样率为 22,050 Hz，可重复用于测试。',
    rows: [
      ['120 BPM · C 大调', '每 0.5 秒奏响 C、E、G。结果为 120 BPM、C 大调（8B），速度误差 0 BPM。试试 60 BPM，听一下隔一拍响一次的效果。'],
      ['60 BPM · A 小调', '每秒奏响 A、C、E。结果为 60 BPM、A 小调（8A），速度误差 0 BPM。将节拍器加倍，再与 A 对比。'],
      ['120 → 90 BPM · A 小调', '第 8 秒开始变慢，结果为 120 BPM、A 小调。前半段吻合，后半段快了 30 BPM。留意节拍器从何时开始偏离。'],
    ],
    download: '下载 WAV',try: '打开免费 BPM 和调性检测',limits: '怎样理解读数',
    window: '最多分析 16 秒。较长曲目取可选起点范围的 40% 处，例如 96 秒曲目取第 32 至 48 秒。算法从音量变化中寻找 60 至 190 BPM 的重复节拍，偏向 105 BPM 附近，按整数显示。综合全频和高频的起音，最多跨四拍核对周期。对音量做 100 毫秒平滑，忽略起伏不超过峰值 2% 的频带。起音的归一化自相关至少要达到 0.15 才报告速度。响亮和弦下的微弱节拍可能被漏掉。切换节拍器不会改变原曲速度。',
    key: '取最多 48 个 375 毫秒的时间窗，突出比相邻半音强的音高，分别归一化后将四个八度的音高能量与 24 个大小调模板比较。前两名的相关性差距小于 0.10 时，用低音区的主音和五度音辅助判断，权重最多 25%。各音级的能量过于均匀（变异系数小于 0.12）、最高分小于 0.45 或前两名差值小于 0.04 时，显示调性不明。这些阈值是经验值。短片段的节拍和音级对比度阈值（0.15 和 0.12）乘以 16 除以秒数后的平方根，4 秒时翻倍。持续和弦可能有调无拍，规律的噪声脉冲也可能有拍无调。关系大小调音阶用音相同，主音不同。8B 和 8A 分别是 C 大调与 A 小调的 Camelot 编码。',
    pair: '用 B 的主估算 BPM 减去 A，负数表示 B 更慢。两者正好相差一倍时才给出倍半速关系。请分别试听两段检查过渡，工具不会同步混音。这三段受控样本仅演示原理，不能代表真实曲库准确率。'
  },
};
