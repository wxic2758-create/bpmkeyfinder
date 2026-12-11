// Deterministic cross-tempo / cross-key regression samples, independent of the
// built-in C-major demo. Run with Node 22+ type stripping enabled.
import assert from 'node:assert/strict';
import { measureAudio, parsePcmWav, synthesizeSampleWav } from '../lib/audio-analyzer.ts';

const sampleRate=22050, seconds=16;
const hz={C:261.626,D:293.665,E:329.628,F:349.228,Fs:369.994,G:391.995,A:440};
function fixture(bpm, notes, timbre) {
  const samples=new Float32Array(sampleRate*seconds), beat=60/bpm;
  for (let i=0;i<samples.length;i++) {
    const time=i/sampleRate, phase=time%beat;
    let signal=Math.sin(2*Math.PI*68*phase)*Math.exp(-phase*32)*.55;
    for (const note of notes) {
      const f=hz[note];
      signal+=(Math.sin(2*Math.PI*f*time)+(timbre==='bright'?.23*Math.sin(4*Math.PI*f*time):0))*.105*(timbre==='pluck'?Math.exp(-phase*6):.8);
    }
    samples[i]=Math.max(-.99,Math.min(.99,signal));
  }
  return {sampleRate,length:samples.length,duration:seconds,channels:[samples]};
}
const cases=[
  [60,['A','C','E'],'pluck','A minor'],
  [75,['D','Fs','A'],'bright','D major'],
  [90,['D','F','A'],'bright','D minor'],
  [120,['C','E','G'],'pluck','C major'],
  [150,['D','F','A'],'bright','D minor'],
  [180,['A','C','E'],'pluck','A minor'],
];
for (const [bpm,notes,timbre,key] of cases) {
  const actual=measureAudio(fixture(bpm,notes,timbre));
  assert.ok(Math.abs(actual.bpm-bpm)<=2,`${bpm} BPM measured as ${actual.bpm}`);
  assert.equal(actual.key,key,`${bpm} BPM key`);
  console.log(`${bpm} BPM / ${key}: measured ${actual.bpm} BPM / ${actual.key}`);
}
const sample=parsePcmWav(synthesizeSampleWav());
assert.ok(sample);
assert.equal(measureAudio(sample).bpm,120);
assert.throws(()=>measureAudio({sampleRate,length:sampleRate*8,duration:8,channels:[new Float32Array(sampleRate*8)]}),/silent/);
console.log('Built-in sample and silence checks passed.');
