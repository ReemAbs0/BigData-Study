/* Local-first study interface. Course data is built from the JSON files in data/. */
(() => {
  'use strict';
  const D = window.STUDY_DATA;
  const main = document.getElementById('main-content');
  if (!D) { main.textContent = 'تعذر تحميل بيانات المساق.'; return; }
  const $ = id => document.getElementById(id);
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[c]);
  const norm = s => String(s ?? '').toLowerCase().normalize('NFKD')
    .replace(/[\u064b-\u065f\u0670\u0640]/g, '').replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').trim();
  const num = n => new Intl.NumberFormat('ar').format(n);
  const paths = {
    grid: '<rect x="3" y="3" width="8" height="8" rx="2"/><rect x="13" y="3" width="8" height="8" rx="2"/><rect x="3" y="13" width="8" height="8" rx="2"/><rect x="13" y="13" width="8" height="8" rx="2"/>',
    book: '<path d="M12 6c-3-2-6-2-9-1v13c3-1 6-1 9 1 3-2 6-2 9-1V5c-3-1-6-1-9 1zM12 6v13"/>',
    list: '<path d="M9 6h12M9 12h12M9 18h12M3 6h2M3 12h2M3 18h2"/>',
    quiz: '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V2h6v2M8 10l1.5 1.5L12 9M8 16l1.5 1.5L12 15M14 10h2M14 16h2"/>',
    cards: '<rect x="7" y="5" width="14" height="15" rx="2"/><path d="M17 5V3H5a2 2 0 0 0-2 2v12h4M11 10h6M11 14h4"/>',
    bookmark: '<path d="M6 3h12v18l-6-4-6 4z"/>',
    review: '<path d="M3 12a9 9 0 1 1 3 7M3 12v-6m0 6h6"/><path d="M12 7v5l3 2"/>',
    search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>',
    moon: '<path d="M20 15.5A9 9 0 0 1 8.5 4a9 9 0 1 0 11.5 11.5z"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l2 2m10 10 2 2M19 5l-2 2M7 17l-2 2"/>',
    layers: '<path d="m12 3 9 5-9 5-9-5 9-5zM3 12l9 5 9-5M3 16l9 5 9-5"/>',
    chart: '<path d="M4 20h17M7 16v-5m5 5V5m5 11V8"/>',
    target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
    check: '<path d="m4 12 5 5L20 6"/>',
    arrow: '<path d="M19 12H5m6-6-6 6 6 6"/>',
    right: '<path d="M5 12h14m-6-6 6 6-6 6"/>',
    play: '<path d="m8 4 12 8-12 8z"/>',
    menu: '<path d="M3 6h18M3 12h18M3 18h18"/>',
    close: '<path d="m6 6 12 12M18 6 6 18"/>',
    database: '<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v7c0 4 16 4 16 0V5M4 12v6c0 4 16 4 16 0v-6"/>',
    code: '<path d="m8 6-6 6 6 6m8-12 6 6-6 6m-3-15-2 18"/>',
    file: '<path d="M6 2h8l5 5v15H6zM14 2v6h5M9 12h7M9 16h7"/>',
    flip: '<path d="M20 8a8 8 0 0 0-14-2L3 9m0-5v5h5M4 16a8 8 0 0 0 14 2l3-3m0 5v-5h-5"/>',
    note: '<path d="M5 3h14v18H5zM8 8h8M8 12h8M8 16h5"/>',
    spark: '<path d="m12 2 2.5 7.5L22 12l-7.5 2.5L12 22l-2.5-7.5L2 12l7.5-2.5z"/>'
  };
  const icon = name => '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">' + (paths[name] || paths.file) + '</svg>';
  const chapters = D.chapters;
  const topics = chapters.flatMap(c => c.topics.map(t => ({ ...t, chapter: c.id })));
  const chapter = id => chapters.find(c => c.id === id);
  const topic = id => topics.find(t => t.id === id);
  const question = id => D.questions.find(q => q.id === id);
  const past = D.questions.filter(q => q.origin === 'past');
  const typeNames = { mcq: 'اختيار من متعدد', tf: 'صح أو خطأ', short: 'إجابة قصيرة',
    explain: 'شرح ومناقشة', compare: 'مقارنة', define: 'تعريف', calc: 'مسألة حسابية', code: 'تطبيق برمجي' };
  const statusNames = { studying: 'قيد الدراسة', complete: 'مكتمل', review: 'يحتاج مراجعة' };
  const key = 'bigdata-study-v1';
  const fresh = () => ({ topics: {}, notes: {}, bookmarks: [], cards: {}, answers: {}, questionFlags: {}, results: [], recent: [], theme: 'light' });
  let state = fresh(), storageOK = true;
  try { state = { ...state, ...JSON.parse(localStorage.getItem(key) || '{}') }; } catch (_) { storageOK = false; }
  for (const name of ['topics', 'notes', 'cards', 'answers', 'questionFlags'])
    if (!state[name] || typeof state[name] !== 'object' || Array.isArray(state[name])) state[name] = {};
  for (const name of ['bookmarks', 'results', 'recent']) if (!Array.isArray(state[name])) state[name] = [];
  function save() {
    try { localStorage.setItem(key, JSON.stringify(state)); storageOK = true; } catch (_) { storageOK = false; }
    if (!storageOK) toast('تعذر الحفظ المحلي في هذا المتصفح.');
  }
  let toastTimer;
  function toast(message) {
    const el = $('toast'); el.textContent = message; el.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('show'), 2300);
  }
  function progress(list = topics) {
    const done = list.filter(t => state.topics[t.id] === 'complete').length;
    return { done, pct: list.length ? Math.round(100 * done / list.length) : 0 };
  }
  const bar = pct => '<div class="bar" role="progressbar" aria-valuenow="' + pct + '" aria-valuemin="0" aria-valuemax="100"><span style="width:' + pct + '%"></span></div>';
  const link = (route, text, cls = 'text-link', symbol = '') => '<a class="' + cls + '" href="#' + esc(route) + '">' + esc(text) + (symbol ? icon(symbol) : '') + '</a>';
  const action = (name, text, cls = 'btn btn-secondary', symbol = '', value = '') =>
    '<button type="button" class="' + cls + '" data-action="' + name + '" data-value="' + esc(value) + '">' + (symbol ? icon(symbol) : '') + esc(text) + '</button>';
  const tag = (text, cls = '') => '<span class="tag ' + cls + '">' + esc(text) + '</span>';
  const bookmark = id => action('bookmark', state.bookmarks.includes(id) ? 'إزالة الحفظ' : 'حفظ', 'btn btn-secondary', 'bookmark', id);
  const brandMark = '<svg viewBox="0 0 32 32" aria-hidden="true"><path d="m16 3 13 7-13 7L3 10z" fill="currentColor"/><path d="m3 15 13 7 13-7v4l-13 7L3 19zM3 22l13 7 13-7v3l-13 7L3 25z" fill="currentColor" opacity=".72"/></svg>';
  const nav = [
    ['dashboard', 'grid', 'الرئيسية'], ['course', 'book', 'شرح المادة'], ['bank', 'list', 'أسئلة السنوات'],
    ['quiz', 'quiz', 'التدريب والاختبارات'], ['cards', 'cards', 'البطاقات التعليمية'],
    ['saved', 'bookmark', 'المحفوظات'], ['review', 'review', 'المراجعة']
  ];
  let route = ['dashboard'];
  function shell() {
    const p = progress(), active = ({ chapter: 'course', topic: 'course', question: 'bank', source: 'bank' })[route[0]] || route[0];
    $('sidebar').innerHTML = '<button class="icon-btn sidebar-close" data-action="close-menu" aria-label="إغلاق القائمة">' +
      icon('close') + '</button><a href="#dashboard" class="brand"><span class="brand-mark">' + brandMark +
      '</span><span><strong>منصة البيانات</strong><small>Big Data Study</small></span></a>' +
      '<div><div class="nav-label">مساحة التعلّم</div><nav class="nav-group">' + nav.map(([id, i, label]) =>
        '<a class="nav-link ' + (active === id ? 'active' : '') + '" href="#' + id + '"' +
        (active === id ? ' aria-current="page"' : '') + '>' + icon(i) + esc(label) + '</a>').join('') +
      '</nav></div><div class="sidebar-bottom"><div class="side-progress-head"><span>تقدم المساق</span><span>' + num(p.pct) +
      '٪</span></div>' + bar(p.pct) + '<small>' + num(p.done) + ' من ' + num(topics.length) + ' موضوعاً مكتملًا</small></div>';
    const label = (nav.find(n => n[0] === active) || [0, 0, 'المساق'])[2];
    $('topbar').innerHTML = action('open-menu', '', 'icon-btn menu-toggle', 'menu') +
      '<div class="crumb"><span>مساحة التعلّم / </span>' + esc(label) + '</div><div class="top-actions">' +
      '<button class="search-trigger" data-action="search" aria-label="البحث"><span>' + icon('search') +
      '</span><span>ابحث في المساق</span><kbd>Ctrl K</kbd></button>' +
      '<button class="icon-btn" data-action="theme" aria-label="تغيير المظهر" title="تغيير المظهر">' +
      icon(state.theme === 'dark' ? 'sun' : 'moon') + '</button></div>';
    document.documentElement.dataset.theme = state.theme === 'dark' ? 'dark' : 'light';
    const menu = document.querySelector('.menu-toggle'); if (menu) menu.setAttribute('aria-label', 'فتح القائمة');
  }
  const heroArt = '<svg viewBox="0 0 390 260" preserveAspectRatio="xMidYMid meet" aria-hidden="true">' +
    '<defs><linearGradient id="tile" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#6edfc9"/><stop offset="1" stop-color="#248c94"/></linearGradient>' +
    '<linearGradient id="face" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#279c9b"/><stop offset="1" stop-color="#15556c"/></linearGradient></defs>' +
    '<g fill="none" stroke="#83dbd0" opacity=".26"><path d="M15 168 180 245 365 161M32 145l153 72 163-75M49 125l137 63 144-65"/>' +
    '<path d="M60 184v22m42 0v19m41 0v20m83-19v18m42-38v20m42-40v19"/></g>' +
    '<g stroke="#84e3d3" stroke-width="1.2" stroke-linejoin="round">' +
    '<path d="m67 145 112-55 127 59-113 58z" fill="url(#tile)"/><path d="m67 145 126 62 113-58v14l-113 59-126-62z" fill="url(#face)"/>' +
    '<path d="m67 111 112-55 127 59-113 58z" fill="url(#tile)"/><path d="m67 111 126 62 113-58v14l-113 59-126-62z" fill="url(#face)"/>' +
    '<path d="m67 77 112-55 127 59-113 58z" fill="url(#tile)"/><path d="m67 77 126 62 113-58v14l-113 59-126-62z" fill="url(#face)"/></g>' +
    '<g fill="none" stroke="#dcfff5" opacity=".65"><path d="m94 77 110 53m-84-66 110 53m-84-66 110 53m-84-66 110 53M96 91l109-54m-83 67 110-55m-84 67 110-54m-84 66 110-55"/></g>' +
    '<g fill="#b0f4df"><circle cx="40" cy="83" r="3"/><circle cx="328" cy="53" r="3"/><circle cx="339" cy="116" r="2"/><circle cx="48" cy="123" r="2"/></g>' +
    '<g stroke="#91e7da" opacity=".7" fill="none"><path d="M40 83V58l22-11M328 53V35l-19-9M339 116l19-9v-18"/></g></svg>';
  const chapterIcons = ['database', 'layers', 'code', 'grid', 'layers', 'list', 'database', 'target', 'search', 'chart', 'target', 'note', 'review', 'layers'];
  function chapterCard(c, i) {
    const list = topics.filter(t => t.chapter === c.id), p = progress(list);
    return '<a class="chapter-card" href="#chapter/' + c.id + '"><div class="chapter-top"><span class="chapter-icon ' +
      (i % 3 === 1 ? 'tone-blue' : i % 3 === 2 ? 'tone-gold' : '') + '">' + icon(chapterIcons[i]) +
      '</span><span class="chapter-num">CH ' + String(i + 1).padStart(2, '0') + '</span></div>' +
      '<div class="chapter-title ltr">' + esc(c.title) + '</div><p>' + esc(c.subtitle) + '</p>' +
      '<div class="chapter-foot"><div class="meta-line"><span>' + num(list.length) + ' موضوعات</span><span>' +
      (p.pct ? num(p.pct) + '٪' : 'لم يبدأ') + '</span></div>' + bar(p.pct) + '</div></a>';
  }
  function sectionHead(title, subtitle = '', extra = '') {
    return '<div class="section-head"><div><h2>' + esc(title) + '</h2>' + (subtitle ? '<p>' + esc(subtitle) + '</p>' : '') + '</div>' + extra + '</div>';
  }
  function intro(title, subtitle) {
    return '<div class="page-intro"><h1>' + esc(title) + '</h1><p>' + esc(subtitle) + '</p></div>';
  }
  function topicRow(t) {
    const s = state.topics[t.id];
    return '<a class="topic-row" href="#topic/' + t.id + '"><span class="stat-icon">' + icon('book') +
      '</span><div class="row-copy"><strong>' + esc(t.title) + '</strong><p><bdi>' + esc(chapter(t.chapter)?.title || '') +
      '</bdi></p></div>' + (s ? tag(statusNames[s] || '') : '') + icon('arrow') + '</a>';
  }
  function weakTopics() {
    const counts = {};
    for (const [id, a] of Object.entries(state.answers)) {
      const q = question(id); if (!q) continue;
      const entry = counts[q.topic] ||= { total: 0, wrong: 0 };
      entry.total++; if (!a.correct) entry.wrong++;
    }
    return Object.entries(counts).filter(([, c]) => c.wrong > 0).sort((a, b) =>
      b[1].wrong / b[1].total - a[1].wrong / a[1].total || b[1].wrong - a[1].wrong)
      .map(([id]) => topic(id)).filter(Boolean);
  }
  function dashboard() {
    const p = progress(), next = state.recent.map(topic).find(t => t && state.topics[t.id] !== 'complete') ||
      topics.find(t => state.topics[t.id] !== 'complete') || topics[0];
    const recent = state.recent.map(topic).filter(Boolean).slice(0, 3), weak = weakTopics().slice(0, 3);
    const saved = state.bookmarks.length;
    return '<section class="hero"><div class="hero-copy"><div class="hero-kicker">' + icon('spark') +
      ' مساحتك الشخصية للتعلّم</div><h1>أتقن Big Data خطوة بخطوة</h1><p>افهم مفاهيم المساق، وتدرّب على أسئلته، وتابع تقدمك في مكان واحد.</p>' +
      '<div class="hero-actions">' + link('topic/' + next.id, recent.length ? 'متابعة الدراسة' : 'ابدأ الدراسة', 'btn btn-primary', 'arrow') +
      link('course', 'استكشف الفصول', 'btn btn-secondary', 'book') + '</div></div><div class="hero-art">' + heroArt + '</div></section>' +
      '<div class="stats-grid">' + [
        ['layers', chapters.length, 'فصول المساق', ''], ['book', topics.length, 'موضوعات الشرح', 'tone-blue'],
        ['quiz', past.length, 'أسئلة من المصادر', 'tone-gold'], ['chart', p.pct, 'نسبة الإنجاز', '']
      ].map(([i, n, label, tone]) => '<div class="stat"><span class="stat-icon ' + tone + '">' + icon(i) +
        '</span><div><strong>' + num(n) + (label === 'نسبة الإنجاز' ? '٪' : '') + '</strong><small>' + label + '</small></div></div>').join('') + '</div>' +
      sectionHead('فصول المساق', 'اختر فصلاً لعرض موضوعاته وشرحها.', link('course', 'كل الفصول', 'text-link', 'arrow')) +
      '<div class="chapter-grid">' + chapters.slice(0, 6).map(chapterCard).join('') + '</div>' +
      sectionHead('متابعة التعلّم', 'نشاطك وتوصيات المراجعة تظهر هنا.') +
      '<div class="split-grid"><section class="panel"><h3>آخر الموضوعات</h3>' +
      (recent.length ? '<div class="topic-list">' + recent.map(topicRow).join('') + '</div>' : '<p class="empty">ستظهر الموضوعات التي تدرسها هنا.</p>') +
      '</section><section class="panel"><h3>موضوعات تحتاج تدريباً</h3>' +
      (weak.length ? '<div class="topic-list">' + weak.map(topicRow).join('') + '</div>' : '<p class="empty">بعد حل الأسئلة، سنعرض الموضوعات التي تحتاج إلى مراجعة.</p>') +
      '</section><section class="panel"><h3>المحفوظات</h3><p class="muted">' + num(saved) + ' عناصر محفوظة</p>' +
      savedItems().slice(0, 3).map(([kind, title, route]) => '<div class="topic-row"><div class="row-copy"><strong><bdi>' +
        esc(title) + '</bdi></strong><p>' + esc(kind) + '</p></div>' + link(route, 'فتح', 'text-link', 'arrow') + '</div>').join('') +
      link('saved', 'فتح المحفوظات', 'text-link', 'arrow') + '</section></div>';
  }
  function course() {
    return intro('شرح المادة', 'فصول مرتبة من المفاهيم الأساسية إلى تطبيقات البيانات الضخمة.') +
      '<div class="chapter-grid">' + chapters.map(chapterCard).join('') + '</div>';
  }
  function sourceLinks(ids) {
    const valid = [...new Set(ids || [])].map(id => D.sources[id]).filter(Boolean);
    return valid.length ? '<details><summary>المصادر المرتبطة</summary><ul>' + valid.map(s =>
      '<li>' + (s.image || s.preview ? link('source/' + s.id, s.name) : '<bdi>' + esc(s.name) + '</bdi>') +
      ' <span class="muted">· ' + esc(({ 'course document': 'وثيقة مساق', 'exam image': 'صورة سؤال',
        'teaching artifact': 'مثال تعليمي', 'nested archive': 'أرشيف متداخل' })[s.kind] || s.kind) + '</span></li>').join('') + '</ul></details>' : '';
  }
  function chapterView(id) {
    const c = chapter(id); if (!c) return missing();
    return '<div class="reading">' + link('course', 'العودة إلى الفصول', 'text-link', 'right') +
      '<div class="page-intro"><div class="eyebrow">فصل من المساق</div><h1><bdi>' + esc(c.title) + '</bdi></h1><p>' +
      esc(c.subtitle) + '</p></div><div class="topic-list">' + c.topics.map(t => topicRow(topic(t.id))).join('') +
      '</div><section class="panel reading-section">' + sourceLinks(c.sources) + '</section></div>';
  }
  function topicView(id) {
    const t = topic(id); if (!t) return missing();
    const c = chapter(t.chapter), pos = topics.findIndex(x => x.id === id);
    const prev = topics[pos - 1], next = topics[pos + 1], s = state.topics[id];
    const section = (title, html, anchor = '') => '<section class="panel reading-section"' +
      (anchor ? ' id="reading-' + anchor + '"' : '') + '><h2>' + esc(title) + '</h2>' + html + '</section>';
    let html = '<div class="reading">' + link('chapter/' + c.id, c.title, 'text-link', 'right') +
      '<div class="page-intro"><div class="eyebrow">شرح الموضوع · ' + esc(statusNames[s] || 'لم يبدأ') +
      '</div><h1>' + esc(t.title) + '</h1></div><div class="action-row">' + bookmark('topic:' + id) +
      action('status', 'تحديد الحالة', 'btn btn-secondary', 'check', id) + '</div>';
    html += section('الفكرة الأساسية', '<p>' + esc(t.lead) + '</p><h3>لماذا نحتاج إليه؟</h3><p>' + esc(t.why) + '</p>');
    html += section('تفصيل الفكرة', (t.detail || []).map(p => '<p>' + esc(p) + '</p>').join('') +
      '<div class="action-row">' + bookmark('explain:' + id) + '</div>', 'detail');
    html += section('كيف يعمل؟', '<ol>' + (t.steps || []).map(step => '<li>' + esc(step) + '</li>').join('') + '</ol>');
    html += section('مثال تطبيقي', '<p>' + esc(t.example) + '</p>');
    if (t.codeExample) html += section('مثال برمجي تعليمي', '<div class="eyebrow ltr">' +
      esc(t.codeExample.language) + '</div><pre>' + esc(t.codeExample.code) + '</pre><p>' +
      esc(t.codeExample.explain) + '</p>');
    if (t.formula) html += section('الصيغة والحساب', '<div class="formula">' + esc(t.formula.expr) + '</div><p>' +
      esc(t.formula.vars) + '</p><h3>مثال محلول</h3><p>' + esc(t.formula.solve) + '</p>');
    if (t.compare) html += section('مقارنة', '<div class="table-wrap"><table><thead><tr>' +
      t.compare.headers.map(h => '<th>' + esc(h) + '</th>').join('') + '</tr></thead><tbody>' +
      t.compare.rows.map(r => '<tr>' + r.map(v => '<td><bdi>' + esc(v) + '</bdi></td>').join('') + '</tr>').join('') +
      '</tbody></table></div>');
    html += section('مصطلحات مهمة', '<dl class="glossary">' + (t.termDefinitions || []).map(([term, definition]) =>
      '<div><dt><bdi>' + esc(term) + '</bdi></dt><dd>' + esc(definition) + '</dd></div>').join('') + '</dl>');
    html += section('ملاحظات للامتحان', '<div class="callout"><p>' + esc(t.exam) + '</p>' +
      bookmark('exam:' + id) + '</div><h3>خطأ شائع</h3><p>' + esc(t.mistake) + '</p><h3>الخلاصة</h3><p>' + esc(t.summary) + '</p>', 'exam');
    html += section('اختبر فهمك', (t.checks || []).map(([q, a]) => '<details><summary>' + esc(q) +
      '</summary><p>' + esc(a) + '</p></details>').join('') + '<div class="action-row">' +
      action('topic-quiz', 'تدريب على الموضوع', 'btn btn-primary', 'quiz', id) + '</div>');
    html += section('ملاحظاتي', '<label class="field">ملاحظات شخصية محفوظة محلياً<textarea id="topic-note" data-topic="' +
      esc(id) + '" placeholder="اكتب ما تريد تذكره…">' + esc(state.notes[id] || '') +
      '</textarea></label><small class="muted" id="note-status">يُحفظ تلقائياً على هذا الجهاز</small>');
    html += '<section class="panel reading-section"><h2>المحتوى الأصلي المرتبط</h2>' +
      '<p class="muted">افتح نصوص المحاضرات والوثائق أو أمثلة المساق المتاحة للمقارنة مع الشرح التعليمي.</p>' +
      sourceLinks(t.sources || c.sources) + '</section>';
    html += '<div class="action-row">' + (prev ? link('topic/' + prev.id, 'الموضوع السابق', 'btn btn-secondary', 'right') : '') +
      (next ? link('topic/' + next.id, 'الموضوع التالي', 'btn btn-primary', 'arrow') : '') + '</div></div>';
    return html;
  }
  function missing() {
    return '<div class="panel"><h2>العنصر غير متاح</h2><p>قد يكون الرابط غير مكتمل.</p>' +
      link('dashboard', 'العودة للرئيسية', 'btn btn-primary') + '</div>';
  }
  function sourceView(id) {
    const s = D.sources[id]; if (!s) return missing();
    return '<div class="reading">' + link('bank', 'العودة إلى بنك الأسئلة', 'text-link', 'right') +
      '<div class="page-intro"><h1>المصدر الأصلي</h1><p><bdi>' + esc(s.name) + '</bdi></p></div>' +
      '<section class="panel">' + (s.image ? '<img class="source-image" src="' + esc(s.image) +
      '" alt="صورة المصدر الأصلي">' : s.preview ? '<p class="muted">نص مستخرج من المصدر. قد تختلف تهيئة النص عن الملف الأصلي.</p>' +
      '<iframe class="text-preview" title="النص المستخرج" src="' + esc(s.preview) + '"></iframe>' +
      '<a class="text-link" href="' + esc(s.preview) + '" target="_blank" rel="noopener">فتح النص المستخرج</a>' :
      '<p class="empty">لا تتوفر معاينة لهذا المصدر داخل المنصة.</p>') +
      '</section></div>';
  }
  const langDir = text => /[A-Za-z]/.test((String(text).match(/[A-Za-z\u0600-\u06FF]/) || [''])[0]) ? 'ltr' : 'auto';
  const originLabel = q => q.origin === 'past' ? 'من أسئلة المصادر' : 'تدريب إضافي';
  const qTags = q => '<div class="tags">' + tag(originLabel(q), q.origin === 'past' ? '' : 'gold') +
    tag(typeNames[q.type] || q.type, 'neutral') + tag(topic(q.topic)?.title || '', 'neutral') +
    (q.year ? tag(q.year, 'neutral') : '') + '</div>';
  let bankFilter = { origin: 'past', chapter: '', topic: '', type: '', year: '', limit: 12 };
  function selectField(label, name, values, selected, allLabel = 'الكل') {
    return '<label class="field">' + esc(label) + '<select name="' + esc(name) + '" data-filter="' + esc(name) + '">' +
      '<option value="">' + esc(allLabel) + '</option>' + values.map(([v, text]) =>
      '<option value="' + esc(v) + '"' + (v === selected ? ' selected' : '') + '>' + esc(text) + '</option>').join('') +
      '</select></label>';
  }
  const chapterOptions = () => chapters.map(c => [c.id, c.title]);
  const topicOptions = c => topics.filter(t => !c || t.chapter === c).map(t => [t.id, t.title]);
  const typeOptions = () => Object.entries(typeNames);
  function filterQuestions(f) {
    return D.questions.filter(q => (!f.origin || f.origin === 'all' || q.origin === f.origin) &&
      (!f.chapter || q.chapter === f.chapter) && (!f.topic || q.topic === f.topic) &&
      (!f.type || q.type === f.type) && (!f.difficulty || q.difficulty === f.difficulty) &&
      (!f.year || (f.year === 'unknown' ? !q.year : q.year === f.year)));
  }
  function questionCard(q) {
    const answered = state.answers[q.id];
    return '<article class="question-card">' + qTags(q) + '<p class="question-text" dir="' + langDir(q.text) + '">' +
      esc(q.text) + '</p><div class="meta-line">' + link('question/' + q.id, 'افتح السؤال', 'text-link', 'arrow') +
      (answered ? tag(answered.correct ? 'تمت الإجابة' : 'يحتاج مراجعة', answered.correct ? '' : 'gold') : '') + '</div></article>';
  }
  function bank() {
    const f = bankFilter, list = filterQuestions(f), images = Object.values(D.sources).filter(s => s.image);
    let html = intro('بنك الأسئلة', 'تصفح الأسئلة المستخرجة من المصادر أو انتقل إلى التدريب الإضافي.');
    html += '<div class="tabs">' + [['past', 'أسئلة المصادر'], ['practice', 'تدريب إضافي'], ['images', 'صور المصادر']].map(([v, label]) =>
      action('bank-tab', label, 'tab ' + (f.origin === v ? 'active' : ''), '', v)).join('') + '</div>';
    if (f.origin === 'images') return html + '<p class="muted">صور الأسئلة كما وردت في الملفات الأصلية.</p><div class="source-list">' +
      images.map(s => '<a class="question-card" href="#source/' + s.id + '"><img loading="lazy" src="' + esc(s.image) +
      '" alt=""><p class="muted"><bdi>' + esc(s.name) + '</bdi></p></a>').join('') + '</div>';
    html += '<div class="panel"><div class="filters">' + selectField('الفصل', 'chapter', chapterOptions(), f.chapter) +
      selectField('الموضوع', 'topic', topicOptions(f.chapter), f.topic) + selectField('نوع السؤال', 'type', typeOptions(), f.type) +
      (f.origin === 'past' ? selectField('السنة الدراسية', 'year',
        [...new Set(past.map(q => q.year).filter(Boolean))].map(y => [y, y]).concat([['unknown', 'غير محددة']]), f.year) : '') +
      '</div><p class="muted">' + num(list.length) + ' سؤالاً</p></div><div class="question-list reading-section">' +
      (list.length ? list.slice(0, f.limit).map(questionCard).join('') : '<p class="empty">لا توجد أسئلة تطابق المرشحات.</p>') +
      '</div>' + (list.length > f.limit ? '<div class="action-row">' + action('more-bank', 'عرض المزيد') + '</div>' : '');
    return html;
  }
  const attempts = {};
  function questionInput(q, prefix) {
    if (q.type === 'mcq' || q.type === 'tf') {
      const opts = q.type === 'tf' ? ['صح', 'خطأ'] : q.options;
      return '<div class="options">' + opts.map((o, i) => '<label class="option"><input type="radio" name="' +
        esc(prefix) + '" value="' + i + '" required>' + (q.optionCode ? '<pre>' + esc(o) + '</pre>' : '<bdi>' + esc(o) + '</bdi>') +
        '</label>').join('') + '</div>';
    }
    return '<label class="field">إجابتك' + (q.numeric !== undefined ?
      '<input name="' + esc(prefix) + '" type="number" step="any" required>' :
      '<textarea name="' + esc(prefix) + '" required placeholder="اكتب إجابتك هنا…"></textarea>') + '</label>';
  }
  function answerText(q) {
    if (q.type === 'mcq') return q.options[q.answer];
    if (q.type === 'tf') return q.answer ? 'صح' : 'خطأ';
    return q.answer;
  }
  function isAuto(q) { return q.type === 'mcq' || q.type === 'tf' || q.numeric !== undefined; }
  function grade(q, value) {
    if (q.type === 'mcq') return Number(value) === q.answer;
    if (q.type === 'tf') return (Number(value) === 0) === q.answer;
    if (q.numeric !== undefined) return Math.abs(Number(value) - q.numeric) <= (q.tolerance ?? 0.00001);
    return null;
  }
  function feedback(q, correct, value) {
    const answer = answerText(q);
    const chosen = q.type === 'mcq' ? q.options[Number(value)] : q.type === 'tf' ? ['صح', 'خطأ'][Number(value)] : '';
    return '<div class="feedback ' + (correct === false ? 'incorrect' : '') + '"><strong>' +
      (correct === null ? 'الإجابة النموذجية' : correct ? 'إجابة صحيحة' : 'الإجابة غير صحيحة') + '</strong>' +
      (chosen ? '<p>اختيارك <bdi>' + esc(chosen) + '</bdi></p>' : '') +
      (q.type === 'code' || q.optionCode ? '<pre>' + esc(answer) + '</pre>' : '<p><bdi>' + esc(answer) + '</bdi></p>') +
      '<p>' + esc(q.why) + '</p></div>';
  }
  function qBody(q) {
    return qTags(q) + '<h2 class="question-text" dir="' + langDir(q.text) + '">' + esc(q.text) + '</h2>' +
      (q.transcription ? '<p class="callout warn">' + esc(q.transcription) + '</p>' : '') +
      (q.code && !q.text.includes(q.code) ? '<pre>' + esc(q.code) + '</pre>' : '') +
      (q.requiresImage && D.sources[q.src?.[0]]?.image ? '<details><summary>عرض الصورة الأصلية اللازمة للسؤال</summary><img class="source-image" src="' +
        esc(D.sources[q.src[0]].image) + '" alt="صورة السؤال الأصلية"></details>' : '');
  }
  function questionView(id) {
    const q = question(id); if (!q) return missing();
    const a = attempts[id], saved = state.answers[id];
    let html = '<div class="quiz-wrap">' + link('bank', 'العودة إلى بنك الأسئلة', 'text-link', 'right') +
      '<section class="panel reading-section">' + qBody(q) + (q.year ? '<p class="muted">السنة الدراسية <bdi>' +
        esc(q.year) + '</bdi> · إشارة جزئية في الصورة الأصلية</p>' : '') + '<div class="action-row">' + bookmark('q:' + id) + '</div>';
    if (!a) html += '<form data-form="question" data-id="' + id + '">' + questionInput(q, 'answer') +
      '<div class="action-row"><button class="btn btn-primary" type="submit">تحقق من الإجابة</button></div></form>';
    else {
      html += feedback(q, a.correct, a.value);
      if (a.correct === null) html += '<p>قارن إجابتك بالنموذج ثم قيّمها.</p><div class="action-row">' +
        action('mark-open', 'إجابتي صحيحة', 'btn btn-primary', 'check', id + ':yes') +
        action('mark-open', 'تحتاج مراجعة', 'btn btn-secondary', 'review', id + ':no') + '</div>';
      html += action('retry-q', 'حاول مجدداً', 'btn btn-secondary', 'flip', id);
    }
    if (saved) html += '<p class="muted">آخر تقييم محفوظ · ' + (saved.correct ? 'صحيح' : 'يحتاج مراجعة') + '</p>';
    if (q.src?.length) html += '<h3>ملفات المصدر</h3><p class="muted">قد تختلف صياغة الصور المرتبطة أو ترتيب الخيارات.</p>' + sourceLinks(q.src);
    if (q.related?.length) html += '<p class="muted">ظهر سؤال مشابه أيضاً في ' +
      q.related.map(r => link('question/' + r, 'سؤال مرتبط')).join(' · ') + '.</p>';
    html += '<div class="action-row">' + action('flag-q', 'تحديد كمحلول', 'btn btn-secondary', 'check', id + ':solved') +
      action('flag-q', 'تحديد للمراجعة', 'btn btn-secondary', 'review', id + ':review') +
      link('topic/' + q.topic, 'شرح الموضوع', 'btn btn-secondary', 'book') + '</div></section></div>';
    return html;
  }
  let quizConfig = { origin: 'past', chapter: '', topic: '', type: '', difficulty: '', count: 10 };
  let quiz = null;
  function quizSetup() {
    const f = quizConfig, available = filterQuestions(f).length;
    return '<div class="quiz-wrap">' + intro('التدريب والاختبارات', 'خصص اختبارك، وأجب عن سؤال واحد في كل مرة.') +
      '<form class="panel" data-form="start-quiz"><h2>إعداد الاختبار</h2><div class="filters">' +
      selectField('مصدر الأسئلة', 'origin', [['past', 'أسئلة المصادر'], ['practice', 'تدريب إضافي'], ['all', 'جميع الأسئلة']], f.origin, 'اختر المصدر') +
      selectField('الفصل', 'chapter', chapterOptions(), f.chapter) +
      selectField('الموضوع', 'topic', topicOptions(f.chapter), f.topic) +
      selectField('نوع السؤال', 'type', typeOptions(), f.type) +
      selectField('مستوى التدريب الإضافي', 'difficulty', [['basic', 'أساسي'], ['medium', 'متوسط']], f.difficulty, 'جميع المستويات') +
      '<label class="field">عدد الأسئلة<input type="number" name="count" min="1" max="100" value="' + esc(f.count) + '" required></label></div>' +
      '<p class="muted">المتاح وفق الاختيارات ' + num(available) + ' سؤالاً. لا تُنسب مستويات صعوبة لأسئلة المصادر غير المصنفة.</p>' +
      '<div class="action-row"><button type="submit" class="btn btn-primary"' + (available ? '' : ' disabled') + '>' +
      icon('play') + 'ابدأ اختباراً عشوائياً</button></div></form>' +
      '<section class="panel reading-section"><h2>نتائج سابقة</h2>' + (state.results.length ?
      state.results.slice(0, 10).map((r, i) => '<div class="topic-row"><div class="row-copy"><strong>اختبار ' +
        num(state.results.length - i) + '</strong><p>' + esc(new Date(r.date).toLocaleDateString('ar')) + '</p></div>' +
        tag(num(r.correct) + ' / ' + num(r.total)) + '</div>').join('') :
      '<p class="empty">ستظهر نتائج اختباراتك هنا بعد إكمال أول اختبار.</p>') + '</section></div>';
  }
  function startQuiz() {
    const list = filterQuestions(quizConfig).slice();
    for (let i = list.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1)); [list[i], list[j]] = [list[j], list[i]];
    }
    const count = Math.max(1, Math.min(100, Number(quizConfig.count) || 10));
    if (!list.length) { toast('لا توجد أسئلة بهذه الاختيارات.'); return; }
    quiz = { list: list.slice(0, count), index: 0, responses: [], current: null, done: false };
    render(); window.scrollTo(0, 0);
  }
  function quizRun() {
    if (!quiz) return quizSetup();
    const total = quiz.list.length;
    if (quiz.done) {
      const correct = quiz.responses.filter(r => r.correct).length;
      const wrong = quiz.responses.filter(r => !r.correct);
      return '<div class="quiz-wrap">' + intro('نتيجة الاختبار', 'راجع إجاباتك وحدد ما تحتاج إلى دراسته.') +
        '<div class="panel"><div class="stats-grid">' + [
          [correct, 'صحيحة'], [total - correct, 'تحتاج مراجعة'], [Math.round(100 * correct / total) + '٪', 'النتيجة']
        ].map(([n, label]) => '<div class="stat"><div><strong>' + esc(n) + '</strong><small>' + label + '</small></div></div>').join('') +
        '</div><div class="action-row">' + action('new-quiz', 'اختبار جديد', 'btn btn-primary', 'quiz') +
        link('review', 'صفحة المراجعة', 'btn btn-secondary', 'review') + '</div></div>' +
        sectionHead('الأسئلة التي تحتاج مراجعة') + (wrong.length ? '<div class="question-list">' + wrong.map(r =>
          questionCard(question(r.id))).join('') + '</div>' : '<p class="empty">أجبت عن جميع الأسئلة إجابة صحيحة.</p>') + '</div>';
    }
    const q = quiz.list[quiz.index], current = quiz.current;
    let html = '<div class="quiz-wrap">' + intro('اختبار جارٍ', 'السؤال ' + num(quiz.index + 1) + ' من ' + num(total)) +
      '<div class="quiz-progress">' + bar(Math.round(100 * (quiz.index + (current ? 1 : 0)) / total)) + '</div>' +
      '<section class="panel">' + qBody(q);
    if (!current) html += '<form data-form="quiz-answer">' + questionInput(q, 'answer') +
      '<div class="action-row"><button type="submit" class="btn btn-primary">إرسال الإجابة</button></div></form>';
    else {
      html += feedback(q, current.correct, current.value);
      if (current.correct === null) html += '<p>قارن إجابتك بالنموذج وحدد تقييمك.</p><div class="action-row">' +
        action('quiz-mark', 'إجابتي صحيحة', 'btn btn-primary', 'check', 'yes') +
        action('quiz-mark', 'تحتاج مراجعة', 'btn btn-secondary', 'review', 'no') + '</div>';
      else html += '<div class="action-row">' + action('quiz-next', quiz.index + 1 === total ? 'عرض النتيجة' : 'السؤال التالي',
        'btn btn-primary', 'arrow') + '</div>';
    }
    return html + '</section><div class="action-row">' + action('end-quiz', 'إنهاء الاختبار الحالي', 'btn btn-secondary', 'close') + '</div></div>';
  }
  function record(q, correct) {
    state.answers[q.id] = { correct, date: Date.now() }; save();
  }
  function quizNext(correct) {
    if (!quiz || !quiz.current || quiz.done) return;
    const q = quiz.list[quiz.index];
    if (correct !== undefined) quiz.current.correct = correct;
    if (quiz.current.correct === null) return;
    record(q, quiz.current.correct);
    quiz.responses.push({ id: q.id, correct: quiz.current.correct });
    quiz.current = null;
    if (quiz.index + 1 >= quiz.list.length) {
      quiz.done = true;
      state.results.unshift({ date: Date.now(), total: quiz.list.length,
        correct: quiz.responses.filter(r => r.correct).length, responses: quiz.responses });
      save();
    } else quiz.index++;
    render(); window.scrollTo(0, 0);
  }
  const cards = topics.flatMap(t => {
    const checks = (t.checks || []).map(([front, back], i) => ({
      id: 'check-' + t.id + '-' + i, chapter: t.chapter, topic: t.id, front, back
    }));
    const terms = (t.terms || []).map((term, i) => ({
      id: 'term-' + t.id + '-' + i, chapter: t.chapter, topic: t.id, front: term,
      back: (t.termDefinitions || []).find(([name]) => name === term)?.[1] || t.lead
    }));
    const formula = t.formula ? [{ id: 'formula-' + t.id, chapter: t.chapter, topic: t.id,
      front: 'صيغة ' + t.title, back: t.formula.expr + '\n' + t.formula.vars + '\n' + t.formula.solve }] : [];
    const comparison = t.compare ? [{ id: 'compare-' + t.id, chapter: t.chapter, topic: t.id,
      front: 'قارن في موضوع ' + t.title, back: t.compare.rows.map(row => row.join(' · ')).join('\n') }] : [];
    return [...checks, ...terms, ...formula, ...comparison];
  });
  let cardIndex = 0, cardChapter = '', flipped = false;
  function cardList() { return cards.filter(c => !cardChapter || c.chapter === cardChapter); }
  function cardsView() {
    const list = cardList();
    cardIndex = Math.max(0, Math.min(cardIndex, list.length - 1));
    const c = list[cardIndex];
    if (!c) return missing();
    const count = list.filter(x => state.cards[x.id] === 'known').length;
    return '<div class="quiz-wrap">' + intro('البطاقات التعليمية', 'اقلب البطاقة لتراجع الفكرة، ثم قيّم مدى فهمك.') +
      '<div class="panel">' + selectField('الفصل', 'cardChapter', chapterOptions(), cardChapter) +
      '<div class="meta-line reading-section"><span>بطاقة ' + num(cardIndex + 1) + ' من ' + num(list.length) +
      '</span><span>مفهومة ' + num(count) + '</span></div>' + bar(Math.round(100 * count / list.length)) +
      '<div class="flashcard reading-section ' + (flipped ? 'back' : '') + '"><div class="eyebrow">' +
      (flipped ? 'الشرح' : 'السؤال أو المصطلح') + '</div><h2><bdi>' + esc(flipped ? c.back : c.front) +
      '</bdi></h2>' + action('flip-card', flipped ? 'عرض الوجه الأول' : 'اقلب البطاقة', 'btn btn-secondary', 'flip') +
      '</div><div class="action-row">' + action('card-prev', 'السابق', 'btn btn-secondary', 'right') +
      action('card-next', 'التالي', 'btn btn-primary', 'arrow') + bookmark('card:' + c.id) + '</div>' +
      '<div class="action-row">' + action('card-known', 'فهمتها', 'btn btn-secondary', 'check') +
      action('card-review', 'تحتاج مراجعة', 'btn btn-secondary', 'review') +
      link('topic/' + c.topic, 'شرح الموضوع', 'text-link', 'book') + '</div></div></div>';
  }
  function savedItems() {
    let items = [];
    for (const key of state.bookmarks) {
      const [kind, id] = key.split(':');
      if (kind === 'topic' && topic(id)) items.push(['موضوع', topic(id).title, 'topic/' + id]);
      if (kind === 'explain' && topic(id)) items.push(['شرح مهم', topic(id).title, 'topic/' + id + '/detail']);
      if (kind === 'exam' && topic(id)) items.push(['ملاحظة امتحان', topic(id).title, 'topic/' + id + '/exam']);
      if (kind === 'q' && question(id)) items.push(['سؤال', question(id).text, 'question/' + id]);
      if (kind === 'card') {
        const c = cards.find(x => x.id === id);
        if (c) items.push(['بطاقة', c.front, 'card/' + id]);
      }
    }
    return items;
  }
  function savedView() {
    const items = savedItems();
    return intro('المحفوظات', 'الموضوعات والأسئلة والشروح والبطاقات التي حفظتها.') +
      (items.length ? '<div class="topic-list">' + items.map(([kind, title, route]) =>
        '<a class="topic-row" href="#' + esc(route) + '">' + tag(kind) + '<div class="row-copy"><strong><bdi>' +
        esc(title) + '</bdi></strong></div>' + icon('arrow') + '</a>').join('') + '</div>' :
      '<p class="empty">لم تحفظ أي عنصر بعد. استخدم زر الحفظ أثناء الدراسة.</p>');
  }
  function reviewView() {
    const wrongIds = new Set(Object.entries(state.answers).filter(([id, a]) => !a.correct && state.questionFlags[id] !== 'solved').map(([id]) => id));
    Object.entries(state.questionFlags).filter(([, flag]) => flag === 'review').forEach(([id]) => wrongIds.add(id));
    const wrong = [...wrongIds].map(question).filter(Boolean);
    const marked = topics.filter(t => state.topics[t.id] === 'review');
    const cardReview = cards.filter(c => state.cards[c.id] === 'review');
    return intro('المراجعة', 'راجع الأخطاء والموضوعات والبطاقات التي حددتها للمراجعة.') +
      sectionHead('أسئلة تحتاج مراجعة', num(wrong.length) + ' سؤالاً') +
      (wrong.length ? '<div class="question-list">' + wrong.map(questionCard).join('') + '</div>' : '<p class="empty">لا توجد أخطاء محفوظة حالياً.</p>') +
      sectionHead('موضوعات للمراجعة') + ((marked.length || weakTopics().length) ?
      '<div class="topic-list">' + [...new Map([...marked, ...weakTopics()].map(t => [t.id, t])).values()].map(topicRow).join('') + '</div>' :
      '<p class="empty">ستظهر توصيات الدراسة هنا بعد التدريب.</p>') +
      sectionHead('بطاقات للمراجعة') + (cardReview.length ? '<div class="topic-list">' + cardReview.map(c =>
        '<a class="topic-row" href="#card/' + esc(c.id) + '"><div class="row-copy">' + esc(c.front) + '</div>' + icon('arrow') + '</a>').join('') +
      '</div>' : '<p class="empty">لا توجد بطاقات محددة للمراجعة.</p>');
  }
  let modalKind = '', modalFocus = null;
  function modal(content, kind) {
    modalFocus = document.activeElement; modalKind = kind;
    $('overlay-root').innerHTML = '<div class="overlay" data-overlay="true"><section class="dialog" role="dialog" aria-modal="true" aria-label="' +
      (kind === 'search' ? 'البحث' : 'حالة الموضوع') + '">' + content + '</section></div>';
    document.body.style.overflow = 'hidden';
    const focus = document.querySelector('.dialog input, .dialog button'); if (focus) focus.focus();
  }
  function closeModal() {
    if (!modalKind) return;
    $('overlay-root').innerHTML = ''; document.body.style.overflow = ''; modalKind = '';
    if (modalFocus?.isConnected) modalFocus.focus(); modalFocus = null;
  }
  function modalHead(title) {
    return '<div class="dialog-head"><h2>' + esc(title) + '</h2><button class="icon-btn" data-action="close-modal" aria-label="إغلاق">' +
      icon('close') + '</button></div>';
  }
  function openSearch() {
    modal(modalHead('البحث في المساق') + '<input id="search-input" type="search" autocomplete="off" placeholder="ابحث بالعربية أو بالإنجليزية…" aria-label="كلمة البحث">' +
      '<div id="search-results" class="search-results"><p class="muted">ابحث عن موضوع أو مصطلح أو سؤال.</p></div>', 'search');
    $('search-input').focus();
  }
  const searchable = [
    ...chapters.map(c => ({ title: c.title, kind: 'فصل', route: 'chapter/' + c.id, text: [c.title, c.subtitle].join(' ') })),
    ...topics.map(t => ({ title: t.title, kind: 'موضوع', route: 'topic/' + t.id,
      text: [t.title, t.lead, t.why, ...t.steps, ...(t.detail || []), t.example, ...t.terms,
        JSON.stringify(t.termDefinitions || ''), JSON.stringify(t.codeExample || ''), t.exam, t.summary,
        t.mistake, JSON.stringify(t.formula || ''), JSON.stringify(t.compare || ''), JSON.stringify(t.checks || '')].join(' ') })),
    ...D.questions.map(q => ({ title: q.text, kind: originLabel(q), route: 'question/' + q.id,
      text: [q.text, JSON.stringify(q.answer), q.why, ...(q.options || [])].join(' ') }))
  ].map(x => ({ ...x, normalized: norm(x.text), heading: norm(x.title) }));
  function searchResults(value) {
    const target = $('search-results'); if (!target) return;
    const words = norm(value).split(/\s+/).filter(Boolean);
    if (!words.length) { target.innerHTML = '<p class="muted">ابحث عن موضوع أو مصطلح أو سؤال.</p>'; return; }
    const found = searchable.filter(x => words.every(w => x.normalized.includes(w)))
      .sort((a, b) => Number(words.every(w => b.heading.includes(w))) - Number(words.every(w => a.heading.includes(w))));
    target.innerHTML = found.length ? '<p class="muted">' + num(found.length) + ' نتيجة</p>' +
      found.slice(0, 20).map(x => '<a class="search-result" href="#' + esc(x.route) + '">' + tag(x.kind, 'neutral') +
        ' <bdi>' + esc(x.title.length > 130 ? x.title.slice(0, 130) + '…' : x.title) + '</bdi></a>').join('') :
      '<p class="empty">لم نجد نتائج. جرّب مصطلحاً آخر.</p>';
  }
  function openStatus(id) {
    if (!topic(id)) return;
    modal(modalHead('حالة الموضوع') + '<p>' + esc(topic(id).title) + '</p><div class="action-row">' +
      [['studying', 'قيد الدراسة'], ['complete', 'مكتمل'], ['review', 'يحتاج مراجعة'], ['none', 'لم يبدأ']].map(([v, label]) =>
        action('set-status', label, 'btn btn-secondary', '', id + ':' + v)).join('') + '</div>', 'status');
  }
  function openMenu(open) {
    const wasOpen = document.body.classList.contains('menu-open');
    document.body.classList.toggle('menu-open', open); $('scrim').hidden = !open;
    updateSidebarAccess();
    if (open) $('sidebar').querySelector('a')?.focus();
    else if (wasOpen && mobileLayout.matches) document.querySelector('.menu-toggle')?.focus();
  }
  const mobileLayout = window.matchMedia('(max-width: 800px)');
  function updateSidebarAccess() {
    const open = document.body.classList.contains('menu-open');
    $('sidebar').inert = mobileLayout.matches && !open;
    const toggle = document.querySelector('.menu-toggle');
    if (toggle) toggle.setAttribute('aria-expanded', String(open));
  }
  function render() {
    shell(); updateSidebarAccess();
    const [page, id] = route;
    let html;
    switch (page) {
      case 'dashboard': html = dashboard(); break;
      case 'course': html = course(); break;
      case 'chapter': html = chapterView(id); break;
      case 'topic': html = topicView(id); break;
      case 'bank': html = bank(); break;
      case 'question': html = questionView(id); break;
      case 'source': html = sourceView(id); break;
      case 'quiz': html = quiz ? quizRun() : quizSetup(); break;
      case 'cards': case 'card': html = cardsView(); break;
      case 'saved': html = savedView(); break;
      case 'review': html = reviewView(); break;
      default: html = missing();
    }
    main.innerHTML = html;
    document.title = (nav.find(n => n[0] === (({ topic: 'course', chapter: 'course', question: 'bank', source: 'bank', card: 'cards' })[page] || page))?.[2] || 'المساق') + ' | منصة البيانات';
  }
  function navigate() {
    closeModal(); openMenu(false);
    const hash = location.hash.slice(1);
    if (hash === 'main-content') { main.focus(); return; }
    try { route = (hash || 'dashboard').split('/').map(decodeURIComponent); } catch (_) { route = ['dashboard']; }
    if (route[0] === 'topic' && topic(route[1])) {
      const id = route[1];
      if (!state.topics[id]) state.topics[id] = 'studying';
      state.recent = [id, ...state.recent.filter(x => x !== id)].slice(0, 20); save();
    }
    if (route[0] === 'card') {
      const i = cards.findIndex(c => c.id === route[1]);
      if (i >= 0) { cardChapter = ''; cardIndex = i; flipped = false; }
    }
    render();
    const anchor = route[0] === 'topic' && ['detail', 'exam'].includes(route[2]) ? $('reading-' + route[2]) : null;
    if (anchor) anchor.scrollIntoView(); else window.scrollTo(0, 0);
  }
  function updateQuizConfig() {
    const form = document.querySelector('[data-form="start-quiz"]'); if (!form) return;
    const f = Object.fromEntries(new FormData(form).entries());
    quizConfig = { ...quizConfig, ...f };
  }
  function refresh() { closeModal(); render(); }
  document.addEventListener('click', e => {
    const el = e.target.closest('[data-action]');
    if (!el) {
      if (e.target.matches('[data-overlay]')) closeModal();
      else if (e.target.closest('a[href^="#"]')) { closeModal(); openMenu(false); }
      return;
    }
    const a = el.dataset.action, v = el.dataset.value || '';
    switch (a) {
      case 'open-menu': openMenu(true); break;
      case 'close-menu': openMenu(false); break;
      case 'theme': state.theme = state.theme === 'dark' ? 'light' : 'dark'; save(); render(); break;
      case 'search': openSearch(); break;
      case 'close-modal': closeModal(); break;
      case 'status': openStatus(v); break;
      case 'set-status': {
        const [id, s] = v.split(':'); if (!topic(id)) break;
        if (s === 'none') delete state.topics[id]; else state.topics[id] = s;
        save(); refresh(); toast('تم تحديث حالة الموضوع.'); break;
      }
      case 'bookmark':
        if (state.bookmarks.includes(v)) { state.bookmarks = state.bookmarks.filter(x => x !== v); toast('أزيل العنصر من المحفوظات.'); }
        else { state.bookmarks.push(v); toast('تم الحفظ في المحفوظات.'); }
        save(); render(); break;
      case 'bank-tab': bankFilter = { origin: v, chapter: '', topic: '', type: '', year: '', limit: 12 }; render(); break;
      case 'more-bank': bankFilter.limit += 12; render(); break;
      case 'retry-q': delete attempts[v]; render(); break;
      case 'mark-open': {
        const [id, yes] = v.split(':'); const q = question(id);
        if (q && attempts[id]) { attempts[id].correct = yes === 'yes'; record(q, yes === 'yes'); render(); }
        break;
      }
      case 'flag-q': {
        const [id, flag] = v.split(':'); state.questionFlags[id] = flag; save();
        toast(flag === 'solved' ? 'تم تحديد السؤال كمحلول.' : 'أضيف السؤال إلى المراجعة.'); break;
      }
      case 'topic-quiz':
        quizConfig = { origin: 'all', chapter: topic(v).chapter, topic: v, type: '', difficulty: '', count: 10 };
        quiz = null; location.hash = 'quiz'; break;
      case 'quiz-mark': quizNext(v === 'yes'); break;
      case 'quiz-next': quizNext(); break;
      case 'end-quiz': case 'new-quiz': quiz = null; render(); window.scrollTo(0, 0); break;
      case 'flip-card': flipped = !flipped; render(); break;
      case 'card-prev': case 'card-next': {
        const len = cardList().length; cardIndex = (cardIndex + (a === 'card-next' ? 1 : -1) + len) % len;
        flipped = false; render(); break;
      }
      case 'card-known': case 'card-review': {
        const c = cardList()[cardIndex]; if (!c) break;
        state.cards[c.id] = a === 'card-known' ? 'known' : 'review'; save(); toast('تم حفظ تقييم البطاقة.'); render(); break;
      }
    }
  });
  document.addEventListener('input', e => {
    if (e.target.id === 'search-input') searchResults(e.target.value);
    if (e.target.id === 'topic-note') {
      state.notes[e.target.dataset.topic] = e.target.value; save();
      if ($('note-status')) $('note-status').textContent = storageOK ? 'تم الحفظ محلياً' : 'تعذر الحفظ المحلي';
    }
  });
  document.addEventListener('change', e => {
    const name = e.target.dataset.filter; if (!name) return;
    if (route[0] === 'bank') {
      bankFilter[name] = e.target.value;
      if (name === 'chapter') bankFilter.topic = '';
      if (name === 'topic' && bankFilter.topic) bankFilter.chapter = topic(bankFilter.topic).chapter;
      bankFilter.limit = 12; render();
    } else if (route[0] === 'quiz' && !quiz) {
      updateQuizConfig();
      if (name === 'chapter') quizConfig.topic = '';
      if (name === 'topic' && quizConfig.topic) quizConfig.chapter = topic(quizConfig.topic).chapter;
      if (name === 'origin' && quizConfig.origin === 'past') quizConfig.difficulty = '';
      if (name === 'difficulty' && quizConfig.difficulty) quizConfig.origin = 'practice';
      render();
    } else if (name === 'cardChapter') { cardChapter = e.target.value; cardIndex = 0; flipped = false; render(); }
  });
  document.addEventListener('submit', e => {
    const form = e.target, type = form.dataset.form; if (!type) return;
    e.preventDefault();
    if (type === 'start-quiz') { updateQuizConfig(); startQuiz(); return; }
    const value = new FormData(form).get('answer'); if (value === null || String(value).trim() === '') return;
    if (type === 'question') {
      const q = question(form.dataset.id); if (!q) return;
      const correct = grade(q, value); attempts[q.id] = { value, correct };
      if (correct !== null) record(q, correct);
      render();
    } else if (type === 'quiz-answer' && quiz && !quiz.current) {
      const q = quiz.list[quiz.index]; quiz.current = { value, correct: grade(q, value) };
      if (quiz.current.correct !== null) record(q, quiz.current.correct);
      render();
    }
  });
  document.addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); if (modalKind) closeModal(); openSearch(); }
    if (e.key === 'Escape') { closeModal(); openMenu(false); }
    if (e.key === 'Tab' && modalKind) {
      const focusable = [...document.querySelectorAll('.dialog a[href], .dialog button, .dialog input, .dialog select, .dialog textarea')];
      if (!focusable.length) return;
      if (e.shiftKey && document.activeElement === focusable[0]) { e.preventDefault(); focusable.at(-1).focus(); }
      else if (!e.shiftKey && document.activeElement === focusable.at(-1)) { e.preventDefault(); focusable[0].focus(); }
    }
  });
  window.addEventListener('hashchange', navigate);
  mobileLayout.addEventListener('change', () => { if (!mobileLayout.matches) openMenu(false); else updateSidebarAccess(); });
  navigate();
})();
