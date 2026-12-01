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
 *   POST /api/app/parse   { text, today }        موعد من كلام المستخدم أو من رسالة الموعد (جلسة، مهلة، مهمة)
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

// ---------- قراءة موعد من كلام أو رسالة ----------
/* المستخدم يكتب أو يقول «عندي جلسة الأحد الجاي الساعة ١٠ في المحكمة الإدارية»، أو يلصق رسالة الموعد التي وصلته، فيرجع الخادم حقول الموعد
   ليعبّي بها التطبيق النموذج (والمستخدم يراجعها قبل الحفظ). النموذج يستخرج ما ورد في النص فقط، والتواريخ تُحسب هنا لا في النموذج:
   التاريخ الهجري يُحوَّل بتقويم أم القرى، و«بكرة» و«الأحد الجاي» تُحسب من تاريخ اليوم في جهاز المستخدم. */
const PARSE_PROMPT = `أنت تستخرج بيانات موعد من نص عربي (كلام المستخدم أو رسالة موعد جلسة وصلته). أرجع JSON فقط بلا أي كلام آخر، بهذه الحقول:
{"kind":"session|deadline|task","title":"","court":"","caseNo":"","greg":"","hijri":"","inDays":null,"weekday":null,"nextWeek":false,"time":"","note":""}
- kind: session إذا كان جلسة أو موعداً في محكمة أو لجنة، deadline إذا كان مهلة أو آخر موعد (اعتراض، استئناف، تظلم، رد)، task لغير ذلك.
- title: عنوان قصير بكلام المستخدم (مثل «جلسة دعوى بدل الترحيل»). لا تكتب فيه التاريخ ولا الوقت.
- court: اسم المحكمة أو الدائرة أو الجهة إن ذُكر، وإلا فارغ. caseNo: رقم القضية أو الدعوى أو الطلب إن ذُكر (أرقام فقط)، وإلا فارغ.
- greg: التاريخ الميلادي إن كُتب صريحاً بيومه وشهره، بصيغة YYYY-MM-DD. وإلا فارغ.
- hijri: التاريخ الهجري إن كُتب صريحاً، بصيغة YYYY-MM-DD (السنة تبدأ بـ14). وإلا فارغ.
- inDays: عدد الأيام من اليوم إن قال «اليوم» (0) أو «بكرة/غداً» (1) أو «بعد بكرة» (2) أو «بعد أسبوع» (7) أو «بعد N يوم». وإلا null.
- weekday: رقم يوم الأسبوع إن ذُكر اسمه بلا تاريخ صريح: الأحد 0، الاثنين 1، الثلاثاء 2، الأربعاء 3، الخميس 4، الجمعة 5، السبت 6. وإلا null.
- nextWeek: true إذا قال «الأسبوع الجاي/القادم» مع اليوم. وإلا false.
- time: الوقت بصيغة 24 ساعة HH:MM إن ذُكر («10 الصباح» = 10:00، «3 العصر» = 15:00، «بعد المغرب» اتركه فارغاً). وإلا فارغ.
- note: أي تفصيل آخر مفيد وقصير (مثل «عن بُعد» أو اسم الخصم). وإلا فارغ.
لا تخترع شيئاً لم يرد في النص، ولا تحسب تاريخاً بنفسك.`;
const pad2 = (x) => String(x).padStart(2, '0');
const isoOf = (d) => `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}`;
let HFMT = null;
/** هجري (أم القرى) إلى ميلادي: تقدير ثم بحث في الأيام المجاورة حتى يطابق التقويم. يرجع '' إن لم يطابق. */
function hijriToGreg(hy, hm, hd) {
  try {
    HFMT = HFMT || new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', { day: 'numeric', month: 'numeric', year: 'numeric', timeZone: 'UTC' });
    const est = Date.UTC(622, 6, 19) + Math.round(((hy - 1) * 354.36707 + (hm - 1) * 29.530589 + (hd - 1)) * 86400000);
    for (let k = -6; k <= 6; k++) {
      const d = new Date(est + k * 86400000), p = {};
      for (const x of HFMT.formatToParts(d)) if (x.type !== 'literal') p[x.type] = parseInt(x.value, 10);
      if (p.year === hy && p.month === hm && p.day === hd) return isoOf(d);
    }
  } catch {}
  return '';
}
function resolveParsed(j, todayIso) {
  const okIso = (x) => typeof x === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x);
  const t0 = okIso(todayIso) ? new Date(todayIso + 'T00:00:00Z') : new Date(Math.floor((Date.now() + 3 * 3600000) / 86400000) * 86400000);
  let due = '', from = '';
  if (okIso(j.hijri) && /^14/.test(j.hijri)) { const [y, m, d] = j.hijri.split('-').map(Number); due = hijriToGreg(y, m, d); if (due) from = 'hijri'; }
  if (!due && okIso(j.greg) && /^20/.test(j.greg)) { due = j.greg; from = 'greg'; }
  if (!due && Number.isInteger(j.inDays) && j.inDays >= 0 && j.inDays <= 400) { due = isoOf(new Date(t0.getTime() + j.inDays * 86400000)); from = 'relative'; }
  if (!due && Number.isInteger(j.weekday) && j.weekday >= 0 && j.weekday <= 6) {
    let k = (j.weekday - t0.getUTCDay() + 7) % 7; if (k === 0) k = 7;          // «الأحد» واليوم أحد: الأحد القادم
    if (j.nextWeek === true && k < 7 && j.weekday >= t0.getUTCDay()) k += 7;   // «الأسبوع الجاي» واليوم المذكور ما زال في هذا الأسبوع
    due = isoOf(new Date(t0.getTime() + k * 86400000)); from = 'weekday';
  }
  const str = (x, n) => (typeof x === 'string' ? x.replace(/\s+/g, ' ').trim().slice(0, n) : '');
  const time = /^([01]\d|2[0-3]):[0-5]\d$/.test(j.time || '') ? j.time : '';
  const kind = j.kind === 'session' || j.kind === 'deadline' || j.kind === 'task' ? j.kind : time ? 'task' : 'deadline';
  return { kind, title: str(j.title, 80), court: str(j.court, 60), caseNo: str(j.caseNo, 30).replace(/[^\d٠-٩\/-]/g, ''), due, time, note: str(j.note, 120), from };
}
async function parseAppointment(text, todayIso, chatCall) {
  const t0 = /^\d{4}-\d{2}-\d{2}$/.test(todayIso || '') ? todayIso : isoOf(new Date(Date.now() + 3 * 3600000));
  const r = await chatCall([{ role: 'system', content: PARSE_PROMPT }, { role: 'user', content: `تاريخ اليوم: ${t0}\nالنص:\n"""\n${text}\n"""` }], false, AbortSignal.timeout(20000));
  if (!r || !r.ok) throw new Error('parse upstream');
  const data = await r.json();
  const raw = String(data.choices?.[0]?.message?.content || '');
  const m = raw.match(/\{[\s\S]*\}/);
  if (!m) throw new Error('parse: no json');
  return resolveParsed(JSON.parse(m[0]), t0);
}

