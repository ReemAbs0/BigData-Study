const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');
const context = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(root, 'data/bundle.js'), 'utf8'), context);
const d = context.window.STUDY_DATA;
const unique = (items, label) => assert.equal(new Set(items).size, items.length, 'Duplicate ' + label);
const topics = d.chapters.flatMap(c => c.topics.map(t => ({ ...t, chapter: c.id })));
unique(d.chapters.map(c => c.id), 'chapter');
unique(topics.map(t => t.id), 'topic');
unique(d.questions.map(q => q.id), 'question');
for (const t of topics) {
  for (const field of ['title', 'lead', 'why', 'example', 'exam', 'mistake', 'summary'])
    assert.ok(t[field], t.id + ': missing ' + field);
  assert.ok(t.steps.length && t.detail.length && t.termDefinitions.length && t.checks.length, t.id);
  for (const [, definition] of t.termDefinitions) assert.ok(!definition.startsWith('راجع شرح'), t.id);
}
for (const q of d.questions) {
  assert.ok(topics.some(t => t.id === q.topic && t.chapter === q.chapter), q.id);
  assert.ok(q.text && q.why && q.answer !== undefined, q.id);
  if (q.type === 'mcq') assert.ok(Number.isInteger(q.answer) && q.options[q.answer], q.id);
  for (const id of q.src || []) assert.ok(d.sources[id], q.id + ': source ' + id);
}
for (const s of Object.values(d.sources)) for (const file of [s.image, s.preview].filter(Boolean))
  assert.ok(fs.existsSync(path.join(root, file)), 'Missing asset: ' + file);
const imageSources = Object.values(d.sources).filter(s => s.image);
const cited = new Set(d.questions.filter(q => q.origin === 'past').flatMap(q => q.src || []));
assert.ok(imageSources.every(s => cited.has(s.id)), 'Unlinked question image');
console.log('Data validated:', d.chapters.length, 'chapters,', topics.length, 'topics,',
  d.questions.filter(q => q.origin === 'past').length, 'source questions,',
  d.questions.filter(q => q.origin === 'practice').length, 'practice questions,', imageSources.length, 'images.');
