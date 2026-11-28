import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View, Pressable, StyleSheet, FlatList, TextInput, KeyboardAvoidingView, Platform, Share, ActivityIndicator } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAudioRecorder, RecordingPresets, requestRecordingPermissionsAsync, setAudioModeAsync, createAudioPlayer, AudioPlayer } from 'expo-audio';
import * as Haptics from 'expo-haptics';
import { C, T, F, ar } from '../theme';
import { IMic, ISend, IStop, IPlay, IShare, IClock } from '../icons';
import { Page, tap } from '../ui';
import { useNav } from '../nav';
import { useStore, uid } from '../store';
import { ask, transcribe, speak, Msg } from '../api';

const MAX_REC = 60;      // ثانية
const mmss = (s: number) => ar(`${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`);

const Bubble = React.memo(function Bubble({ m, live, onTip, onSpeak, onRemind, speaking }: { m: Msg; live?: boolean; onTip: (t: string) => void; onSpeak: (m: Msg) => void; onRemind: () => void; speaking: boolean }) {
  if (m.role === 'user') {
    return (
      <View style={[st.bubble, st.me]}>
        {m.voice ? <View style={st.voiceTag}><IMic size={14} color={C.greenPale} /><T size={11} color={C.greenPale}>رسالة صوتية</T></View> : null}
        <T size={15} color={C.white}>{m.content}</T>
      </View>
    );
  }
  return (
    <View style={st.botWrap}>
      <View style={[st.bubble, st.bot]}>
        <T size={15} selectable>{m.content}{live ? ' ▍' : ''}</T>
        {!live ? (
          <View style={st.actions}>
            <Pressable accessibilityRole="button" accessibilityLabel={speaking ? 'إيقاف الصوت' : 'استمع للجواب'} onPress={() => onSpeak(m)} style={st.act}>{speaking ? <IStop size={18} color={C.accent} /> : <IPlay size={18} color={C.accent} />}<T w="s" size={12} color={C.accent}>{speaking ? 'إيقاف' : 'استمع'}</T></Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel="ذكّرني بمهلة" onPress={onRemind} style={st.act}><IClock size={18} color={C.accent} /><T w="s" size={12} color={C.accent}>ذكّرني</T></Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel="شارك الجواب" onPress={() => { Share.share({ message: m.content + '\n\nمن تطبيق نزيه' }).catch(() => {}); }} style={st.act}><IShare size={18} color={C.accent} /><T w="s" size={12} color={C.accent}>شارك</T></Pressable>
          </View>
        ) : null}
      </View>
      {!live && m.tips?.length ? (
        <View style={st.tips}>
          {m.tips.map((t) => (<Pressable key={t} accessibilityRole="button" onPress={() => onTip(t)} style={st.tip}><T w="s" size={13} color={C.accent}>{t}</T></Pressable>))}
        </View>
      ) : null}
    </View>
  );
});

