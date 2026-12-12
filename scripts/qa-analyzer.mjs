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

import { exercise } from '../lib/practice.ts';
import { compare, notation } from '../lib/studio.ts';
import { readFileSync } from 'node:fs';
import worker from '../worker.mjs';
const majorWheel = ['B','F♯','C♯','A♭','E♭','B♭','F','C','G','D','A','E'];
const minorWheel = ['A♭','E♭','B♭','F','C','G','D','A','E','B','F♯','C♯'];
const keys = [...majorWheel.map(note=>note+' major'),...minorWheel.map(note=>note+' minor')];
for(const [i,key] of keys.entries()) {
  assert.equal(notation(key),String(i%12+1)+(i<12?'B':'A'));
  for(const [j,other] of keys.entries()){
    assert.equal(compare({key},{key:other}).relation,i===j?'same':i%12===j%12?'relative':'different');
  }
}
assert.equal(compare({key:'C major',bpm:120},{key:'Key unclear',bpm:0}).relation,'unknown');
assert.equal(compare({key:'C major',bpm:120},{key:'Key unclear',bpm:0}).delta,null);
const measures = [synthesizeSampleWav(),exercise(),exercise(true)].map((bytes,i)=>{
  const path = 'public/practice/'+['a','b','change'][i]+'.wav';
  // Differences of one quantization step are possible across math libraries.
  const stored = readFileSync(path);
  const clip = measureAudio(parsePcmWav(stored.buffer.slice(stored.byteOffset,stored.byteOffset+stored.length)));
  const local = measureAudio(parsePcmWav(bytes));
  assert.deepEqual([clip.bpm,clip.key],[local.bpm,local.key]);
  assert.equal(clip.bpm,[120,60,120][i]);
  assert.equal(clip.key,i===0?'C major':'A minor');
  return clip;
});
assert.deepEqual(compare(measures[0],measures[1]),{relation:'relative',delta:-60,factor:'× 2'});
assert.deepEqual(compare(measures[1],measures[0]),{relation:'relative',delta:60,factor:'÷ 2'});
assert.equal(compare(measures[1],{...measures[0],bpm:119}).factor,null);
assert.equal(measureAudio(fixture(125,['C','E','G'],'pluck')).alternateBpm,62.5);
const tone=Float32Array.from({length:64000},(_,i)=>Math.sin(2*Math.PI*440*i/8000)*.1);
const unpitched=measureAudio({sampleRate:8000,length:tone.length,duration:8,channels:[tone]});
assert.equal(unpitched.key,'Key unclear');
assert.equal(unpitched.bpm,0);
for(const protocol of ['http','https']) {
  const redirected=await worker.fetch(new Request(protocol+'://www.tunebpmkey.com/about/?a=1'),{});
  assert.equal(redirected.status,301);
  assert.equal(redirected.headers.get('Location'),'https://tunebpmkey.com/about/?a=1');
}
console.log('24 keys / 576 ordered pairs, ambiguous tone, tempo change, alternate precision and www redirects passed.');

// Independent tonal and rhythmic controls, all generated from oscillators
// or seeded broadband noise. A clear key does not imply a measurable beat.
function control(notes, type, tempo = 120, rate = 22050, seconds = 16) {
  let seed = 1729;
  const channel = Float32Array.from({length:rate * seconds}, (_,i) => {
    const t = i / rate;
    const phase = t % (60 / tempo);
    const chord = notes.reduce((sum,midi) =>
      sum + .12 * Math.sin(2 * Math.PI * 440 * 2 ** ((midi - 69) / 12) * t), 0);
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const noise = (seed / 2 ** 32 - .5) * .7;
    if (type === 'noise') return noise;
    if (type === 'click') return noise * Math.exp(-32 * phase);
    if (type === 'weak') return chord + .1 * Math.sin(2 * Math.PI * 68 * phase) * Math.exp(-32 * phase);
    return chord;
  });
  const result = measureAudio({sampleRate:rate,duration:seconds,length:channel.length,channels:[channel]});
  return [result.bpm,result.key];
}

for (const [notes,key] of [
  [[60,64,67],'C major'],[[64,67,71],'E minor'],[[65,69,72],'F major'],
  [[59,62,66],'B minor'],[[48,52,55],'C major'],[[69],'Key unclear'],
]) assert.deepEqual(control(notes,'flat'),[0,key]);
for (const rate of [8000,22050,44100,48000]) {
  assert.deepEqual(control([],'noise',120,rate),[0,'Key unclear']);
  assert.deepEqual(control([],'click',140,rate),[140,'Key unclear']);
}
for (const tempo of [72,120,128]) {
  const [bpm,key] = control([60,64,67],'weak',tempo);
  assert.ok(Math.abs(bpm-tempo)<=2);
  assert.equal(key,'C major');
  console.log('Weak kick over C major',tempo,'→',bpm);
}
assert.deepEqual(control([],'click',120,44100,4),[120,'Key unclear']);
console.log('Sustained triads, sine, noise, pulse-only, weak beat and 4s controls passed.');
const names=['C','C♯','D','E♭','E','F','F♯','G','A♭','A','B♭','B'];
for (let tonic=0; tonic<12; tonic++) {
  const root=60+tonic;
  for (const third of [3,4]) {
    const chord=[root,root+third,root+7];
    assert.deepEqual(control(chord,'flat',120,22050,8),[0,names[tonic]+(third===4?' major':' minor')]);
  }
}
for (const rate of [8000,22050,44100,48000]) {
  assert.deepEqual(control([],'noise',120,rate,4),[0,'Key unclear']);
  for (const tempo of [60,180])
    assert.deepEqual(control([],'click',tempo,rate,4),[tempo,'Key unclear']);
}
console.log('24 unmetered triads and 4s noise / slow / fast pulses across four sample rates passed.');
import { keyCheck } from '../lib/studio.ts';
assert.equal(keyCheck('Key unclear'), null);
for (const [i,key] of keys.entries()) {
  const [first,relative] = keyCheck(key);
  assert.equal(first.key,key);
  assert.equal(relative.key,keys[(i+12)%24]);
  for (const chord of [first,relative]) {
    const [root,third,fifth]=chord.notes;
    assert.equal(names[root%12],chord.key.split(' ')[0]);
    assert.equal(third-root,chord.key.endsWith('major')?4:3);
    assert.equal(fifth-root,7);
  }
}
console.log('All 24 tonic triads, relative roots, intervals and directions passed.');
