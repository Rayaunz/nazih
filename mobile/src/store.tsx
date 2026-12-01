import React, { createContext, useContext, useEffect, useMemo, useRef, useState, useCallback } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Msg, Daily, Hit } from './api';
import { today } from './api';
import * as notify from './notify';

export type Thread = { id: string; title: string; at: number; msgs: Msg[] };
export type Check = { t: string; done: boolean };
/** موعد على الخط الزمني: مهلة نظامية، أو تذكير مهمة، أو جلسة (لها محكمة ورقم قضية وتنبيهات متدرجة وقائمة تحضير). */
export type Deadline = { id: string; title: string; due: string; note?: string; notif: string[]; kind?: 'deadline' | 'task' | 'session'; time?: string; done?: boolean; court?: string; caseNo?: string; remind?: number[]; checklist?: Check[] };
export type SessionInput = { title: string; due: string; time: string; court?: string; caseNo?: string; note?: string; remind: number[]; checklist: string[] };
export type DailyState = { day: number; data: Daily | null; read: boolean; pick: number | null };
export type Saved = Hit & { id: string };
export type Settings = { dailyOn: boolean; hour: number; minute: number; dailyId?: string; briefOn?: boolean; briefHour?: number; briefIds?: string[] };
type State = {
  threads: Thread[]; deadlines: Deadline[]; daily: DailyState; saved: Saved[];
  streak: number; lastDone: number; points: number; doneDays: number[]; settings: Settings;
};
const EMPTY: State = {
  threads: [], deadlines: [], daily: { day: 0, data: null, read: false, pick: null }, saved: [],
  streak: 0, lastDone: 0, points: 0, doneDays: [], settings: { dailyOn: false, hour: 8, minute: 0 },
};
const KEY = 'nazih.state.v1';
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

