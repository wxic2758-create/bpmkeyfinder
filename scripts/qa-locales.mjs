// Runtime localization structure check. English fallback is never counted as coverage.
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const root = new URL('../', import.meta.url).pathname;
const sourceText = readFileSync(join(root,'lib/home-i18n.tsx'),'utf8');
const list = sourceText.match(/export const LOCALES = \[([^\]]+)\]/)?.[1];
if (!list) throw new Error('LOCALES list missing');
const codes = [...list.matchAll(/'([^']+)'/g)].map((match) => match[1]);
const files = readdirSync(join(root,'locales')).filter((name) => name.endsWith('.json')).map((name) => name.slice(0,-5));
const failures=[];
if (codes.length!==36 || new Set(codes).size!==36) failures.push(`Expected 36 unique locales, got ${codes.length}`);
for (const code of [...new Set([...codes,...files])]) if (!codes.includes(code) || !files.includes(code)) failures.push(`Locale mismatch: ${code}`);
function parse(code) {
  const raw=readFileSync(join(root,'locales',`${code}.json`),'utf8');
  const declared=[...raw.matchAll(/^  "([^"\n]+)":/gm)].map((m)=>m[1]);
  if (declared.length!==new Set(declared).size) failures.push(`${code}: duplicate keys`);
  return JSON.parse(raw);
}
const en=parse('en');
for (const code of codes) {
  const dictionary=parse(code);
  const missing=Object.keys(en).filter((key)=>!Object.hasOwn(dictionary,key));
  const extra=Object.keys(dictionary).filter((key)=>!Object.hasOwn(en,key));
  if (missing.length || extra.length) failures.push(`${code}: missing ${missing.join(',')} extra ${extra.join(',')}`);
  for (const key of Object.keys(en)) {
    const value=dictionary[key];
    if (typeof value!=='string' || !value.trim()) {failures.push(`${code}.${key}: empty`);continue;}
    const slots=(s)=>[...s.matchAll(/\{([A-Za-z]+)\}/g)].map((m)=>m[1]).sort().join(',');
    if (slots(value)!==slots(en[key])) failures.push(`${code}.${key}: placeholder mismatch`);
    if (/ZXQ|\{[^{}]*\{|\}\}/.test(value)) failures.push(`${code}.${key}: translation artifact`);
  }
}
for (const [a,b] of [['es-ES','es-MX'],['fr-FR','fr-CA'],['pt-BR','pt-PT'],['zh-CN','zh-TW']]) {
  const x=parse(a),y=parse(b);const differences=Object.keys(en).filter((key)=>x[key]!==y[key]).length;
  if (!differences) failures.push(`${a}/${b}: region variants identical`);
  else console.log(`${a}/${b}: ${differences} distinct strings`);
}
if (failures.length) {console.error(failures.join('\n'));process.exit(1);}
console.log(`${codes.length} locales × ${Object.keys(en).length} nonempty keys, placeholders and region variants verified.`);
