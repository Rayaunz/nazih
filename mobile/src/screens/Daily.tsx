import React, { useEffect, useState, useCallback } from 'react';
import { View, Pressable, StyleSheet, ScrollView, ActivityIndicator } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C, T } from '../theme';
import { ICheck, IBookmark } from '../icons';
import { Btn, tap, TAB_SPACE } from '../ui';
import { useNav } from '../nav';
import { useStore } from '../store';
import { getDaily, today } from '../api';

const WEEK = ['أحد', 'اثنين', 'ثلاثاء', 'أربعاء', 'خميس', 'جمعة', 'سبت'];

export default function DailyScreen() {
  const nav = useNav();
  const s = useStore();
  const ins = useSafeAreaInsets();
  const day = today();
  const fresh = s.daily.day === day && !!s.daily.data;
  const [err, setErr] = useState('');
  const [loading, setLoading] = useState(false);

  const load = useCallback(() => {
    setErr(''); setLoading(true);
    getDaily(day).then(s.setDailyData).catch(() => setErr('تعذّر تحميل ورد اليوم. تأكد من الإنترنت.')).finally(() => setLoading(false));
  }, [day, s.setDailyData]);
  useEffect(() => { if (!fresh) load(); }, [fresh, load]);

  const d = fresh ? s.daily.data! : null;
  const art = d?.article, q = d?.question, pick = fresh ? s.daily.pick : null, read = fresh && s.daily.read;
  const done = (read ? 1 : 0) + (pick !== null ? 1 : 0);

  return (
    <ScrollView style={st.fill} contentContainerStyle={{ paddingTop: ins.top + 12, paddingBottom: TAB_SPACE + ins.bottom + 12, paddingHorizontal: 20, gap: 12 }} showsVerticalScrollIndicator={false}>
      <View>
        <T w="b" size={26} color={C.green} style={{ lineHeight: 38 }}>نزيه اليومي</T>
        <T size={13} color={C.sub}>مادة وسؤال كل يوم. دقيقتين وتكمل يومك.</T>
      </View>

      <View style={st.hero}>
        <View style={st.flex}>
          <T size={13} color={C.greenPale}>إنجاز اليوم</T>
          <T w="b" size={19} color={C.white}>{done === 2 ? 'أكملت يومك' : done === 1 ? 'باقي خطوة واحدة' : 'ابدأ بمادة اليوم'}</T>
        </View>
        <View style={st.stat}><T w="b" size={22} color={C.goldSoft}>{s.liveStreak}</T><T size={11} color={C.greenPale}>أيام متواصلة</T></View>
        <View style={st.stat}><T w="b" size={22} color={C.goldSoft}>{s.points}</T><T size={11} color={C.greenPale}>نقطة</T></View>
      </View>

      <View style={st.week}>
        {Array.from({ length: 7 }, (_, i) => day - 6 + i).map((k) => {
          const ok = s.doneDays.includes(k), isToday = k === day;
          const wd = new Date(k * 86400000).getUTCDay();
          return (
            <View key={k} style={st.wd}>
              <T size={10.5} w={isToday ? 'b' : 'r'} color={isToday ? C.text : C.sub}>{WEEK[wd]}</T>
              <View style={[st.wdot, ok ? st.wdotOn : isToday ? st.wdotToday : null]}>{ok ? <ICheck size={16} color={C.white} sw={2.4} /> : null}</View>
            </View>
          );
        })}
      </View>

      {!d ? (
        <View style={st.card}>
          {loading ? <ActivityIndicator color={C.green} /> : <><T center color={C.red} size={14}>{err || 'لا يوجد محتوى'}</T><Btn label="حاول مرة ثانية" kind="line" small onPress={load} style={{ marginTop: 10 }} /></>}
        </View>
      ) : (
        <>
          {art ? (
            <View style={st.card}>
              <View style={st.rowBetween}>
                <View style={st.kind}><T w="b" size={12} color={C.goldText2}>مادة اليوم · 10 نقاط</T></View>
                <Pressable accessibilityRole="button" accessibilityLabel={s.isSaved(art) ? 'إزالة من المحفوظات' : 'حفظ المادة'} hitSlop={10} onPress={() => { tap(); s.toggleSaved(art); }} style={st.icoBtn}>
                  <IBookmark color={s.isSaved(art) ? C.gold : C.sub} />
                </Pressable>
              </View>
              <T size={15} selectable>{art.body}</T>
              <T size={12} color={C.sub} style={{ marginTop: 4 }}>{art.title} · {art.law}</T>
              <View style={st.btnRow}>
                {read ? <View style={st.readTag}><ICheck size={16} color={C.green} sw={2.4} /><T w="b" size={13} color={C.green}>تمت القراءة</T></View> : <Btn label="قرأتها" small onPress={s.markRead} style={st.flex} />}
                <Btn label="اسأل نزيه عنها" kind="line" small onPress={() => nav.push({ name: 'chat', seed: `اشرح لي ${art.title} من ${art.law} بكلام مبسط` })} style={st.flex} />
              </View>
            </View>
          ) : null}

          {q ? (
            <View style={st.card}>
              <View style={[st.kind, { alignSelf: 'flex-start' }]}><T w="b" size={12} color={C.goldText2}>سؤال اليوم · 20 نقطة</T></View>
              <T w="b" size={16} style={{ marginTop: 8 }}>{q.q}</T>
              <View style={{ gap: 8, marginTop: 10 }}>
                {q.o.map((o, i) => {
                  const right = pick !== null && i === q.a, wrong = pick === i && i !== q.a;
                  return (
                    <Pressable key={i} accessibilityRole="button" disabled={pick !== null} onPress={() => { tap(); s.answer(i); }}
                      style={[st.opt, right && { backgroundColor: C.greenSoft, borderColor: C.green }, wrong && { backgroundColor: C.redSoft, borderColor: C.red }]}>
                      <T w="s" size={15} style={st.flex}>{o}</T>
                      {right ? <ICheck size={18} color={C.green} sw={2.4} /> : null}
                    </Pressable>
                  );
                })}
              </View>
              {pick !== null ? <T w="s" size={13} color={pick === q.a ? C.green : C.red} style={{ marginTop: 10 }}>{pick === q.a ? 'صح. ' : 'الجواب الصحيح مظلّل. '}{q.e}</T> : null}
            </View>
          ) : null}
        </>
      )}

      {!s.settings.dailyOn ? (
        <View style={[st.card, st.remind]}>
          <View style={st.flex}><T w="b" size={15} color={C.goldText}>ذكّرني كل صباح</T><T size={12} color={C.goldText}>إشعار واحد يومياً عشان ما تنقطع سلسلتك</T></View>
          <Btn label="فعّل" small onPress={() => { s.setDailyReminder(true); }} />
        </View>
      ) : null}
      <Btn label="اختبر نفسك: 5 أسئلة" kind="line" onPress={() => nav.push({ name: 'quiz' })} />
    </ScrollView>
  );
}