type Store = State & {
  ready: boolean;
  /** السلسلة الحالية (تصير صفراً إذا فات يوم). */
  liveStreak: number;
  saveThread: (t: Thread) => void;
  removeThread: (id: string) => void;
  addDeadline: (title: string, due: string, note?: string, task?: { time: string }) => Promise<void>;
  addSession: (x: SessionInput) => Promise<void>;
  toggleCheck: (id: string, index: number) => void;
  setNote: (id: string, note: string) => void;
  setBrief: (on: boolean, hour?: number) => Promise<boolean>;
  toggleDone: (id: string) => void;
  removeDeadline: (id: string) => void;
  setDailyData: (d: Daily) => void;
  markRead: () => void;
  answer: (pick: number) => void;
  toggleSaved: (h: Hit) => void;
  isSaved: (h: Hit) => boolean;
  setDailyReminder: (on: boolean, hour?: number, minute?: number) => Promise<boolean>;
  wipe: () => void;
};
const Ctx = createContext<Store | null>(null);
export const useStore = () => { const s = useContext(Ctx); if (!s) throw new Error('no store'); return s; };
const savedKey = (h: Hit) => h.lawId + '|' + h.title;

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [s, setS] = useState<State>(EMPTY);
  const [ready, setReady] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const briefRef = useRef<string[]>([]);       // إشعارات ملخص الصباح المجدولة الآن

  useEffect(() => {
    AsyncStorage.getItem(KEY).then((raw) => {
      if (raw) { try { const p = JSON.parse(raw); briefRef.current = Array.isArray(p.settings?.briefIds) ? p.settings.briefIds : []; setS({ ...EMPTY, ...p, settings: { ...EMPTY.settings, ...(p.settings || {}) } }); } catch {} }
    }).finally(() => setReady(true));
  }, []);
  useEffect(() => {
    if (!ready) return;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => { AsyncStorage.setItem(KEY, JSON.stringify(s)).catch(() => {}); }, 350);
  }, [s, ready]);

  // إكمال اليوم = قراءة المادة + جواب السؤال
  const finish = (st: State): State => {
    const d = st.daily;
    if (!d.read || d.pick === null || st.lastDone === d.day) return st;
    const streak = st.lastDone === d.day - 1 ? st.streak + 1 : 1;
    return { ...st, streak, lastDone: d.day, doneDays: [...st.doneDays.filter((x) => x > d.day - 60), d.day] };
  };

  const saveThread = useCallback((t: Thread) => setS((p) => ({ ...p, threads: [t, ...p.threads.filter((x) => x.id !== t.id)].slice(0, 60) })), []);
  const removeThread = useCallback((id: string) => setS((p) => ({ ...p, threads: p.threads.filter((x) => x.id !== id) })), []);
  const addDeadline = useCallback(async (title: string, due: string, note?: string, task?: { time: string }) => {
    const ok = await notify.allowed(true);
    const notif = !ok ? [] : task ? await notify.scheduleTask(title, due, task.time) : await notify.scheduleDeadline(title, due);
    const item: Deadline = { id: uid(), title, due, note, notif, kind: task ? 'task' : 'deadline', time: task?.time };
    setS((p) => ({ ...p, deadlines: [...p.deadlines, item].sort((a, b) => (a.due + (a.time || '')).localeCompare(b.due + (b.time || ''))) }));
  }, []);
  const byTime = (a: Deadline, b: Deadline) => (a.due + (a.time || '')).localeCompare(b.due + (b.time || ''));
  const addSession = useCallback(async (x: SessionInput) => {
    const ok = await notify.allowed(true);
    const notif = ok ? await notify.scheduleSession(x.title, x.due, x.time, x.remind, x.court) : [];
    const item: Deadline = { id: uid(), kind: 'session', title: x.title, due: x.due, time: x.time, court: x.court, caseNo: x.caseNo, note: x.note, remind: x.remind, notif, checklist: x.checklist.map((t) => ({ t, done: false })) };
    setS((p) => ({ ...p, deadlines: [...p.deadlines, item].sort(byTime) }));
  }, []);
  const toggleCheck = useCallback((id: string, index: number) => setS((p) => ({ ...p, deadlines: p.deadlines.map((d) => (d.id !== id || !d.checklist ? d : { ...d, checklist: d.checklist.map((c, i) => (i === index ? { ...c, done: !c.done } : c)) })) })), []);
  const setNote = useCallback((id: string, note: string) => setS((p) => ({ ...p, deadlines: p.deadlines.map((d) => (d.id === id ? { ...d, note: note.trim() || undefined } : d)) })), []);
  const setBrief = useCallback(async (on: boolean, hour?: number) => {
    if (on && !(await notify.allowed(true))) { setS((p) => ({ ...p, settings: { ...p.settings, briefOn: false } })); return false; }
    setS((p) => ({ ...p, settings: { ...p.settings, briefOn: on, briefHour: hour ?? p.settings.briefHour ?? 7 } }));
    return true;
  }, []);
  const toggleDone = useCallback((id: string) => setS((p) => ({
    ...p, deadlines: p.deadlines.map((d) => { if (d.id !== id) return d; if (!d.done) notify.cancel(d.notif); return { ...d, done: !d.done, notif: d.done ? d.notif : [] }; }),
  })), []);
  const removeDeadline = useCallback((id: string) => setS((p) => {
    const d = p.deadlines.find((x) => x.id === id); if (d) notify.cancel(d.notif);
    return { ...p, deadlines: p.deadlines.filter((x) => x.id !== id) };
  }), []);
  const setDailyData = useCallback((data: Daily) => setS((p) => (p.daily.day === data.day ? { ...p, daily: { ...p.daily, data } } : { ...p, daily: { day: data.day, data, read: false, pick: null } })), []);
  const markRead = useCallback(() => setS((p) => (p.daily.read ? p : finish({ ...p, points: p.points + 10, daily: { ...p.daily, read: true } }))), []);
  const answer = useCallback((pick: number) => setS((p) => {
    if (p.daily.pick !== null || !p.daily.data?.question) return p;
    const ok = pick === p.daily.data.question.a;
    return finish({ ...p, points: p.points + (ok ? 20 : 5), daily: { ...p.daily, pick } });
  }), []);
  const toggleSaved = useCallback((h: Hit) => setS((p) => {
    const k = savedKey(h), has = p.saved.some((x) => savedKey(x) === k);
    return { ...p, saved: has ? p.saved.filter((x) => savedKey(x) !== k) : [{ ...h, id: uid() }, ...p.saved].slice(0, 200) };
  }), []);
  const setDailyReminder = useCallback(async (on: boolean, hour?: number, minute?: number) => {
    const cur = s.settings; const h = hour ?? cur.hour, m = minute ?? cur.minute;
    await notify.cancel([cur.dailyId]);
    if (!on) { setS((p) => ({ ...p, settings: { ...p.settings, dailyOn: false, dailyId: undefined, hour: h, minute: m } })); return true; }
    if (!(await notify.allowed(true))) { setS((p) => ({ ...p, settings: { ...p.settings, dailyOn: false, dailyId: undefined } })); return false; }
    const dailyId = await notify.scheduleDaily(h, m);
    setS((p) => ({ ...p, settings: { ...p.settings, dailyOn: !!dailyId, hour: h, minute: m, dailyId } }));
    return !!dailyId;
  }, [s.settings]);
  const wipe = useCallback(() => { notify.cancel([s.settings.dailyId, ...briefRef.current, ...s.deadlines.flatMap((d) => d.notif)]); briefRef.current = []; setS(EMPTY); }, [s.settings.dailyId, s.deadlines]);

  /* ملخص الصباح: إشعار لكل يوم فيه موعد خلال الأسبوع القادم. يُعاد حسابه كلما تغيّرت المواعيد أو فُتح التطبيق، فيبقى الأسبوع القادم مغطّى. */
  const briefKey = JSON.stringify(s.deadlines.map((d) => [d.id, d.due, d.time, d.done, d.title]));
  const briefOn = !!s.settings.briefOn, briefHour = s.settings.briefHour ?? 7;
  useEffect(() => {
    if (!ready) return;
    let dead = false;
    const t = setTimeout(async () => {
      const old = briefRef.current; briefRef.current = [];
      await notify.cancel(old);
      const ids = briefOn && (await notify.allowed(false)) ? await notify.scheduleBriefs(s.deadlines, briefHour) : [];
      if (dead) { notify.cancel(ids); return; }
      briefRef.current = ids;
      setS((p) => ((p.settings.briefIds || []).join() === ids.join() ? p : { ...p, settings: { ...p.settings, briefIds: ids } }));
    }, 900);
    return () => { dead = true; clearTimeout(t); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, briefKey, briefOn, briefHour]);

  const value = useMemo<Store>(() => {
    const t = today();
    return {
      ...s, ready,
      liveStreak: s.lastDone >= t - 1 ? s.streak : 0,
      saveThread, removeThread, addDeadline, addSession, toggleCheck, setNote, setBrief, toggleDone, removeDeadline, setDailyData, markRead, answer, toggleSaved,
      isSaved: (h: Hit) => s.saved.some((x) => savedKey(x) === savedKey(h)),
      setDailyReminder, wipe,
    };
  }, [s, ready, saveThread, removeThread, addDeadline, addSession, toggleCheck, setNote, setBrief, toggleDone, removeDeadline, setDailyData, markRead, answer, toggleSaved, setDailyReminder, wipe]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
