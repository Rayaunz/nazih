import React, { useEffect, useState, useCallback, useRef } from 'react';
import { View, Pressable, StyleSheet, ScrollView, FlatList, TextInput, ActivityIndicator, Alert, Linking, Switch, KeyboardAvoidingView, Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C, T, F, ar } from '../theme';
import { IBookmark, ISearch, ICheck } from '../icons';
import { Btn, Page, DatePick, tap, iso, addDays, niceDate, hijri } from '../ui';
import { useNav } from '../nav';
import { useStore } from '../store';
import { getLaws, getLaw, searchLaws, BASE, LawInfo, Article, Hit } from '../api';

const pad = (ins: { bottom: number }) => ({ padding: 20, paddingBottom: ins.bottom + 24, gap: 14 });
const Field = (p: React.ComponentProps<typeof TextInput>) => <TextInput placeholderTextColor={C.sub} {...p} style={[st.input, p.style]} />;

/* ---------- إضافة مهلة ---------- */
export function AddDeadline({ title: t0 = '', due: d0, note: n0 = '' }: { title?: string; due?: string; note?: string }) {
  const nav = useNav(); const s = useStore(); const ins = useSafeAreaInsets();
  const [title, setTitle] = useState(t0);
  const [note, setNote] = useState(n0);
  const [due, setDue] = useState(d0 || addDays(iso(new Date()), 30));
  const [saving, setSaving] = useState(false);
  const [task, setTask] = useState(false);
  const [time, setTime] = useState('09:00');
  const save = async () => { setSaving(true); await s.addDeadline(title.trim(), due, note.trim() || undefined, task ? { time } : undefined); nav.setTab('deadlines'); };
  return (
    <Page title={task ? 'تذكير مهمة جديد' : 'مهلة أو موعد جديد'}>
      <KeyboardAvoidingView style={st.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={pad(ins)} keyboardShouldPersistTaps="handled">
          <View style={st.seg}>
            {[{ t: false, label: 'مهلة أو موعد' }, { t: true, label: 'تذكير مهمة' }].map((o) => (
              <Pressable key={o.label} accessibilityRole="radio" accessibilityState={{ selected: task === o.t }} onPress={() => { tap(); setTask(o.t); }} style={[st.segBtn, task === o.t && st.segOn]}>
                <T w="b" size={14} color={task === o.t ? C.ink : C.sub}>{o.label}</T>
              </Pressable>
            ))}
          </View>
          <View><T w="s" size={13} color={C.sub} style={st.label}>العنوان</T><Field value={title} onChangeText={setTitle} placeholder={task ? 'مثل: أرسل المذكرة للمحامي' : 'مثل: مهلة الاعتراض على الحكم'} maxLength={80} accessibilityLabel="العنوان" /></View>
          <View><T w="s" size={13} color={C.sub} style={st.label}>{task ? 'التاريخ والوقت' : 'التاريخ'}</T>
            <DatePick value={due} onChange={setDue} time={task ? time : undefined} onTime={setTime} />
            <View style={st.chips}>
              {(task ? [0, 1, 7] : [7, 30, 60]).map((n) => (<Pressable key={n} accessibilityRole="button" onPress={() => { tap(); setDue(addDays(iso(new Date()), n)); }} style={st.chip}><T w="s" size={13} color={C.accent}>{n === 0 ? 'اليوم' : n === 1 ? 'بكرة' : `بعد ${ar(n)} يوماً`}</T></Pressable>))}
            </View>
          </View>
          <View><T w="s" size={13} color={C.sub} style={st.label}>ملاحظة (اختياري)</T><Field value={note} onChangeText={setNote} placeholder="رقم القضية، المحكمة…" maxLength={120} accessibilityLabel="ملاحظة" /></View>
          <T size={12} color={C.sub}>{task ? 'يوصلك إشعار واحد في الوقت اللي اخترته.' : 'نزيه يرسل لك إشعاراً قبلها بثلاثة أيام وقبلها بيوم، الساعة ٩ صباحاً.'}</T>
          <Btn label="حفظ" disabled={!title.trim() || saving} onPress={save} />
        </ScrollView>
      </KeyboardAvoidingView>
    </Page>
  );
}

/* ---------- حاسبة المهل ---------- */
const KINDS = [
  { id: 'obj', label: 'الاعتراض على حكم محكمة إدارية', days: 30, from: 'تاريخ تسلّم نسخة الحكم', basis: 'المادة الثالثة والثلاثون من نظام المرافعات أمام ديوان المظالم' },
  { id: 'suit', label: 'رفع الدعوى بعد رفض التظلم', days: 60, from: 'تاريخ العلم بقرار الرفض', basis: 'المادة الثامنة من نظام المرافعات أمام ديوان المظالم' },
];
export function Calc() {
  const nav = useNav(); const ins = useSafeAreaInsets();
  const [kind, setKind] = useState(KINDS[0]);
  const [from, setFrom] = useState(iso(new Date()));
  const end = addDays(from, kind.days);
  return (
    <Page title="حاسبة المهل">
      <ScrollView contentContainerStyle={pad(ins)}>
        <View style={{ gap: 8 }}>
          {KINDS.map((k) => (
            <Pressable key={k.id} accessibilityRole="radio" accessibilityState={{ selected: k.id === kind.id }} onPress={() => { tap(); setKind(k); }} style={[st.pick, k.id === kind.id && st.pickOn]}>
              <T w="b" size={15}>{k.label}</T><T size={12} color={C.sub}>{ar(k.days)} يوماً · {k.basis}</T>
            </Pressable>
          ))}
        </View>
        <View><T w="s" size={13} color={C.sub} style={st.label}>{kind.from}</T><DatePick value={from} onChange={setFrom} /></View>
        <View style={st.result}>
          <T size={13} color={C.greenPale}>آخر يوم في المهلة</T>
          <T w="b" size={20} color={C.white}>{niceDate(end)}</T>
          {hijri(end) ? <T size={14} color={C.gold}>{hijri(end)}</T> : null}
        </View>
        <T size={12} color={C.sub}>حساب تقريبي بإضافة {ar(kind.days)} يوماً للتاريخ. تأكد من التاريخ الفعلي من المحكمة أو من محاميك، فقد يختلف بحسب الإجازات وطريقة التبليغ.</T>
        <Btn label="أضفها إلى خط المهل" onPress={() => nav.push({ name: 'addDeadline', title: kind.label, due: end })} />
      </ScrollView>
    </Page>
  );
}

/* ---------- المكتبة ---------- */
let lawsCache: LawInfo[] | null = null;
const ArticleCard = React.memo(function ArticleCard({ h, open }: { h: Hit; open?: boolean }) {
  const s = useStore(); const nav = useNav();
  const [more, setMore] = useState(!!open);
  const long = h.body.length > 320, on = s.isSaved(h);
  return (
    <View style={st.card}>
      <View style={st.rowBetween}>
        <View style={st.flex}><T w="b" size={15}>{h.title}</T><T size={12} color={C.sub} numberOfLines={1}>{h.law}</T></View>
        <Pressable accessibilityRole="button" accessibilityLabel={on ? 'إزالة من المحفوظات' : 'حفظ المادة'} onPress={() => { tap(); s.toggleSaved(h); }} style={st.icoBtn}><IBookmark color={on ? C.gold : C.sub} /></Pressable>
      </View>
      <T size={15} selectable numberOfLines={more || !long ? undefined : 5}>{h.body}</T>
      <View style={st.cardBtns}>
        {long ? <Pressable accessibilityRole="button" onPress={() => setMore(!more)} style={st.link}><T w="b" size={13} color={C.accent}>{more ? 'أقل' : 'اقرأ المادة كاملة'}</T></Pressable> : null}
        <Pressable accessibilityRole="button" onPress={() => nav.push({ name: 'chat', seed: `اشرح لي ${h.title} من ${h.law} بكلام مبسط` })} style={st.link}><T w="b" size={13} color={C.accent}>اسأل نزيه عنها</T></Pressable>
      </View>
    </View>
  );
});

export function Library() {
  const nav = useNav(); const ins = useSafeAreaInsets();
  const [laws, setLaws] = useState<LawInfo[] | null>(lawsCache);
  const [q, setQ] = useState('');
  const [hits, setHits] = useState<Hit[] | null>(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const seq = useRef(0);
  const load = useCallback(() => { setErr(''); getLaws().then((l) => { lawsCache = l; setLaws(l); }).catch(() => setErr('تعذّر تحميل الأنظمة. تأكد من الإنترنت.')); }, []);
  useEffect(() => { if (!laws) load(); }, [laws, load]);
  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) { setHits(null); return; }
    const my = ++seq.current; setBusy(true);
    const t = setTimeout(() => { searchLaws(term).then((r) => { if (my === seq.current) setHits(r); }).catch(() => { if (my === seq.current) setHits([]); }).finally(() => { if (my === seq.current) setBusy(false); }); }, 350);
    return () => clearTimeout(t);
  }, [q]);
  return (
    <Page title="مكتبة الأنظمة" sub={laws ? `${ar(laws.length)} نظاماً ولائحة` : undefined}>
      <View style={st.searchWrap}>
        <ISearch size={20} color={C.sub} />
        <TextInput value={q} onChangeText={setQ} placeholder="ابحث في المواد: رشوة، مهلة الاعتراض…" placeholderTextColor={C.sub} style={st.search} returnKeyType="search" accessibilityLabel="بحث في الأنظمة" clearButtonMode="while-editing" />
        {busy ? <ActivityIndicator color={C.accent} /> : null}
      </View>
      {hits ? (
        <FlatList data={hits} keyExtractor={(h, i) => h.lawId + h.title + i} renderItem={({ item }) => <ArticleCard h={item} />} contentContainerStyle={pad(ins)} keyboardShouldPersistTaps="handled"
          ListEmptyComponent={busy ? undefined : <T center color={C.sub}>ما لقيت مادة تطابق بحثك.</T>} />
      ) : !laws ? (
        <View style={st.center}>{err ? <><T center color={C.red}>{err}</T><Btn label="حاول مرة ثانية" kind="line" small onPress={load} style={{ marginTop: 10 }} /></> : <ActivityIndicator color={C.accent} />}</View>
      ) : (
        <FlatList data={laws} keyExtractor={(l) => l.id} contentContainerStyle={[pad(ins), { gap: 0 }]} keyboardShouldPersistTaps="handled"
          renderItem={({ item }) => (
            <Pressable accessibilityRole="button" onPress={() => { tap(); nav.push({ name: 'law', id: item.id, title: item.name }); }} style={({ pressed }) => [st.lawRow, pressed && { opacity: 0.7 }]}>
              <View style={st.flex}><T w="b" size={15}>{item.name}</T><T size={12} color={C.sub}>{ar(item.count)} مادة{item.year ? ` · ${ar(item.year)}` : ''}</T></View>
            </Pressable>
          )} />
      )}
    </Page>
  );
}

