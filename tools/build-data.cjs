// Build a file:// compatible data bundle from the editable course JSON and source inventory.
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const at = (...parts) => path.join(root, ...parts);
const read = file => fs.readFileSync(at(file), 'utf8').replace(/^\uFEFF/, '');
const json = file => JSON.parse(read(file));
function csv(text) {
  const rows = []; let row = [], field = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '"') {
      if (quoted && text[i + 1] === '"') { field += '"'; i++; }
      else quoted = !quoted;
    } else if (!quoted && c === ',') { row.push(field); field = ''; }
    else if (!quoted && c === '\n') {
      row.push(field.replace(/\r$/, '')); rows.push(row); row = []; field = '';
    } else field += c;
  }
  if (field || row.length) { row.push(field.replace(/\r$/, '')); rows.push(row); }
  const headers = rows.shift();
  return rows.filter(r => r.some(Boolean)).map(r => Object.fromEntries(headers.map((h, i) => [h, r[i] || ''])));
}
const chapters = fs.readdirSync(at('data/chapters')).filter(n => n.endsWith('.json')).sort()
  .map(n => json('data/chapters/' + n));
const additions = json('data/additional-topics.json');
for (const c of chapters) c.topics.push(...(additions[c.id] || []));
const dives = Object.assign({}, ...fs.readdirSync(at('data/deep-dives')).filter(n => n.endsWith('.json'))
  .sort().map(n => json('data/deep-dives/' + n)));
const glossary = json('data/glossary.json');
const examples = json('data/examples.json');
for (const c of chapters) for (const t of c.topics) {
  if (!dives[t.id] && !t.detail) throw Error('Missing detailed explanation: ' + t.id);
  t.detail ||= dives[t.id];
  if (examples[t.id]) t.codeExample = examples[t.id];
  t.termDefinitions = (t.terms || []).map(term => [term, glossary[term] || 'راجع شرح المصطلح في هذا الموضوع.']);
}
const variants = json('data/source-variants.json');
const past = [...json('data/questions.json'), ...json('data/supplemental-questions.json'), ...json('data/more-questions.json')]
  .map(q => ({ ...q, src: [...new Set([...(q.src || []), ...(variants[q.id] || [])])], origin: 'past' }));
for (const group of json('data/repeat-groups.json')) for (const id of group) {
  const q = past.find(x => x.id === id);
  if (q) q.related = group.filter(x => x !== id);
}
const practice = json('data/practice.json').map((q, i) => ({
  ...q, id: 'g' + String(i + 1).padStart(3, '0'), origin: 'practice',
  difficulty: q.type === 'calc' ? 'medium' : 'basic'
}));
const topics = new Map(chapters.flatMap(c => c.topics.map(t => [t.id, { ...t, chapter: c.id }])));
const checks = [...topics.values()].flatMap(t => (t.checks || []).map(([text, answer], i) => ({
  id: 'check-' + t.id + '-' + i, chapter: t.chapter, topic: t.id, type: 'short',
  origin: 'practice', difficulty: 'basic', text, answer, why: t.summary
})));
const definitions = [...topics.values()].flatMap(t => (t.termDefinitions || []).map(([term, answer], i) => ({
  id: 'define-' + t.id + '-' + i, chapter: t.chapter, topic: t.id, type: 'define',
  origin: 'practice', difficulty: 'basic', text: 'عرّف ' + term + '.', answer, why: t.summary
})));
const comparisons = [...topics.values()].filter(t => t.compare).map(t => ({
  id: 'compare-' + t.id, chapter: t.chapter, topic: t.id, type: 'compare', origin: 'practice',
  difficulty: 'medium', text: 'قارن بين المفاهيم الواردة في موضوع «' + t.title + '».',
  answer: t.compare.rows.map(r => r.join(' · ')).join('\n'), why: t.summary
}));
const extra = [...checks, ...definitions, ...comparisons];
const sources = {};
for (const r of csv(read('analysis/inventory.csv'))) {
  sources[r.id] = { id: Number(r.id), name: r.source, kind: r.kind, text: r.text_file || '' };
}
for (const r of csv(read('analysis/nested-inventory.csv'))) {
  if (!r.text_file) continue;
  const n = parseInt(r.text_file, 10), id = n < 500 ? 500 + n : n;
  sources[id] = { id, name: r.source, kind: r.kind, text: 'nested/' + r.text_file };
}
const imageDir = at('assets/questions');
fs.mkdirSync(imageDir, { recursive: true });
const imageFiles = fs.readdirSync(at('analysis/.work'));
for (const file of imageFiles) {
  const match = file.match(/^(\d{3})-.*\.(jpg|jpeg|png)$/i);
  if (!match) continue;
  const id = Number(match[1]), source = sources[id];
  if (!source) continue;
  const target = String(id).padStart(3, '0') + '.' + match[2].toLowerCase();
  fs.copyFileSync(at('analysis/.work', file), path.join(imageDir, target));
  source.image = 'assets/questions/' + target;
}
// Copy only referenced extracted texts for local source inspection.
const referenced = new Set(chapters.flatMap(c => c.sources || []));
for (const c of chapters) for (const t of c.topics) for (const id of t.sources || []) referenced.add(id);
for (const q of past) for (const id of q.src || []) referenced.add(id);
fs.mkdirSync(at('assets/text'), { recursive: true });
for (const id of referenced) {
  const source = sources[id];
  if (!source || source.image || !source.text) continue;
  const original = source.text.startsWith('nested/')
    ? at('analysis/nested-text', source.text.slice(7))
    : at('analysis/extracted-text', source.text);
  if (!fs.existsSync(original)) continue;
  const target = id + '.txt';
  fs.copyFileSync(original, at('assets/text', target));
  source.preview = 'assets/text/' + target;
}
const errors = [];
for (const c of chapters) {
  for (const id of c.sources || []) if (!sources[id]) errors.push('Unknown chapter source ' + id);
  for (const t of c.topics) for (const id of t.sources || []) if (!sources[id]) errors.push('Unknown topic source ' + id);
}
for (const q of [...past, ...practice, ...extra]) {
  const t = topics.get(q.topic);
  if (!t || t.chapter !== q.chapter) errors.push('Invalid topic: ' + q.id + ' ' + q.topic);
  if (q.type === 'mcq' && (!q.options || !Number.isInteger(q.answer) || !q.options[q.answer]))
    errors.push('Invalid choice: ' + q.id);
  for (const id of q.src || []) if (!sources[id]) errors.push('Unknown source: ' + q.id + ' ' + id);
}
if (errors.length) throw Error(errors.join('\n'));
const bundle = { chapters, questions: [...past, ...practice, ...extra], sources };
fs.writeFileSync(at('data/bundle.js'), 'window.STUDY_DATA = ' + JSON.stringify(bundle) + ';\n', 'utf8');
console.log('Chapters:', chapters.length, 'Topics:', topics.size, 'Past:', past.length,
  'Practice:', practice.length + extra.length, 'Images:', Object.values(sources).filter(s => s.image).length);
