// Optional local browser smoke test. Set CHROME_PATH if Chrome/Edge is installed elsewhere.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn } = require('node:child_process');
const { pathToFileURL } = require('node:url');
const candidates = [process.env.CHROME_PATH,
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'].filter(Boolean);
const chrome = candidates.find(p => fs.existsSync(p));
if (!chrome) throw Error('Set CHROME_PATH to a local Chrome or Edge executable.');
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'bigdata-ui-'));
const url = pathToFileURL(path.resolve(__dirname, '../index.html')).href;
const proc = spawn(chrome, ['--headless=new', '--disable-gpu', '--no-first-run',
  '--no-default-browser-check', '--remote-debugging-port=0', '--user-data-dir=' + profile, url],
  { stdio: ['ignore', 'ignore', 'pipe'] });
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
let ws;
async function run() {
  const endpoint = await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(Error('Browser startup timed out')), 20000);
    let output = '';
    proc.stderr.on('data', data => {
      output += data.toString();
      const match = output.match(/DevTools listening on ws:\/\/127\.0\.0\.1:(\d+)/);
      if (match) { clearTimeout(timer); resolve(match[1]); }
    });
    proc.on('exit', code => { clearTimeout(timer); reject(Error('Browser exited: ' + code)); });
  });
  let page;
  for (let i = 0; i < 60 && !page; i++) {
    const targets = await (await fetch('http://127.0.0.1:' + endpoint + '/json/list')).json();
    page = targets.find(t => t.type === 'page' && t.url.startsWith('file:'));
    if (!page) await sleep(200);
  }
  if (!page) throw Error('No local page target');
  ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject; });
  let seq = 0; const pending = new Map(), errors = [];
  ws.onmessage = event => {
    const msg = JSON.parse(event.data);
    if (msg.method === 'Runtime.exceptionThrown') errors.push(msg.params.exceptionDetails.text);
    if (!msg.id) return;
    const p = pending.get(msg.id); if (!p) return;
    pending.delete(msg.id); msg.error ? p.reject(Error(msg.error.message)) : p.resolve(msg.result);
  };
  function send(method, params = {}) {
    const id = ++seq;
    return new Promise((resolve, reject) => {
      pending.set(id, { resolve, reject }); ws.send(JSON.stringify({ id, method, params }));
    });
  }
  async function evaluate(expression) {
    const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) throw Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
    return r.result.value;
  }
  async function check(name, expression) {
    await sleep(180);
    if (!await evaluate(expression)) throw Error('Failed: ' + name);
    console.log('PASS', name);
  }
  const click = selector => evaluate('document.querySelector(' + JSON.stringify(selector) + ').click()');
  const go = async hash => { await evaluate('location.hash=' + JSON.stringify(hash)); await sleep(250); };
  await send('Runtime.enable'); await send('Page.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  await check('dashboard', "document.querySelector('.hero h1')?.textContent.includes('Big Data')");
  const screenshot = await send('Page.captureScreenshot', { format: 'png' });
  const preview = process.env.STUDY_SCREENSHOT || path.resolve(__dirname, '../analysis/dashboard-preview.png');
  fs.writeFileSync(preview, Buffer.from(screenshot.data, 'base64'));
  await click('[data-action="theme"]');
  await check('dark theme', "document.documentElement.dataset.theme === 'dark'");
  await click('[data-action="theme"]');
  await click('[data-action="search"]');
  await evaluate("document.querySelector('#search-input').value='Bloom';document.querySelector('#search-input').dispatchEvent(new Event('input',{bubbles:true}))");
  await check('search results', "document.querySelectorAll('.search-result').length > 0");
  await click('[data-action="close-modal"]');
  await go('topic/big-data');
  await check('topic content', "document.querySelector('#topic-note') && document.querySelector('.reading-section')");
  await evaluate("document.querySelector('#topic-note').value='ملاحظة اختبار';document.querySelector('#topic-note').dispatchEvent(new Event('input',{bubbles:true}))");
  await click('[data-action="bookmark"]');
  await click('[data-action="status"]');
  await click('[data-action="set-status"][data-value$=":complete"]');
  await check('saved progress and note', "JSON.parse(localStorage.getItem('bigdata-study-v1')).topics['big-data']==='complete' && JSON.parse(localStorage.getItem('bigdata-study-v1')).notes['big-data']==='ملاحظة اختبار'");
  await send('Page.reload'); await sleep(700);
  await check('progress survives reload', "document.querySelector('#topic-note')?.value==='ملاحظة اختبار' && JSON.parse(localStorage.getItem('bigdata-study-v1')).topics['big-data']==='complete'");
  await go('saved'); await check('bookmark page', "document.querySelector('.topic-row')?.textContent.includes('Big Data')");
  await go('question/p001');
  await evaluate("document.querySelector('input[type=radio]').checked=true;document.querySelector('form').requestSubmit()");
  await check('question feedback', "!!document.querySelector('.feedback')");
  await go('quiz');
  await evaluate("document.querySelector('[name=count]').value='1';document.querySelector('[data-form=start-quiz]').requestSubmit()");
  await check('quiz started', "!!document.querySelector('[data-form=quiz-answer]')");
  await evaluate("(()=>{let f=document.querySelector('[data-form=quiz-answer]'),r=f.querySelector('input[type=radio]');if(r)r.checked=true;else f.querySelector('textarea').value='إجابة';f.requestSubmit()})()");
  await check('quiz feedback', "!!document.querySelector('.feedback')");
  await evaluate("(()=>{let b=document.querySelector('[data-action=quiz-next]')||document.querySelector('[data-action=quiz-mark]');b.click()})()");
  await check('quiz results saved', "JSON.parse(localStorage.getItem('bigdata-study-v1')).results.length===1");
  await go('cards'); await click('[data-action="flip-card"]');
  await check('flashcard flip', "!!document.querySelector('.flashcard.back')");
  await click('[data-action="card-known"]'); await click('[data-action="card-next"]');
  await go('bank'); await click('[data-action="bank-tab"][data-value="images"]');
  await check('source gallery', "document.querySelectorAll('.source-list img').length===102");
  await go('source/176');
  await check('source text preview', "!!document.querySelector('.text-preview')");
  const routeChecks = await evaluate("(async()=>{const d=window.STUDY_DATA;const routes=[...d.chapters.map(c=>'chapter/'+c.id),...d.chapters.flatMap(c=>c.topics.map(t=>'topic/'+t.id)),...d.questions.filter(q=>q.origin==='past').map(q=>'question/'+q.id)];let failed=[];for(const r of routes){location.hash=r;await new Promise(resolve=>setTimeout(resolve,25));if(!document.querySelector('main')?.textContent.trim()||document.querySelector('main')?.textContent.includes('العنصر غير متاح'))failed.push(r)}return failed})()");
  if (routeChecks.length) throw Error('Missing routes: ' + routeChecks.join(', '));
  console.log('PASS all chapter, topic and source-question routes');
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: false });
  await go('dashboard'); await click('[data-action="open-menu"]');
  await check('mobile navigation', "document.body.classList.contains('menu-open')");
  await click('[data-action="close-menu"]');
  await check('mobile no horizontal overflow', "document.documentElement.scrollWidth <= innerWidth");
  if (errors.length) throw Error('Browser exceptions: ' + errors.join(', '));
  console.log('All browser checks passed.');
}
run().catch(e => { console.error(e); process.exitCode = 1; }).finally(async () => {
  if (ws) ws.close(); proc.kill();
  await sleep(500);
  try { fs.rmSync(profile, { recursive: true, force: true }); } catch (_) { /* Browser may release files later. */ }
});