export default function Chat({ threadId, autoMic, seed }: { threadId?: string; autoMic?: boolean; seed?: string }) {
  const nav = useNav();
  const store = useStore();
  const ins = useSafeAreaInsets();
  const idRef = useRef(threadId || uid());
  const [msgs, setMsgs] = useState<Msg[]>(() => store.threads.find((t) => t.id === threadId)?.msgs || []);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [live, setLive] = useState<string | null>(null);
  const [err, setErr] = useState('');
  const [rec, setRec] = useState(false);
  const [secs, setSecs] = useState(0);
  const [hearing, setHearing] = useState(false);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const list = useRef<FlatList<Msg>>(null);
  const abort = useRef<AbortController | null>(null);
  const player = useRef<AudioPlayer | null>(null);
  const tick = useRef<ReturnType<typeof setInterval> | null>(null);
  const msgsRef = useRef(msgs); msgsRef.current = msgs;
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const title = msgs.find((m) => m.role === 'user')?.content.slice(0, 40) || 'محادثة جديدة';

  const stopPlayer = useCallback(() => { try { player.current?.pause(); player.current?.remove(); } catch {} player.current = null; setSpeakingId(null); }, []);
  useEffect(() => () => { abort.current?.abort(); if (tick.current) clearInterval(tick.current); try { player.current?.remove(); } catch {} }, []);

  const send = useCallback(async (q: string, voice = false) => {
    q = q.trim();
    if (!q || busy) return;
    setErr(''); setText(''); stopPlayer();
    const next: Msg[] = [...msgsRef.current, { role: 'user', content: q, voice }];
    setMsgs(next); setBusy(true); setLive('');
    abort.current = new AbortController();
    try {
      const out = await ask(next, (soFar) => setLive(soFar), abort.current.signal);
      const done: Msg[] = [...next, { role: 'assistant', content: out.text, tips: out.tips }];
      setMsgs(done);
      store.saveThread({ id: idRef.current, title: (next.find((m) => m.role === 'user')?.content || q).slice(0, 60), at: Date.now(), msgs: done });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    } catch (e: any) {
      if (e?.name !== 'AbortError') { setErr(e?.message || 'تعذّر الاتصال. تأكد من الإنترنت وحاول مرة ثانية.'); setMsgs(msgsRef.current.slice(0, -1)); setText(q); }
    } finally { setBusy(false); setLive(null); }
  }, [busy, store, stopPlayer]);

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
      if (said) await send(said, true); else setErr('ما سمعت كلاماً واضحاً. جرّب مرة ثانية وقرّب الجوال.');
    } catch (e: any) { setErr(e?.message || 'تعذّر تحويل الصوت إلى نص'); }
    finally { setHearing(false); }
  }, [recorder, send]);

  const startRec = useCallback(async () => {
    if (busy || hearing || rec) return;
    setErr(''); stopPlayer();
    const perm = await requestRecordingPermissionsAsync();
    if (!perm.granted) { setErr('فعّل إذن المايكروفون لنزيه من إعدادات الجهاز عشان تسأل بصوتك.'); return; }
    try {
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await recorder.prepareToRecordAsync();
      recorder.record();
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
      setSecs(0); setRec(true);
      tick.current = setInterval(() => setSecs((x) => x + 1), 1000);
    } catch { setErr('تعذّر بدء التسجيل'); }
  }, [busy, hearing, rec, recorder, stopPlayer]);

  useEffect(() => { if (rec && secs >= MAX_REC) stopRec(); }, [rec, secs, stopRec]);
  useEffect(() => { if (seed) send(seed); else if (autoMic) startRec(); /* مرة واحدة عند الفتح */ // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onSpeak = useCallback(async (m: Msg) => {
    const key = m.content.slice(0, 40);
    if (speakingId === key) { stopPlayer(); return; }
    stopPlayer(); setSpeakingId(key);
    try {
      const uri = await speak(m.content);
      await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true });
      const p = createAudioPlayer(uri); player.current = p;
      p.addListener('playbackStatusUpdate', (s) => { if (s.didJustFinish) stopPlayer(); });
      p.play();
    } catch (e: any) { setSpeakingId(null); setErr(e?.message || 'تعذّر تشغيل الصوت'); }
  }, [speakingId, stopPlayer]);

  const onRemind = useCallback(() => nav.push({ name: 'addDeadline', title }), [nav, title]);
  const data = live !== null ? [...msgs, { role: 'assistant', content: live || 'نزيه يكتب…' } as Msg] : msgs;
  const render = useCallback(({ item, index }: { item: Msg; index: number }) => (
    <Bubble m={item} live={live !== null && index === data.length - 1} onTip={(t) => send(t)} onSpeak={onSpeak} onRemind={onRemind} speaking={speakingId === item.content.slice(0, 40)} />
  ), [live, data.length, send, onSpeak, onRemind, speakingId]);

  return (
    <Page title={title} sub="مع نزيه · مساعدك القانوني">
      <KeyboardAvoidingView style={st.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <FlatList
          ref={list} data={data} keyExtractor={(_, i) => String(i)} renderItem={render}
          contentContainerStyle={st.list} keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive"
          onContentSizeChange={() => list.current?.scrollToEnd({ animated: true })}
          ListHeaderComponent={<T size={12} color={C.sub} center style={st.note}>نزيه للتوعية القانونية، ويجيب من الأنظمة التي يعرفها فقط، وليس بديلاً عن المحامي.</T>}
          ListEmptyComponent={
            <View style={st.starters}>
              <T w="b" size={17} center>وش تبي تسأل عنه؟</T>
              {['كم مهلة الاعتراض على حكم المحكمة الإدارية؟', 'وش عقوبة الرشوة؟', 'كيف أبلّغ عن فساد؟'].map((q) => (
                <Pressable key={q} accessibilityRole="button" onPress={() => { tap(); send(q); }} style={st.tip}><T w="s" size={14} color={C.accent}>{q}</T></Pressable>
              ))}
            </View>
          }
        />
        {err ? <T size={13} color={C.red} center style={st.err}>{err}</T> : null}
        <View style={[st.composer, { paddingBottom: Math.max(ins.bottom, 10) }]}>
          {rec ? (
            <>
              <Pressable accessibilityRole="button" accessibilityLabel="إلغاء التسجيل" onPress={() => stopRec(true)} style={st.cancel}><T w="s" size={14} color={C.red}>إلغاء</T></Pressable>
              <View style={st.recBox}><View style={st.dot} /><T w="b" size={16} color={C.red}>{mmss(secs)}</T><T size={13} color={C.sub}>أتكلم الآن، واضغط للإرسال</T></View>
              <Pressable accessibilityRole="button" accessibilityLabel="إرسال التسجيل" onPress={() => stopRec()} style={[st.round, { backgroundColor: C.red }]}><ISend color={C.ink} sw={2.2} /></Pressable>
            </>
          ) : (
            <>
              <TextInput
                value={text} onChangeText={setText} placeholder={hearing ? 'أحوّل صوتك إلى نص…' : 'اكتب سؤالك…'} placeholderTextColor={C.sub}
                editable={!busy && !hearing} multiline maxLength={1200} style={st.input}
                accessibilityLabel="اكتب سؤالك"
              />
              {text.trim() ? (
                <Pressable accessibilityRole="button" accessibilityLabel="إرسال" disabled={busy} onPress={() => { tap(); send(text); }} style={[st.round, busy && { opacity: 0.5 }]}><ISend color={C.ink} sw={2.2} /></Pressable>
              ) : (
                <Pressable accessibilityRole="button" accessibilityLabel="تسجيل سؤال صوتي" disabled={busy || hearing} onPress={startRec} style={[st.round, (busy || hearing) && { opacity: 0.5 }]}>
                  {hearing ? <ActivityIndicator color={C.ink} /> : <IMic color={C.ink} />}
                </Pressable>
              )}
            </>
          )}
        </View>
      </KeyboardAvoidingView>
    </Page>
  );
}

