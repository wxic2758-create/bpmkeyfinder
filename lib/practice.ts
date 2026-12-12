// Original oscillator exercises. The public WAVs and deck B use the same PCM.
export function exercise(changeTempo = false) {
  const rate = 22050, n = rate * 16;
  const bytes = new ArrayBuffer(44 + 2 * n);
  const view = new DataView(bytes);
  function tag(pos: number, label: string) {
    for (let i = 0; i < label.length; i++) view.setUint8(pos + i, label.charCodeAt(i));
  }
  tag(0, 'RIFF'); tag(8, 'WAVEfmt '); tag(36, 'data');
  for (const [pos, value] of [[4, 36 + 2 * n], [16, 16], [24, rate], [28, 2 * rate], [40, 2 * n]])
    view.setUint32(pos, value, true);
  for (const [pos, value] of [[20, 1], [22, 1], [32, 2], [34, 16]]) view.setUint16(pos, value, true);
  for (let i = 0; i < n; i++) {
    const t = i / rate, tau = Math.PI * 2;
    const phase = !changeTempo ? t % 1 : t < 8 ? t % .5 : (t - 8) % (2 / 3);
    const kick = .55 * Math.sin(tau * 68 * phase) * Math.exp(-phase * 32);
    const chord = Math.sin(tau * 440 * t) + Math.sin(tau * 261.626 * t) + Math.sin(tau * 329.628 * t);
    view.setInt16(44 + i * 2, Math.round((kick + .105 * chord * Math.exp(-phase * 6)) * 32767), true);
  }
  return bytes;
}
