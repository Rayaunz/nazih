import { fetch as xfetch } from 'expo/fetch';
import { File, Paths } from 'expo-file-system';

/** عنوان موقع نزيه: عقل نزيه والأنظمة والأسئلة كلها تأتي منه. */
export const BASE = process.env.EXPO_PUBLIC_NAZIH_BASE || 'https://nazih.onrender.com';
const APP_KEY = 'nazih-ios-v1';
const H = { 'Content-Type': 'application/json', 'X-Nazih-App': APP_KEY };

export type Msg = { role: 'user' | 'assistant'; content: string; voice?: boolean; tips?: string[] };
export type LawInfo = { id: string; name: string; year: string; decree: string; count: number };
export type Article = { title: string; chapter?: string; body: string };
export type Hit = { lawId: string; law: string; title: string; body: string };
export type Daily = { day: number; article: Hit | null; question: { q: string; o: string[]; a: number; e: string } | null };

async function post<R>(path: string, body: unknown, ms = 20000): Promise<R> {
  const ac = new AbortController();
  const t = setTimeout(() => ac.abort(), ms);
  try {
    const r = await fetch(BASE + path, { method: 'POST', headers: H, body: JSON.stringify(body ?? {}), signal: ac.signal });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error((data as any)?.error || `خطأ ${r.status}`);
    return data as R;
  } finally { clearTimeout(t); }
}

export const getLaws = () => post<{ laws: LawInfo[] }>('/api/app/laws', {}).then((d) => d.laws);
export const getLaw = (id: string) => post<{ id: string; name: string; year: string; decree: string; articles: Article[] }>('/api/app/law', { id });
export const searchLaws = (q: string) => post<{ results: Hit[] }>('/api/app/search', { q }).then((d) => d.results);
export const getDaily = (day: number) => post<Daily>('/api/app/daily', { day });

export type Parsed = { kind: 'session' | 'deadline' | 'task'; title: string; court: string; caseNo: string; due: string; time: string; note: string };
/** يقرأ موعداً من كلام المستخدم أو من رسالة الموعد. `todayIso` تاريخ اليوم في الجهاز، لتُحسب منه «بكرة» و«الأحد الجاي». */
export const parseAppointment = (text: string, todayIso: string) => post<Parsed>('/api/app/parse', { text, today: todayIso }, 25000);

/** السطر الأخير الذي يبدأ بـ § يحمل سؤالين مقترحين للمتابعة. */
export function splitReply(raw: string): { text: string; tips: string[] } {
  const [answer, extra = ''] = raw.split('§');
  const tips = extra.split('|').map((x) => x.trim().replace(/^[-•\s]+/, '')).filter((x) => x.length > 3 && x.length < 70).slice(0, 2);
  return { text: answer.trim(), tips };
}

/** يسأل نزيه ويعرض الجواب كلمة بكلمة فور وصوله. */
export async function ask(messages: Msg[], onText: (soFar: string) => void, signal?: AbortSignal): Promise<{ text: string; tips: string[] }> {
  const body = JSON.stringify({ messages: messages.slice(-10).map((m) => ({ role: m.role, content: m.content })), stream: true });
  const r = await xfetch(BASE + '/api/app/chat', { method: 'POST', headers: H, body, signal });
  if (!r.ok) {
    const data: any = await r.json().catch(() => ({}));
    throw new Error(data?.error || (r.status === 429 ? 'طلبات كثيرة، حاول بعد قليل' : 'تعذّر الوصول إلى نزيه'));
  }
  let raw = '';
  const reader = r.body?.getReader();
  if (reader) {
    const dec = new TextDecoder();
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      raw += dec.decode(value, { stream: true });
      onText(splitReply(raw).text);
    }
  } else {
    raw = await r.text();
  }
  const out = splitReply(raw);
  if (!out.text) throw new Error('ما وصل جواب، حاول مرة ثانية');
  return out;
}

/** يحوّل التسجيل الصوتي إلى نص عبر الموقع. */
export async function transcribe(uri: string): Promise<string> {
  const file = new File(uri);
  const res = await file.upload(BASE + '/api/stt', { httpMethod: 'POST', headers: { 'Content-Type': 'audio/mp4', 'X-Nazih-App': APP_KEY } });
  let data: any = {};
  try { data = JSON.parse(res.body); } catch {}
  try { file.delete(); } catch {}
  if (res.status !== 200) throw new Error(res.status === 400 ? 'التسجيل قصير جداً' : 'تعذّر تحويل الصوت إلى نص');
  return String(data.text || '').trim();
}

/** ينزّل نطق الجواب بصوت نزيه ويرجع مسار الملف. */
export async function speak(text: string): Promise<string> {
  const r = await xfetch(BASE + '/api/tts', { method: 'POST', headers: H, body: JSON.stringify({ text: text.slice(0, 1400) }) });
  if (!r.ok) throw new Error('تعذّر تشغيل الصوت');
  const bytes = new Uint8Array(await r.arrayBuffer());
  const file = new File(Paths.cache, `nazih-say-${Date.now()}.mp3`);
  file.create({ overwrite: true });
  file.write(bytes);
  return file.uri;
}

/** رقم اليوم بتوقيت الرياض (يتطابق مع الخادم). */
export const today = () => Math.floor((Date.now() + 3 * 3600000) / 86400000);