// ---------- الطلبات ----------
const isApp = (req) => req.headers['x-nazih-app'] === APP_KEY;

async function handle(req, res, { readBody, sendJSON, handleChat, chatCall }) {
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
  if (url === '/api/app/parse') {                      // موعد من كلام المستخدم أو رسالة الموعد
    const text = typeof body.text === 'string' ? body.text.trim().slice(0, 1500) : '';
    if (text.length < 4) return sendJSON(res, 400, { error: 'اكتب الموعد أو الصق رسالته' });
    try { return sendJSON(res, 200, await parseAppointment(text, typeof body.today === 'string' ? body.today : '', chatCall)); }
    catch (e) { console.log('app-api parse:', String(e && e.message).slice(0, 120)); return sendJSON(res, 502, { error: 'تعذّر قراءة الموعد، عبّه يدوياً' }); }
  }
  if (url === '/api/app/daily') return sendJSON(res, 200, daily(Number(body.day)));
  if (url === '/api/app/quiz') {                       // خمسة أسئلة عشوائية من بنك أسئلة الموقع
    const pool = D.quiz.slice(); const out = [];
    while (out.length < 5 && pool.length) out.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
    return sendJSON(res, 200, { questions: out.map((q) => ({ q: q.q, o: q.o, a: q.a, e: q.e || '' })) });
  }
  return sendJSON(res, 404, { error: 'not found' });
}

module.exports = { isApp, handle, contextFor, retrieve, daily, load, hijriToGreg, resolveParsed };
