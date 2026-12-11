import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const codes = ['en','ar','ca','cs','da','de','el','es-ES','es-MX','fi','fr-FR','fr-CA','he','hi','hr','hu','id','it','ja','ko','ms','nl','no','pl','pt-BR','pt-PT','ro','ru','sk','sv','th','tr','uk','vi','zh-CN','zh-TW'];
const read = path => JSON.parse(readFileSync(path, 'utf8'));
const source = read('locales/pages/en.json');
const keys = Object.keys(source);
if (keys.length !== new Set(keys).size) throw new Error('Duplicate page keys');
for (const route of ['pricing','about','contact','privacy','cookies','terms','refund']) {
  const content = read(`content/${route}.json`);
  const expected = {};
  for (const field of ['title','description','h1','heroText','eyebrow']) if (content[field]) expected[`${route}.${field}`] = content[field];
  content.ctas.forEach((cta, i) => { expected[`${route}.ctas.${i}.label`] = cta.label; });
  content.sections.forEach((section, i) => {
    for (const field of ['title','body']) if (section[field]) expected[`${route}.sections.${i}.${field}`] = section[field];
    section.items?.forEach((item, j) => {
      for (const field of ['title','body']) if (item[field]) expected[`${route}.sections.${i}.items.${j}.${field}`] = item[field];
    });
  });
  content.faq?.forEach((entry, i) => {
    for (const field of ['question','answer']) expected[`${route}.faq.${i}.${field}`] = entry[field];
  });
  for (const [key, value] of Object.entries(expected)) if (source[key] !== value) throw new Error(`English page resource stale: ${key}`);
}
for (const code of codes) {
  const path = join('locales', 'pages', `${code}.json`);
  const raw = readFileSync(path, 'utf8');
  const dictionary = JSON.parse(raw);
  if (Object.keys(dictionary).length !== keys.length || Object.keys(dictionary).some(key => !keys.includes(key))) throw new Error(`${code}: page key mismatch`);
  for (const key of keys) {
    const value = dictionary[key];
    if (typeof value !== 'string' || !value.trim()) throw new Error(`${code}: ${key} empty`);
    if (/ZXQ[A-Z]+ZXQ/i.test(value)) throw new Error(`${code}: ${key} translation marker`);
    if (source[key].includes('TuneBPMKey') && !value.includes('TuneBPMKey')) throw new Error(`${code}: ${key} brand changed`);
    const urls = text => [...text.matchAll(/\]\((\/[^)]+)\)/g)].map(match => match[1]);
    if (JSON.stringify(urls(value)) !== JSON.stringify(urls(source[key]))) throw new Error(`${code}: ${key} link changed`);
    if (source[key].includes('tunebpmkey-language') && !value.includes('tunebpmkey-language')) throw new Error(`${code}: ${key} storage key changed`);
    if (source[key].includes('task_start') && !['task_start','readable_file','task_complete','check_play'].every(event => value.includes(event))) throw new Error(`${code}: ${key} event changed`);
  }
}
console.log(`${codes.length} locales × ${keys.length} page/form strings: coverage, links, identifiers and brands verified.`);
