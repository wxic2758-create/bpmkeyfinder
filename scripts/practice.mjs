import { mkdirSync, writeFileSync } from 'node:fs';
import { synthesizeSampleWav, measureAudio, parsePcmWav } from '../lib/audio-analyzer.ts';
import { exercise } from '../lib/practice.ts';
mkdirSync('public/practice', { recursive: true });
for (const [id, pcm] of [['a', synthesizeSampleWav()], ['b', exercise()], ['change', exercise(true)]]) {
  writeFileSync('public/practice/' + id + '.wav', new Uint8Array(pcm));
  console.log(id, measureAudio(parsePcmWav(pcm)));
}
