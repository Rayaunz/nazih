/*
 * واجهة تطبيق نزيه للجوال (بدون الشخصية الافتراضية).
 * ملف مستقل لا يغيّر شيئاً في الموقع: يقرأ ملفات الأنظمة والأسئلة نفسها التي يستخدمها الموقع،
 * ويبحث فيها عن المواد المتصلة بسؤال المستخدم ثم يسلّم السؤال لمسار ‎/api/chat‎ المعتاد.
 *
 *   POST /api/app/chat    { messages, stream }   جواب نزيه (المواد تُختار هنا في الخادم)
 *   POST /api/app/laws                            قائمة الأنظمة
 *   POST /api/app/law     { id }                  مواد نظام واحد
 *   POST /api/app/search  { q }                   بحث في المواد
 *   POST /api/app/daily   { day }                 مادة اليوم وسؤال اليوم
 *   POST /api/app/quiz                            خمسة أسئلة اختبار
 *
 * التطبيق يعرّف نفسه بالترويسة X-Nazih-App. لتغيير قيمتها: APP_KEY في Environment (وتُغيَّر في التطبيق معها).
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const APP_KEY = process.env.APP_KEY || 'nazih-ios-v1';
const CTX_BUDGET = 9500;
const APP_NOTE = 'تنبيه لهذا السؤال: وصلك من تطبيق نزيه على جوال المستخدم، لا من شاشة الفعالية. المستخدم يقرأ جوابك مكتوباً في محادثة، فلا تذكر الشاشة ولا القاعة ولا الفعالية ولا «تصفّح الأنظمة» إلا إذا سأل عنها، ويجوز أن يصل جوابك إلى خمس جمل قصيرة إذا احتاج السؤال. بقية القواعد كما هي.';

// ---------- تحميل البيانات (مرة واحدة عند أول طلب) ----------
let DATA = null;
function load() {
  if (DATA) return DATA;
  const win = {};
  const ctx = vm.createContext({ window: win });
  for (const f of ['law-data.js', 'laws-extra.js', 'quiz-data.js', 'quiz-extra.js']) {
    try { vm.runInContext(fs.readFileSync(path.join(__dirname, 'public', 'js', f), 'utf8'), ctx, { timeout: 5000 }); }
    catch (e) { console.warn('app-api: تعذّر تحميل', f, e.message); }
  }
  const laws = (Array.isArray(win.LAWS) ? win.LAWS : []).filter((l) => l && Array.isArray(l.articles) && l.articles.length && !l.pages && !l.pdf && l.id !== 'forgery-old');
  const index = [];
  for (const law of laws) law.articles.forEach((a, i) => index.push({ law, a, i, n: norm(a.title + ' ' + a.body), t: norm(a.title).trim() }));
  const quiz = (Array.isArray(win.QUIZ) ? win.QUIZ : []).filter((q) => q && q.q && Array.isArray(q.o) && Number.isInteger(q.a));
  const daily = index.filter((e) => e.a.body.length >= 90 && e.a.body.length <= 520);
  DATA = { laws, index, quiz, daily, df: new Map() };
  console.log(`app-api: ${laws.length} نظاماً، ${index.length} مادة، ${quiz.length} سؤالاً`);
  return DATA;
}

// ---------- البحث في المواد ----------
const norm = (s) => String(s || '').replace(/[ً-ْـ]/g, '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').toLowerCase();
const STOP = new Set(('من في علي الي عن ما هو هي هل كم ماذا متي اين كيف وش ايش ليش لماذا هذا هذه ذلك التي الذي او ثم قد لا لم لن ان اذا لو مع بعد قبل عند كل اي يا انا انت نحن هم عندي ابي ابغي تبي ودي ممكن لو سمحت طيب يعني بس كذا مره شي شيء حق حقي يكون كان كانت يصير صار فيه فيها له لها به بها نظام النظام ماده الماده لائحه اللائحه').split(' '));
const strip = (w) => w.replace(/^(وال|بال|كال|فال|لل|ال|و)(?=.{3})/, '');
const terms = (n) => [...new Set(n.replace(/[^ء-ي0-9\s]/g, ' ').split(/\s+/).map(strip).filter((w) => w.length > 1 && !STOP.has(w)))];
const stem = (t) => (t.length > 4 ? t.replace(/(ات|ين|ون|يه|ها|هم|ه|ي)$/, '') : t);

// كلمات تدل على نظام بعينه
const LAW_HINTS = [
  ['bribery', /رشو|رشا|راشي|مرتشي/], ['forgery', /تزوير|زور|مزور/], ['aml', /غسل|غسيل/], ['protect', /مبلغ|بلغت|شهود|شاهد|الضحايا/],
  ['nazaha', /نزاه|هيئه الرقابه|مكافحه الفساد/], ['bog-proc', /مرافعات|اعتراض|استئناف|تظلم|دعوي|مهله|التماس/], ['bog', /ديوان المظالم|محكمه اداري|محاكم اداري/],
  ['discipline', /انضباط|تاديب|جزاء|مخالفه وظيفي|فصل/], ['discipline-reg', /انضباط|تحقيق اداري/], ['civil', /خدمه مدنيه|الخدمه المدنيه/], ['hr-reg', /موارد بشري|اجاز|ترقي|بدل|نقل|ندب|تكليف|راتب|علاو/],
  ['faculty', /هيئه (?:ال)?تدريس|استاذ|معيد|محاضر/], ['non-saudi-staff', /غير (?:ال)?سعودي|متعاقد/], ['basic', /الاساسي للحكم|نظام الحكم/], ['shura', /شوري/],
  ['regions', /مناطق|امير منطقه|اماره/], ['cabinet', /مجلس الوزراء/], ['bayah', /بيعه/],
];

function retrieve(text, prev) {
  const D = load();
  let n = norm(text), tl = terms(n);
  if (prev && (tl.length <= 2 || n.length <= 18)) { n = norm(prev) + ' ' + n; tl = terms(n); }   // سؤال متابعة قصير: يُفهم مع الذي قبله
  const hinted = new Set(LAW_HINTS.filter(([id, re]) => re.test(n)).map(([id]) => id));
  for (const l of D.laws) { const ln = norm(l.name).replace(/^(نظام|النظام|اللائحه)\s+/, ''); if (ln.length > 5 && n.includes(ln)) hinted.add(l.id); }
  const idf = (t) => { if (!D.df.has(t)) D.df.set(t, D.index.reduce((c, e) => c + (e.n.includes(t) ? 1 : 0), 0)); const d = D.df.get(t); return d ? Math.log(1 + D.index.length / d) : 0; };
  const scored = [];
  for (const e of D.index) {
    let sc = 0, m = 0;
    for (const t of tl) { const s = stem(t); if (e.n.includes(t)) { sc += idf(t); m++; } else if (s !== t && s.length > 2 && e.n.includes(s)) { sc += idf(s) * 0.6; m++; } }
    const pin = e.t.length > 6 && n.includes(e.t) && (hinted.has(e.law.id) || hinted.size === 0);      // «المادة الثامنة من نظام كذا»
    if (pin) sc += 30;
    if (sc > 0 && hinted.has(e.law.id)) sc += 4;
    if (sc > 0 && (pin || m >= 2 || tl.length <= 1 || hinted.has(e.law.id))) scored.push({ e, sc, pin });
  }
  scored.sort((x, y) => y.sc - x.sc);
  const top = scored[0] ? scored[0].sc : 0;
  const chosen = []; let used = 0;
  for (const x of scored.slice(0, 40)) {
    if (x.sc < top * 0.3) break;
    const body = x.e.a.body.slice(0, x.pin ? 4200 : 1600), len = body.length + x.e.law.name.length + x.e.a.title.length + 12;
    if (used + len > CTX_BUDGET) continue;
    used += len; chosen.push({ e: x.e, body, sc: x.sc });
  }
  return chosen;
}
function contextFor(text, prev) {
  const D = load(), chosen = retrieve(text, prev);
  const order = [...new Set(chosen.map((c) => c.e.law.id))];
  chosen.sort((a, b) => order.indexOf(a.e.law.id) - order.indexOf(b.e.law.id) || a.e.i - b.e.i);
  // الصيغة نفسها التي يرسلها الموقع: الخادم يقرأ العناوين 【النظام — المادة】 ليتحقق من أرقام المواد في الجواب
  return '【الأنظمة التي تعرفها، ولا تعرف غيرها】\n' + D.laws.map((l) => l.name).join('؛ ') + '.\n\n'
    + '【نصوص المواد】\n' + (chosen.length ? chosen.map((c) => `【${c.e.law.name} — ${c.e.a.title}】\n${c.body}`).join('\n\n') : '(لا يوجد نص يتعلق بهذا السؤال)');
}

// ---------- مادة اليوم وسؤال اليوم ----------
function daily(day) {
  const D = load();
  const k = Number.isInteger(day) && day > 19000 && day < 40000 ? day : Math.floor((Date.now() + 3 * 3600000) / 86400000);   // رقم اليوم بتوقيت الرياض
  const art = D.daily.length ? D.daily[(k * 7919 + 13) % D.daily.length] : null;
  const q = D.quiz.length ? D.quiz[(k * 104729 + 7) % D.quiz.length] : null;
  return {
    day: k,
    article: art ? { lawId: art.law.id, law: art.law.name, title: art.a.title, body: art.a.body } : null,
    question: q ? { q: q.q, o: q.o, a: q.a, e: q.e || '' } : null,
  };
}

// ---------- الطلبات ----------
const isApp = (req) => req.headers['x-nazih-app'] === APP_KEY;

async function handle(req, res, { readBody, sendJSON, handleChat }) {
  const url = req.url.split('?')[0];
  let body = {};
  try { body = JSON.parse((await readBody(req, 300000)).toString('utf8') || '{}'); } catch { return sendJSON(res, 400, { error: 'bad json' }); }
  const D = load();

  if (url === '/api/app/chat') {
    const msgs = Array.isArray(body.messages) ? body.messages.filter((m) => m && typeof m.content === 'string' && (m.role === 'user' || m.role === 'assistant')).slice(-10) : [];
    const users = msgs.filter((m) => m.role === 'user');
    if (!users.length) return sendJSON(res, 400, { error: 'no question' });
    const context = contextFor(users[users.length - 1].content.slice(0, 1500), users.length > 1 ? users[users.length - 2].content.slice(0, 600) : '');
    return handleChat(req, res, { messages: msgs, context, stream: body.stream === true, note: APP_NOTE });
  }
  if (url === '/api/app/laws') {
    return sendJSON(res, 200, { laws: D.laws.map((l) => ({ id: l.id, name: l.name, year: l.year || '', decree: l.decree || '', count: l.articles.length })) });
  }
  if (url === '/api/app/law') {
    const l = D.laws.find((x) => x.id === body.id);
    if (!l) return sendJSON(res, 404, { error: 'not found' });
    return sendJSON(res, 200, { id: l.id, name: l.name, year: l.year || '', decree: l.decree || '', articles: l.articles.map((a) => ({ title: a.title, chapter: a.chapter || '', body: a.body })) });
  }
  if (url === '/api/app/search') {
    const q = String(body.q || '').slice(0, 200);
    if (q.trim().length < 2) return sendJSON(res, 200, { results: [] });
    return sendJSON(res, 200, { results: retrieve(q, '').slice(0, 12).map((c) => ({ lawId: c.e.law.id, law: c.e.law.name, title: c.e.a.title, body: c.e.a.body.slice(0, 1200) })) });
  }
  if (url === '/api/app/daily') return sendJSON(res, 200, daily(Number(body.day)));
  if (url === '/api/app/quiz') {                       // خمسة أسئلة عشوائية من بنك أسئلة الموقع
    const pool = D.quiz.slice(); const out = [];
    while (out.length < 5 && pool.length) out.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
    return sendJSON(res, 200, { questions: out.map((q) => ({ q: q.q, o: q.o, a: q.a, e: q.e || '' })) });
  }
  return sendJSON(res, 404, { error: 'not found' });
}

module.exports = { isApp, handle, contextFor, retrieve, daily, load };