export function Law({ id, title }: { id: string; title: string }) {
  const ins = useSafeAreaInsets();
  const [arts, setArts] = useState<Article[] | null>(null);
  const [err, setErr] = useState('');
  const load = useCallback(() => { setErr(''); getLaw(id).then((l) => setArts(l.articles)).catch(() => setErr('تعذّر تحميل النظام. تأكد من الإنترنت.')); }, [id]);
  useEffect(load, [load]);
  return (
    <Page title={title} sub={arts ? `${ar(arts.length)} مادة` : undefined}>
      {!arts ? (
        <View style={st.center}>{err ? <><T center color={C.red}>{err}</T><Btn label="حاول مرة ثانية" kind="line" small onPress={load} style={{ marginTop: 10 }} /></> : <ActivityIndicator color={C.accent} />}</View>
      ) : (
        <FlatList data={arts} keyExtractor={(_, i) => String(i)} contentContainerStyle={pad(ins)} initialNumToRender={8} windowSize={7}
          renderItem={({ item, index }) => (
            <View>
              {item.chapter && item.chapter !== arts[index - 1]?.chapter ? <T w="b" size={13} color={C.goldText2} style={{ marginBottom: 8 }}>{item.chapter}</T> : null}
              <ArticleCard h={{ lawId: id, law: title, title: item.title, body: item.body }} />
            </View>
          )} />
      )}
    </Page>
  );
}