const st = StyleSheet.create({
  flex: { flex: 1 },
  list: { padding: 14, gap: 10, flexGrow: 1 },
  note: { marginBottom: 4 },
  bubble: { maxWidth: '86%', paddingHorizontal: 14, paddingVertical: 10, borderRadius: 16 },
  me: { alignSelf: 'flex-start', backgroundColor: C.green, borderBottomStartRadius: 4 },
  botWrap: { alignSelf: 'flex-end', maxWidth: '90%', alignItems: 'flex-end', gap: 8 },
  bot: { maxWidth: '100%', backgroundColor: C.card, borderWidth: 1, borderColor: C.line, borderBottomEndRadius: 4 },
  voiceTag: { flexDirection: 'row', alignItems: 'center', gap: 4, marginBottom: 2 },
  actions: { flexDirection: 'row', gap: 4, marginTop: 6, marginStart: -6 },
  act: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 44, paddingHorizontal: 8 },
  tips: { gap: 6, alignItems: 'flex-end' },
  tip: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 14, borderRadius: 12, borderWidth: 1, borderColor: C.line2, backgroundColor: C.card },
  starters: { flex: 1, justifyContent: 'center', gap: 8, paddingVertical: 24 },
  err: { paddingHorizontal: 16, paddingBottom: 6 },
  composer: { flexDirection: 'row', alignItems: 'flex-end', gap: 10, paddingHorizontal: 14, paddingTop: 10, backgroundColor: C.card, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: C.line },
  input: { flex: 1, minHeight: 52, maxHeight: 130, borderRadius: 16, backgroundColor: C.bg, paddingHorizontal: 16, paddingTop: 14, paddingBottom: 14, fontFamily: F.r, fontSize: 15, color: C.text, writingDirection: 'rtl' },
  round: { width: 52, height: 52, borderRadius: 26, backgroundColor: C.gold, alignItems: 'center', justifyContent: 'center' },
  recBox: { flex: 1, minHeight: 52, borderRadius: 16, backgroundColor: C.redSoft, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14 },
  dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: C.red },
  cancel: { minHeight: 52, justifyContent: 'center', paddingHorizontal: 6 },
});