const st = StyleSheet.create({
  fill: { flex: 1, backgroundColor: C.bg }, flex: { flex: 1 },
  hero: { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: C.green, borderRadius: 20, padding: 16 },
  stat: { alignItems: 'center' },
  week: { flexDirection: 'row', justifyContent: 'space-between', backgroundColor: C.card, borderRadius: 16, borderWidth: 1, borderColor: C.line, paddingVertical: 10, paddingHorizontal: 12 },
  wd: { alignItems: 'center', gap: 4 },
  wdot: { width: 30, height: 30, borderRadius: 15, backgroundColor: C.bg, alignItems: 'center', justifyContent: 'center' },
  wdotOn: { backgroundColor: C.green },
  wdotToday: { borderWidth: 2, borderColor: C.green, backgroundColor: C.card },
  card: { backgroundColor: C.card, borderRadius: 16, borderWidth: 1, borderColor: C.line, padding: 14 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 },
  kind: { backgroundColor: C.goldSoft, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 2 },
  icoBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', marginEnd: -8 },
  btnRow: { flexDirection: 'row', gap: 8, marginTop: 12, alignItems: 'center' },
  readTag: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, minHeight: 44 },
  opt: { minHeight: 48, flexDirection: 'row', alignItems: 'center', borderRadius: 12, borderWidth: 2, borderColor: C.line, backgroundColor: C.bg, paddingHorizontal: 14, paddingVertical: 8 },
  remind: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: C.goldSoft, borderColor: C.goldSoft },
});
