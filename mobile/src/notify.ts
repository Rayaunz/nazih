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
