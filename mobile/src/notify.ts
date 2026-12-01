import * as N from 'expo-notifications';

N.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
});

export async function allowed(askUser: boolean): Promise<boolean> {
  try {
    const cur = await N.getPermissionsAsync();
    if (cur.granted) return true;
    if (!askUser || !cur.canAskAgain) return false;
    return (await N.requestPermissionsAsync()).granted;
  } catch { return false; }
}

export async function cancel(ids: (string | undefined)[]) {
  for (const id of ids) if (id) { try { await N.cancelScheduledNotificationAsync(id); } catch {} }
}

/** تذكير يومي بمادة اليوم وسؤال اليوم. */
export async function scheduleDaily(hour: number, minute: number): Promise<string | undefined> {
  try {
    return await N.scheduleNotificationAsync({
      content: { title: 'نزيه اليومي', body: 'وصلتك مادة اليوم وسؤال اليوم. دقيقتين وتكمل يومك.' },
      trigger: { type: N.SchedulableTriggerInputTypes.DAILY, hour, minute },
    });
  } catch { return undefined; }
}

/** تذكير مهمة: إشعار واحد في وقتها بالضبط. */
export async function scheduleTask(title: string, due: string, time: string): Promise<string[]> {
  const [y, m, d] = due.split('-').map(Number); const [h, mi] = time.split(':').map(Number);
  const at = new Date(y, m - 1, d, h, mi, 0);
  if (at.getTime() <= Date.now() + 30000) return [];
  try { return [await N.scheduleNotificationAsync({ content: { title: 'تذكير مهمة', body: title }, trigger: { type: N.SchedulableTriggerInputTypes.DATE, date: at } })]; }
  catch { return []; }
}

export const parseDue = (due: string) => { const [y, m, d] = due.split('-').map(Number); return new Date(y, m - 1, d, 9, 0, 0); };
export const daysLeft = (due: string) => { const a = parseDue(due); a.setHours(0, 0, 0, 0); const b = new Date(); b.setHours(0, 0, 0, 0); return Math.round((a.getTime() - b.getTime()) / 86400000); };

/** تذكيران لكل مهلة: قبلها بثلاثة أيام وقبلها بيوم، الساعة 9 صباحاً. */
export async function scheduleDeadline(title: string, due: string): Promise<string[]> {
  const ids: string[] = [];
  for (const before of [3, 1]) {
    const at = parseDue(due); at.setDate(at.getDate() - before);
    if (at.getTime() <= Date.now() + 60000) continue;
    try {
      ids.push(await N.scheduleNotificationAsync({
        content: { title: before === 1 ? 'باقي يوم واحد' : 'باقي ثلاثة أيام', body: title },
        trigger: { type: N.SchedulableTriggerInputTypes.DATE, date: at },
      }));
    } catch {}
  }
  return ids;
}

/* ---------- الجلسات: تنبيهات متدرجة ---------- */
const AR_D = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];
const arNum = (v: string | number) => String(v).replace(/[0-9]/g, (d) => AR_D[Number(d)]);
const clock = (hhmm: string) => { const [h, m] = hhmm.split(':').map(Number); return `${arNum(h % 12 || 12)}:${arNum(String(m).padStart(2, '0'))} ${h < 12 ? 'ص' : 'م'}`; };
export const atTime = (due: string, time: string) => { const [y, m, d] = due.split('-').map(Number); const [h, mi] = time.split(':').map(Number); return new Date(y, m - 1, d, h, mi, 0); };
/** خيارات التنبيه قبل الجلسة (بالدقائق). */
export const REMIND: { m: number; label: string; head: string }[] = [
  { m: 10080, label: 'قبلها بأسبوع', head: 'جلستك بعد أسبوع' },
  { m: 1440, label: 'قبلها بيوم', head: 'جلستك بكرة' },
  { m: 120, label: 'قبلها بساعتين', head: 'جلستك بعد ساعتين' },
  { m: 60, label: 'قبلها بساعة', head: 'جلستك بعد ساعة' },
];
/** تنبيه لكل مدة اختارها المستخدم قبل الجلسة. ما فات وقته لا يُجدول. */
export async function scheduleSession(title: string, due: string, time: string, remind: number[], where?: string): Promise<string[]> {
  const ids: string[] = [], when = atTime(due, time).getTime();
  for (const r of REMIND) {
    if (!remind.includes(r.m)) continue;
    const at = when - r.m * 60000;
    if (at <= Date.now() + 30000) continue;
    try {
      ids.push(await N.scheduleNotificationAsync({
        content: { title: r.head, body: `${title} · ${clock(time)}${where ? ' · ' + where : ''}` },
        trigger: { type: N.SchedulableTriggerInputTypes.DATE, date: new Date(at) },
      }));
    } catch {}
  }
  return ids;
}

/* ---------- ملخص الصباح ---------- */
type BriefItem = { title: string; due: string; time?: string; kind?: string; done?: boolean };
const isoDay = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
/** نص ملخص يوم واحد، أو نص فارغ إن لم يكن فيه شيء. */
export function briefFor(items: BriefItem[], day: string): string {
  const mine = items.filter((x) => !x.done && x.due === day).sort((a, b) => (a.time || '').localeCompare(b.time || ''));
  const parts = mine.map((x) => (x.kind === 'session' ? `جلسة ${x.time ? clock(x.time) + ': ' : ''}${x.title}` : x.kind === 'task' ? `${x.time ? clock(x.time) + ' ' : ''}${x.title}` : `آخر يوم: ${x.title}`));
  const base = parseDue(day).getTime();
  for (const x of items) {
    if (x.done || x.kind === 'task' || x.due <= day) continue;
    const left = Math.round((parseDue(x.due).getTime() - base) / 86400000);
    if (left >= 1 && left <= 3) parts.push(`باقي ${left === 1 ? 'يوم' : left === 2 ? 'يومان' : 'ثلاثة أيام'} على ${x.title}`);
  }
  return parts.slice(0, 4).join(' · ');
}
/** إشعار صباحي لكل يوم فيه موعد خلال الأسبوع القادم (يُعاد حسابه كلما تغيّرت المواعيد أو فُتح التطبيق). */
export async function scheduleBriefs(items: BriefItem[], hour: number): Promise<string[]> {
  const ids: string[] = [];
  for (let k = 0; k < 7; k++) {
    const d = new Date(); d.setDate(d.getDate() + k); d.setHours(hour, 0, 0, 0);
    if (d.getTime() <= Date.now() + 60000) continue;
    const body = briefFor(items, isoDay(d));
    if (!body) continue;
    try { ids.push(await N.scheduleNotificationAsync({ content: { title: 'ملخص يومك', body }, trigger: { type: N.SchedulableTriggerInputTypes.DATE, date: d } })); } catch {}
  }
  return ids;
}
