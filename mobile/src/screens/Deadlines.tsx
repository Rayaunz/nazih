import React, { useMemo } from 'react';
import { View, Pressable, StyleSheet, ScrollView, Alert } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C, T, ar } from '../theme';
import { ICheck } from '../icons';
import { Btn, TAB_SPACE, niceDate, niceTime, hijri, iso, tap } from '../ui';
import { useNav } from '../nav';
import { useStore, Deadline } from '../store';
import { daysLeft } from '../notify';

type Row = { d: Deadline; left: number };

export default function Deadlines() {
  const nav = useNav();
  const s = useStore();
  const ins = useSafeAreaInsets();
  const items = useMemo<Row[]>(() => s.deadlines.map((d) => ({ d, left: daysLeft(d.due) })), [s.deadlines]);
  const coming = items.filter((x) => x.left >= 0 && !x.d.done), past = items.filter((x) => x.left < 0 || x.d.done).reverse();
  const today = iso(new Date());
  const remove = (d: Deadline) => Alert.alert('حذف', `تبي تحذف «${d.title}»؟ ينحذف تذكيرها معها.`, [{ text: 'إلغاء', style: 'cancel' }, { text: 'حذف', style: 'destructive', onPress: () => s.removeDeadline(d.id) }]);
  const tone = (left: number) => (left <= 3 ? { c: C.red, soft: C.redSoft } : left <= 30 ? { c: C.gold, soft: C.goldSoft } : { c: C.ok, soft: C.greenSoft });

  const node = (x: Row, last: boolean, old = false) => {
    const t = old ? { c: C.sub, soft: C.card2 } : tone(x.left);
    const task = x.d.kind === 'task', session = x.d.kind === 'session';
    const list = x.d.checklist || [], prep = list.filter((c) => c.done).length;
    const tag = session ? (x.d.notif.length ? `جلسة · ${ar(x.d.notif.length)} ${x.d.notif.length === 1 ? 'تنبيه' : 'تنبيهات'}` : 'جلسة · بدون تنبيه') + (list.length ? ` · التحضير ${ar(prep)}/${ar(list.length)}` : '')
      : task ? 'مهمة · تذكير في وقتها' : x.d.notif.length === 2 ? 'تذكير قبلها بثلاثة أيام وبيوم' : x.d.notif.length === 1 ? 'تذكير قبلها بيوم' : 'بدون تذكير';
    return (
      <Pressable key={x.d.id} accessibilityRole="button" accessibilityHint={session ? 'اضغط لفتح الجلسة، ومطولاً للحذف' : 'اضغط مطولاً للحذف'} onPress={session ? () => { tap(); nav.push({ name: 'session', id: x.d.id }); } : undefined} onLongPress={() => remove(x.d)} style={st.item}>
        <View style={st.when}>
          {old ? <T w="s" size={11} color={C.sub}>{x.d.done ? 'تمت' : 'انتهت'}</T>
            : x.left === 0 ? <T w="b" size={13} color={t.c}>اليوم</T>
            : x.left === 1 ? <T w="b" size={13} color={t.c}>بكرة</T>
            : <><T w="b" size={22} color={t.c} style={{ lineHeight: 30 }}>{ar(x.left)}</T><T w="s" size={11} color={t.c}>{x.left <= 10 ? 'أيام' : 'يوماً'}</T></>}
        </View>
        <View style={st.rail}><View style={[st.dot, { backgroundColor: t.c }]} />{!last ? <View style={st.line} /> : null}</View>
        <View style={st.body}>
          <View style={st.card}>
            <View style={st.flex}>
              <T w="b" size={16} color={old ? C.sub : C.text} style={x.d.done ? st.struck : undefined}>{x.d.title}</T>
              <T size={13} color={C.sub}>{niceDate(x.d.due)}{x.d.time ? ` · ${niceTime(x.d.time)}` : ''}</T>
              {hijri(x.d.due) ? <T size={12} color={old ? C.sub : C.gold}>{hijri(x.d.due)}</T> : null}
              {session && (x.d.court || x.d.caseNo) ? <T size={13} color={C.sub}>{[x.d.court, x.d.caseNo ? `قضية ${ar(x.d.caseNo)}` : ''].filter(Boolean).join(' · ')}</T> : null}
              {x.d.note ? <T size={13} color={C.sub} numberOfLines={2}>{x.d.note}</T> : null}
              {!old ? <View style={[st.tag, { backgroundColor: t.soft }]}><T w="b" size={11.5} color={t.c}>{tag}</T></View> : null}
            </View>
            {task ? (
              <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: !!x.d.done }} accessibilityLabel="تمت المهمة" hitSlop={8} onPress={() => { tap(); s.toggleDone(x.d.id); }} style={[st.check, x.d.done && st.checkOn]}>
                {x.d.done ? <ICheck size={18} color={C.ink} sw={2.6} /> : null}
              </Pressable>
            ) : null}
          </View>
        </View>
      </Pressable>
    );
  };

  return (
    <ScrollView style={st.fill} contentContainerStyle={{ paddingTop: ins.top + 12, paddingBottom: TAB_SPACE + ins.bottom + 12, paddingHorizontal: 20, flexGrow: 1 }} showsVerticalScrollIndicator={false}>
      <T w="b" size={26} color={C.gold} style={{ lineHeight: 38 }}>مواعيدي</T>
      <T size={13} color={C.sub} style={{ marginBottom: 14 }}>جلساتك ومهلك النظامية وتذكيرات مهامك على خط واحد.</T>

      {items.length === 0 ? (
        <View style={st.empty}>
          <T w="b" size={17} center>ما عندك شي مسجل</T>
          <T size={14} color={C.sub} center>قل لنزيه موعد جلستك أو الصق رسالته، وهو يسجّله ويذكّرك.</T>
        </View>
      ) : (
        <View>
          <View style={st.item}>
            <View style={st.when}><T w="s" size={11} color={C.ok}>الآن</T></View>
            <View style={st.rail}><View style={[st.dot, { backgroundColor: C.ok, marginTop: 4 }]} /><View style={st.line} /></View>
            <View style={[st.body, { paddingBottom: 18 }]}><T size={13} color={C.sub}>{niceDate(today)}</T>{hijri(today) ? <T size={12} color={C.gold}>{hijri(today)}</T> : null}</View>
          </View>
          {coming.map((x, i) => node(x, i === coming.length - 1 && past.length === 0))}
          {past.map((x, i) => node(x, i === past.length - 1, true))}
        </View>
      )}
      <View style={st.btns}>
        <Btn label="إضافة سريعة بالكلام أو لصق الرسالة" onPress={() => nav.push({ name: 'quickAdd' })} />
        <Btn label="أضف يدوياً: جلسة، مهلة، أو مهمة" kind="soft" onPress={() => nav.push({ name: 'addDeadline', kind: 'session' })} />
        <Btn label="حاسبة المهل" kind="line" onPress={() => nav.push({ name: 'calc' })} />
      </View>
    </ScrollView>
  );
}

const st = StyleSheet.create({
  fill: { flex: 1, backgroundColor: C.bg }, flex: { flex: 1 },
  item: { flexDirection: 'row', gap: 10, alignItems: 'stretch' },
  when: { width: 46, alignItems: 'center', paddingTop: 10 },
  rail: { width: 14, alignItems: 'center' },
  dot: { width: 14, height: 14, borderRadius: 7, marginTop: 18 },
  line: { flex: 1, width: 2, backgroundColor: C.line2, marginTop: 4 },
  body: { flex: 1, paddingBottom: 12 },
  card: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: C.card, borderRadius: 16, borderWidth: 1, borderColor: C.line, padding: 12 },
  tag: { alignSelf: 'flex-start', borderRadius: 6, paddingHorizontal: 8, paddingVertical: 1, marginTop: 6 },
  struck: { textDecorationLine: 'line-through' },
  check: { width: 34, height: 34, borderRadius: 17, borderWidth: 2, borderColor: C.line2, alignItems: 'center', justifyContent: 'center' },
  checkOn: { backgroundColor: C.ok, borderColor: C.ok },
  empty: { flex: 1, justifyContent: 'center', gap: 6, paddingVertical: 40 },
  btns: { gap: 10, marginTop: 8 },
});
