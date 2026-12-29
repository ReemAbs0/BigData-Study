// Review candidate image matches; OCR scores are suggestions, not proof of equivalence.
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const stop = new Set('the and for with that this from which what when have are has into using can one not you your each will how its all'.split(' '));
const words = s => new Set((String(s).toLowerCase().match(/[a-z0-9]+/g) || []).filter(w => w.length > 2 && !stop.has(w)));
const docs = [];
for (const f of fs.readdirSync(path.join(root, 'analysis/extracted-text'))) {
  const id = parseInt(f, 10);
  if (!fs.existsSync(path.join(root, 'assets/questions', String(id).padStart(3, '0') + '.jpg'))) continue;
  const text = fs.readFileSync(path.join(root, 'analysis/extracted-text', f), 'utf8').split('AR OCR')[0];
  docs.push({ id, words: words(text) });
}
const freq = new Map();
for (const d of docs) for (const w of d.words) freq.set(w, (freq.get(w) || 0) + 1);
const qs = require(path.join(root, 'data/questions.json'));
for (const q of qs) {
  const ws = words(q.text);
  const ranks = docs.map(d => ({ id: d.id, score: [...ws].reduce((s, w) =>
    s + (d.words.has(w) ? Math.log(1 + docs.length / (freq.get(w) || 1)) : 0), 0) }))
    .sort((a, b) => b.score - a.score);
  console.log(q.id, 'current', q.src[0], 'candidates', ranks.slice(0, 4).map(r => r.id + ':' + Math.round(r.score)).join(' '));
}
