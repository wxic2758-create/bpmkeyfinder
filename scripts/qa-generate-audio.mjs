// Non-sensitive deterministic audio fixtures for local analyzer QA.
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const out = process.argv[2] || '/tmp/tunebpmkey-fixtures';
await mkdir(out, { recursive: true });
const hz = { C: 261.626, Cs: 277.183, D: 293.665, E: 329.628, F: 349.228, Fs: 369.994, G: 391.995, A: 440, B: 493.883 };

function wav({ bpm = 120, notes = ['C','E','G'], timbre = 'pluck', duration = 16, sampleRate = 22050, silent = false }) {
  const count = Math.round(duration * sampleRate);
  const data = Buffer.alloc(44 + count * 2);
  data.write('RIFF',0); data.writeUInt32LE(data.length-8,4); data.write('WAVEfmt ',8);
  data.writeUInt32LE(16,16); data.writeUInt16LE(1,20); data.writeUInt16LE(1,22);
  data.writeUInt32LE(sampleRate,24); data.writeUInt32LE(sampleRate*2,28);
  data.writeUInt16LE(2,32); data.writeUInt16LE(16,34);
  data.write('data',36); data.writeUInt32LE(count*2,40);
  const beat = 60/bpm;
  for (let i=0;i<count;i++) {
    const t=i/sampleRate, phase=t%beat;
    const kick = Math.sin(2*Math.PI*68*phase)*Math.exp(-phase*32)*.55;
    let pitched=0;
    for (const note of notes) {
      const f=hz[note];
      const tone=Math.sin(2*Math.PI*f*t)+(timbre==='bright'?.23*Math.sin(4*Math.PI*f*t):0);
      pitched += tone*.105*(timbre==='pluck'?Math.exp(-phase*6):.8);
    }
    const sample=silent?0:Math.max(-.99,Math.min(.99,kick+pitched));
    data.writeInt16LE(Math.round(sample*32767),44+i*2);
  }
  return data;
}
const cases = [
 ['60-a-minor-pluck.wav',{bpm:60,notes:['A','C','E'],timbre:'pluck'}],
 ['75-d-major-bright.wav',{bpm:75,notes:['D','Fs','A'],timbre:'bright'}],
 ['90-d-minor-bright.wav',{bpm:90,notes:['D','F','A'],timbre:'bright'}],
 ['120-c-major-pluck.wav',{bpm:120,notes:['C','E','G'],timbre:'pluck'}],
 ['150-d-minor-bright.wav',{bpm:150,notes:['D','F','A'],timbre:'bright'}],
 ['180-a-minor-pluck.wav',{bpm:180,notes:['A','C','E'],timbre:'pluck'}],
 ['silent.wav',{duration:8,silent:true}],
 ['short.wav',{duration:2}],
 ['long.wav',{duration:601,sampleRate:8000}],
];
for (const [name, settings] of cases) await writeFile(join(out,name),wav(settings));
await writeFile(join(out,'invalid.mp3'),'This is not playable audio.');
await writeFile(join(out,'too-large.wav'),Buffer.alloc(25_000_001));
console.log(`Created ${cases.length+2} fixtures in ${out}`);