/* ---------- المحفوظات ---------- */
export function Saved() {
  const s = useStore(); const ins = useSafeAreaInsets();
  return (
    <Page title="المحفوظات" sub={s.saved.length ? `${ar(s.saved.length)} مادة` : undefined}>
      <FlatList data={s.saved} keyExtractor={(h) => h.id} renderItem={({ item }) => <ArticleCard h={item} />} contentContainerStyle={[pad(ins), { flexGrow: 1 }]}
        ListEmptyComponent={<View style={st.center}><T w="b" size={17} center>ما حفظت شيئاً للحين</T><T size={14} color={C.sub} center>اضغط علامة الحفظ على أي مادة في المكتبة أو في مادة اليوم.</T></View>} />
    </Page>
  );
}

/* ---------- اختبار ---------- */
type Q = { q: string; o: string[]; a: number; e: string };
export function Quiz() {
  const ins = useSafeAreaInsets(); const nav = useNav();
  const [qs, setQs] = useState<Q[] | null>(null);
  const [i, setI] = useState(0);
  const [pick, setPick] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [err, setErr] = useState('');
  const load = useCallback(() => {
    setErr(''); setQs(null); setI(0); setPick(null); setScore(0);
    fetch(BASE + '/api/app/quiz', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Nazih-App': 'nazih-ios-v1' }, body: '{}' })
      .then((r) => (r.ok ? r.json() : Promise.reject())).then((d) => setQs(d.questions || [])).catch(() => setErr('تعذّر تحميل الأسئلة. تأكد من الإنترنت.'));
  }, []);
  useEffect(load, [load]);
  const q = qs?.[i], finished = !!qs && i >= qs.length;
  return (
    <Page title="اختبر نفسك" sub={qs && !finished ? `سؤال ${ar(i + 1)} من ${ar(qs.length)}` : undefined}>
      {!qs ? (
        <View style={st.center}>{err ? <><T center color={C.red}>{err}</T><Btn label="حاول مرة ثانية" kind="line" small onPress={load} style={{ marginTop: 10 }} /></> : <ActivityIndicator color={C.accent} />}</View>
      ) : finished ? (
        <View style={[st.center, { gap: 10 }]}>
          <T w="b" size={40} color={C.accent} style={{ lineHeight: 56 }}>{ar(score)} / {ar(qs.length)}</T>
          <T w="b" size={17} center>{score === qs.length ? 'ممتاز، كلها صح' : score >= qs.length / 2 ? 'جيد، وباقي لك شوي' : 'راجع المواد وجرّب مرة ثانية'}</T>
          <Btn label="اختبار جديد" onPress={load} style={{ alignSelf: 'stretch', marginTop: 10 }} />
          <Btn label="رجوع" kind="line" onPress={nav.pop} style={{ alignSelf: 'stretch' }} />
        </View>
      ) : q ? (
        <ScrollView contentContainerStyle={pad(ins)}>
          <T w="b" size={18}>{q.q}</T>
          <View style={{ gap: 8 }}>
            {q.o.map((o, k) => {
              const right = pick !== null && k === q.a, wrong = pick === k && k !== q.a;
              return (
                <Pressable key={k} accessibilityRole="button" disabled={pick !== null} onPress={() => { tap(); setPick(k); if (k === q.a) setScore((x) => x + 1); }}
                  style={[st.opt, right && { backgroundColor: C.greenSoft, borderColor: C.ok }, wrong && { backgroundColor: C.redSoft, borderColor: C.red }]}>
                  <T w="s" size={15} style={st.flex}>{o}</T>{right ? <ICheck size={18} color={C.ok} sw={2.4} /> : null}
                </Pressable>
              );
            })}
          </View>
          {pick !== null ? (<><T size={14} color={C.sub}>{q.e}</T><Btn label={i + 1 === qs.length ? 'النتيجة' : 'السؤال التالي'} onPress={() => { setPick(null); setI(i + 1); }} /></>) : null}
        </ScrollView>
      ) : null}
    </Page>
  );
}

/* ---------- الإعدادات ---------- */
export function Settings() {
  const s = useStore(); const ins = useSafeAreaInsets();
  const { dailyOn, hour } = s.settings;
  const label = `${ar(hour % 12 || 12)}:٠٠ ${hour < 12 ? 'صباحاً' : 'مساءً'}`;
  const toggle = async (on: boolean) => { const ok = await s.setDailyReminder(on); if (on && !ok) Alert.alert('الإشعارات مقفلة', 'فعّل إشعارات نزيه من إعدادات الجهاز.', [{ text: 'إلغاء', style: 'cancel' }, { text: 'فتح الإعدادات', onPress: () => Linking.openSettings() }]); };
  const wipe = () => Alert.alert('مسح بياناتي', 'تنحذف محادثاتك ومهلك ومحفوظاتك وسلسلتك من هذا الجهاز نهائياً.', [{ text: 'إلغاء', style: 'cancel' }, { text: 'مسح', style: 'destructive', onPress: s.wipe }]);
  return (
    <Page title="الإعدادات">
      <ScrollView contentContainerStyle={pad(ins)}>
        <View style={st.card}>
          <View style={st.rowBetween}>
            <View style={st.flex}><T w="b" size={15}>تذكير نزيه اليومي</T><T size={12} color={C.sub}>إشعار واحد بمادة اليوم وسؤال اليوم</T></View>
            <Switch value={dailyOn} onValueChange={toggle} trackColor={{ true: C.green, false: C.line2 }} accessibilityLabel="تذكير نزيه اليومي" />
          </View>
          {dailyOn ? (
            <View style={[st.rowBetween, { marginTop: 10 }]}>
              <T w="s" size={14}>وقت التذكير</T>
              <View style={st.hourRow}>
                <Pressable accessibilityRole="button" accessibilityLabel="أبكر" onPress={() => s.setDailyReminder(true, (hour + 23) % 24, 0)} style={st.hourBtn}><T w="b" size={18} color={C.accent}>−</T></Pressable>
                <T w="b" size={15} style={{ minWidth: 96 }} center>{label}</T>
                <Pressable accessibilityRole="button" accessibilityLabel="أبعد" onPress={() => s.setDailyReminder(true, (hour + 1) % 24, 0)} style={st.hourBtn}><T w="b" size={18} color={C.accent}>+</T></Pressable>
              </View>
            </View>
          ) : null}
        </View>
        <View style={st.card}>
          <T w="b" size={15}>عن نزيه</T>
          <T size={14} color={C.sub}>نزيه مساعد للتوعية القانونية، يجيب من نصوص الأنظمة السعودية المحمّلة فيه فقط، ويذكر رقم المادة واسم النظام. ليس بديلاً عن المحامي أو المستشار القانوني.</T>
        </View>
        <View style={st.card}>
          <T w="b" size={15}>خصوصيتك</T>
          <T size={14} color={C.sub}>محادثاتك ومهلك ومحفوظاتك تُحفظ على جهازك فقط، ولا نطلب تسجيل دخول. سؤالك وتسجيلك الصوتي يُرسلان لخادم نزيه لتجهيز الجواب ولا يُحفظان باسمك.</T>
          <Btn label="سياسة الخصوصية" kind="line" small onPress={() => Linking.openURL(BASE + '/app/privacy.html')} style={{ marginTop: 10 }} />
        </View>
        <Btn label="مسح بياناتي من هذا الجهاز" kind="line" onPress={wipe} />
        <T size={12} color={C.sub} center>نزيه · الإصدار ١.٠.٠</T>
      </ScrollView>
    </Page>
  );
}

const st = StyleSheet.create({
  flex: { flex: 1 },
  label: { marginBottom: 6 },
  input: { minHeight: 52, borderRadius: 14, borderWidth: 1, borderColor: C.line2, backgroundColor: C.card, paddingHorizontal: 16, fontFamily: F.r, fontSize: 15, color: C.text, writingDirection: 'rtl' },
  seg: { flexDirection: 'row', backgroundColor: C.card, borderRadius: 14, borderWidth: 1, borderColor: C.line, padding: 4, gap: 4 },
  segBtn: { flex: 1, minHeight: 44, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  segOn: { backgroundColor: C.gold },
  chips: { flexDirection: 'row', gap: 8, marginTop: 10 },
  chip: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 14, borderRadius: 12, borderWidth: 1, borderColor: C.line2, backgroundColor: C.card },
  pick: { borderRadius: 14, borderWidth: 2, borderColor: C.line, backgroundColor: C.card, padding: 14 },
  pickOn: { borderColor: C.accent, backgroundColor: C.greenSoft },
  result: { backgroundColor: C.green, borderRadius: 16, padding: 16 },
  card: { backgroundColor: C.card, borderRadius: 16, borderWidth: 1, borderColor: C.line, padding: 14 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  icoBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', marginEnd: -8 },
  cardBtns: { flexDirection: 'row', gap: 18, marginTop: 2 },
  link: { minHeight: 44, justifyContent: 'center' },
  searchWrap: { flexDirection: 'row', alignItems: 'center', gap: 8, marginHorizontal: 20, marginTop: 14, paddingHorizontal: 14, minHeight: 52, borderRadius: 14, backgroundColor: C.card, borderWidth: 1, borderColor: C.line2 },
  search: { flex: 1, minHeight: 50, fontFamily: F.r, fontSize: 15, color: C.text, writingDirection: 'rtl' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 6 },
  lawRow: { minHeight: 64, flexDirection: 'row', alignItems: 'center', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: C.line },
  opt: { minHeight: 48, flexDirection: 'row', alignItems: 'center', borderRadius: 12, borderWidth: 2, borderColor: C.line, backgroundColor: C.card, paddingHorizontal: 14, paddingVertical: 8 },
  hourRow: { flexDirection: 'row', alignItems: 'center' },
  hourBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 12, backgroundColor: C.greenSoft },
});
