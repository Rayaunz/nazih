import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View, Pressable, StyleSheet, ScrollView, TextInput, ActivityIndicator, Alert, KeyboardAvoidingView, Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAudioRecorder, RecordingPresets, requestRecordingPermissionsAsync, setAudioModeAsync } from 'expo-audio';
import * as Haptics from 'expo-haptics';
import { C, T, F, ar } from '../theme';
import { IMic, IStop, ICheck } from '../icons';
import { Btn, Page, Ring, tap, iso, niceDate, niceTime, hijri } from '../ui';
import { useNav } from '../nav';
import { useStore } from '../store';
import { parseAppointment, transcribe } from '../api';
import { REMIND, atTime, daysLeft } from '../notify';

const pad = (ins: { bottom: number }) => ({ padding: 20, paddingBottom: ins.bottom + 24, gap: 14 });
const MAX_REC = 60;

/* ---------- إضافة سريعة: اكتب، الصق رسالة الموعد، أو قل بصوتك ---------- */
export function QuickAdd({ autoMic }: { autoMic?: boolean }) {
  const nav = useNav(); const ins = useSafeAreaInsets();
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [rec, setRec] = useState(false);
  const [hearing, setHearing] = useState(false);
  const [secs, setSecs] = useState(0);
  const [err, setErr] = useState('');
  const tick = useRef<ReturnType<typeof setInterval> | null>(null);
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  useEffect(() => () => { if (tick.current) clearInterval(tick.current); }, []);

  const read = useCallback(async (raw: string) => {
    const q = raw.trim();
    if (q.length < 4 || busy) return;
    setBusy(true); setErr('');
    try {
      const p = await parseAppointment(q, iso(new Date()));
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      nav.pop();
      nav.push({ name: 'addDeadline', kind: p.kind, title: p.title || q.slice(0, 60), due: p.due || undefined, time: p.time || undefined, court: p.court, caseNo: p.caseNo, note: p.note });
    } catch (e: any) { setErr(e?.message || 'تعذّر قراءة الموعد. تأكد من الإنترنت، أو عبّه يدوياً.'); }
    finally { setBusy(false); }
  }, [busy, nav]);

  const stopRec = useCallback(async (cancel = false) => {
    if (tick.current) { clearInterval(tick.current); tick.current = null; }
    setRec(false);
    try { await recorder.stop(); } catch {}
    setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true }).catch(() => {});
    const uri = recorder.uri;
    if (cancel || !uri) return;
    setHearing(true); setErr('');
    try {
      const said = await transcribe(uri);
      if (said) { setText(said); await read(said); } else setErr('ما سمعت كلاماً واضحاً. جرّب مرة ثانية وقرّب الجوال.');
    } catch (e: any) { setErr(e?.message || 'تعذّر تحويل الصوت إلى نص'); }
    finally { setHearing(false); }
  }, [recorder, read]);

  const startRec = useCallback(async () => {
    if (busy || hearing || rec) return;
    setErr('');
    const perm = await requestRecordingPermissionsAsync();
    if (!perm.granted) { setErr('فعّل إذن المايكروفون لنزيه من إعدادات الجهاز عشان تضيف بصوتك.'); return; }
    try {
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await recorder.prepareToRecordAsync();
      recorder.record();
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
      setSecs(0); setRec(true);
      tick.current = setInterval(() => setSecs((x) => x + 1), 1000);
    } catch { setErr('تعذّر بدء التسجيل'); }
  }, [busy, hearing, rec, recorder]);

  useEffect(() => { if (rec && secs >= MAX_REC) stopRec(); }, [rec, secs, stopRec]);
  useEffect(() => { if (autoMic) startRec(); /* مرة واحدة عند الفتح */ // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const working = busy || hearing;
  return (
    <Page title="إضافة سريعة" sub="نزيه يقرأ الموعد ويعبّيه لك">
      <KeyboardAvoidingView style={st.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={pad(ins)} keyboardShouldPersistTaps="handled">
          <T size={14} color={C.sub}>اكتب الموعد بكلامك، أو الصق رسالة الموعد اللي وصلتك، أو اضغط المايك وقله.</T>
          <TextInput
            value={text} onChangeText={setText} multiline editable={!working && !rec} maxLength={1500} textAlignVertical="top"
            placeholder={'مثل: عندي جلسة الأحد الجاي الساعة ١٠ الصباح في المحكمة الإدارية بالرياض، القضية رقم ٤٥٦٧'}
            placeholderTextColor={C.sub} accessibilityLabel="نص الموعد" style={st.box}
          />
          <View style={st.micRow}>
            <Pressable accessibilityRole="button" accessibilityLabel={rec ? 'إيقاف التسجيل' : 'قل الموعد بصوتك'} disabled={working}
              onPress={() => (rec ? stopRec() : startRec())} style={({ pressed }) => [st.mic, rec && st.micOn, { opacity: working ? 0.45 : pressed ? 0.8 : 1 }]}>
              {rec ? <IStop size={26} color={C.white} /> : <IMic size={28} color={C.ink} />}
            </Pressable>
            <View style={st.flex}>
              <T w="b" size={15}>{rec ? `أسمعك… ${ar(secs)} ث` : hearing ? 'أحوّل كلامك إلى نص…' : 'قله بصوتك'}</T>
              <T size={12} color={C.sub}>{rec ? 'اضغط للإيقاف إذا خلصت' : 'اذكر اليوم والوقت والمحكمة'}</T>
            </View>
            {rec ? <Pressable accessibilityRole="button" hitSlop={8} onPress={() => stopRec(true)} style={st.link}><T w="b" size={13} color={C.sub}>إلغاء</T></Pressable> : null}
          </View>
          {err ? <T size={13} color={C.red}>{err}</T> : null}
          {busy ? (
            <View style={st.wait}><ActivityIndicator color={C.gold} /><T size={14} color={C.sub}>نزيه يقرأ الموعد…</T></View>
          ) : (
            <Btn label="اقرأ الموعد" disabled={text.trim().length < 4 || working || rec} onPress={() => read(text)} />
          )}
          <Btn label="أعبّيه يدوياً" kind="line" disabled={working || rec} onPress={() => { nav.pop(); nav.push({ name: 'addDeadline', kind: 'session', title: text.trim().slice(0, 60) || undefined }); }} />
          <T size={12} color={C.sub} center>تراجع البيانات قبل الحفظ. النص يُرسل لخادم نزيه لقراءته فقط ولا يُحفظ فيه.</T>
        </ScrollView>
      </KeyboardAvoidingView>
    </Page>
  );
}

/* ---------- صفحة الجلسة: العدّاد، قائمة التحضير، الملاحظة ---------- */
export function SessionDetail({ id }: { id: string }) {
  const nav = useNav(); const s = useStore(); const ins = useSafeAreaInsets();
  const d = s.deadlines.find((x) => x.id === id);
  const [note, setNote] = useState(d?.note || '');
  const [, force] = useState(0);
  useEffect(() => { const t = setInterval(() => force((x) => x + 1), 60000); return () => clearInterval(t); }, []);
  useEffect(() => { if (!d) nav.pop(); }, [d, nav]);
  if (!d) return null;

  const time = d.time || '09:00', list = d.checklist || [], doneN = list.filter((c) => c.done).length;
  const left = daysLeft(d.due), mins = Math.round((atTime(d.due, time).getTime() - Date.now()) / 60000);
  const past = mins < 0 || !!d.done;
  const count = d.done ? 'تمت الجلسة' : mins < 0 ? 'انتهى موعدها' : mins < 60 ? `باقي ${ar(Math.max(mins, 1))} دقيقة` : left === 0 ? `اليوم · باقي ${ar(Math.round(mins / 60))} ساعة` : left === 1 ? 'بكرة' : `باقي ${ar(left)} يوماً`;
  const tone = past ? C.sub : left <= 1 ? C.red : left <= 7 ? C.gold : C.ok;
  const remind = REMIND.filter((r) => (d.remind || []).includes(r.m)).map((r) => r.label);
  const remove = () => Alert.alert('حذف الجلسة', `تبي تحذف «${d.title}»؟ تنحذف تنبيهاتها معها.`, [{ text: 'إلغاء', style: 'cancel' }, { text: 'حذف', style: 'destructive', onPress: () => { s.removeDeadline(d.id); } }]);
  const again = () => nav.push({ name: 'addDeadline', kind: 'session', title: d.title, court: d.court, caseNo: d.caseNo, time });
  const prepQ = `كيف أحضّر لجلسة «${d.title}»${d.court ? ' أمام ' + d.court : ''}؟ وش أهم ما أراجعه قبلها؟`;

  return (
    <Page title="الجلسة" sub={d.court || undefined}>
      <KeyboardAvoidingView style={st.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={pad(ins)} keyboardShouldPersistTaps="handled">
          <View style={st.hero}>
            <Ring size={84} stroke={7} value={list.length ? doneN / list.length : d.done ? 1 : 0} color={tone}>
              <T w="b" size={15} color={tone}>{list.length ? `${ar(doneN)}/${ar(list.length)}` : d.done ? '✓' : '—'}</T>
            </Ring>
            <View style={st.flex}>
              <T w="b" size={18} style={d.done ? st.struck : undefined}>{d.title}</T>
              <T w="b" size={14} color={tone}>{count}</T>
            </View>
          </View>

          <View style={st.card}>
            <Row k="التاريخ" v={niceDate(d.due)} />
            {hijri(d.due) ? <Row k="الهجري" v={hijri(d.due)} gold /> : null}
            <Row k="الوقت" v={niceTime(time)} />
            {d.court ? <Row k="المحكمة" v={d.court} /> : null}
            {d.caseNo ? <Row k="رقم القضية" v={ar(d.caseNo)} /> : null}
            <Row k="التنبيهات" v={past ? '—' : remind.length ? remind.join('، ') : 'بدون تنبيه'} last />
          </View>

          {list.length ? (
            <View style={st.card}>
              <T w="b" size={15} style={{ marginBottom: 4 }}>قائمة التحضير</T>
              {list.map((c, i) => (
                <Pressable key={i} accessibilityRole="checkbox" accessibilityState={{ checked: c.done }} onPress={() => { tap(); s.toggleCheck(d.id, i); }} style={st.checkRow}>
                  <View style={[st.box2, c.done && st.box2On]}>{c.done ? <ICheck size={16} color={C.ink} sw={2.8} /> : null}</View>
                  <T size={14.5} color={c.done ? C.sub : C.text} style={[st.flex, c.done ? st.struck : undefined]}>{c.t}</T>
                </Pressable>
              ))}
            </View>
          ) : null}

          <View>
            <T w="s" size={13} color={C.sub} style={{ marginBottom: 6 }}>ملاحظاتك عن الجلسة</T>
            <TextInput value={note} onChangeText={setNote} onBlur={() => s.setNote(d.id, note)} multiline maxLength={400} textAlignVertical="top"
              placeholder="وش صار في الجلسة؟ وش المطلوب للجلسة القادمة؟" placeholderTextColor={C.sub} accessibilityLabel="ملاحظات الجلسة" style={[st.box, { minHeight: 96 }]} />
          </View>

          <Btn label="اسأل نزيه عن التحضير" kind="soft" onPress={() => { s.setNote(d.id, note); nav.push({ name: 'chat', seed: prepQ }); }} />
          {d.done ? <Btn label="سجّل الجلسة القادمة" onPress={again} /> : <Btn label="تمت الجلسة" onPress={() => { s.setNote(d.id, note); s.toggleDone(d.id); Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {}); }} />}
          <Btn label="حذف الجلسة" kind="line" onPress={remove} />
        </ScrollView>
      </KeyboardAvoidingView>
    </Page>
  );
}

function Row({ k, v, gold, last }: { k: string; v: string; gold?: boolean; last?: boolean }) {
  return (
    <View style={[st.row, !last && st.rowLine]}>
      <T size={13} color={C.sub}>{k}</T>
      <T w="s" size={14} color={gold ? C.gold : C.text} style={st.val}>{v}</T>
    </View>
  );
}

const st = StyleSheet.create({
  flex: { flex: 1 },
  box: { minHeight: 132, borderRadius: 16, borderWidth: 1, borderColor: C.line2, backgroundColor: C.card, paddingHorizontal: 16, paddingTop: 14, paddingBottom: 14, fontFamily: F.r, fontSize: 15, lineHeight: 26, color: C.text, writingDirection: 'rtl' },
  micRow: { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: C.card, borderRadius: 20, borderWidth: 1, borderColor: C.line, padding: 12 },
  mic: { width: 60, height: 60, borderRadius: 30, backgroundColor: C.gold, alignItems: 'center', justifyContent: 'center' },
  micOn: { backgroundColor: '#B3403A' },
  link: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 6 },
  wait: { minHeight: 50, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 },
  hero: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  card: { backgroundColor: C.card, borderRadius: 16, borderWidth: 1, borderColor: C.line, paddingHorizontal: 14, paddingVertical: 10 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, minHeight: 40 },
  rowLine: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: C.line },
  val: { flexShrink: 1 },
  checkRow: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 46 },
  box2: { width: 26, height: 26, borderRadius: 8, borderWidth: 2, borderColor: C.line2, alignItems: 'center', justifyContent: 'center' },
  box2On: { backgroundColor: C.ok, borderColor: C.ok },
  struck: { textDecorationLine: 'line-through' },
});
