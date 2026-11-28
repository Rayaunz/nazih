import React, { useMemo } from 'react';
import { View, Pressable, StyleSheet, ScrollView, Alert } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C, T } from '../theme';
import { Btn, TAB_SPACE, niceDate, iso } from '../ui';
import { useNav } from '../nav';
import { useStore, Deadline } from '../store';
import { daysLeft } from '../notify';

export default function Deadlines() {
  const nav = useNav();
  const s = useStore();
  const ins = useSafeAreaInsets();
  const items = useMemo(() => s.deadlines.map((d) => ({ d, left: daysLeft(d.due) })), [s.deadlines]);
  const coming = items.filter((x) => x.left >= 0), past = items.filter((x) => x.left < 0).reverse();
  const remove = (d: Deadline) => Alert.alert('حذف المهلة', `تبي تحذف «${d.title}»؟ تنحذف تذكيراتها معها.`, [{ text: 'إلغاء', style: 'cancel' }, { text: 'حذف', style: 'destructive', onPress: () => s.removeDeadline(d.id) }]);
  const tone = (left: number) => (left <= 3 ? { c: C.red, soft: C.redSoft } : left <= 30 ? { c: C.goldText2, soft: C.goldSoft } : { c: C.green, soft: C.greenSoft });

  const node = (x: { d: Deadline; left: number }, last: boolean, old = false) => {
    const t = old ? { c: C.sub, soft: C.line } : tone(x.left);
    return (
      <Pressable key={x.d.id} accessibilityRole="button" accessibilityHint="اضغط مطولاً للحذف" onLongPress={() => remove(x.d)} style={st.item}>
        <View style={st.when}>
          {old ? <T w="s" size={11} color={C.sub}>انتهت</T> : <><T w="b" size={22} color={t.c} style={{ lineHeight: 28 }}>{x.left}</T><T w="s" size={11} color={t.c}>{x.left === 0 ? 'اليوم' : x.left <= 10 ? 'أيام' : 'يوماً'}</T></>}
        </View>
        <View style={st.rail}><View style={[st.dot, { backgroundColor: t.c }]} />{!last ? <View style={st.line} /> : null}</View>
        <View style={st.body}>
          <T w="b" size={16} color={old ? C.sub : C.text}>{x.d.title}</T>
          <T size={13} color={C.sub}>{niceDate(x.d.due)}</T>
          {x.d.note ? <T size={13} color={C.sub}>{x.d.note}</T> : null}
          {!old && x.d.notif.length ? <View style={[st.tag, { backgroundColor: t.soft }]}><T w="b" size={11.5} color={t.c}>تذكير قبلها {x.d.notif.length === 2 ? 'بثلاثة أيام وبيوم' : 'بيوم'}</T></View> : null}
        </View>
      </Pressable>
    );
  };

  return (
    <ScrollView style={st.fill} contentContainerStyle={{ paddingTop: ins.top + 12, paddingBottom: TAB_SPACE + ins.bottom + 12, paddingHorizontal: 20, flexGrow: 1 }} showsVerticalScrollIndicator={false}>
      <T w="b" size={26} color={C.green} style={{ lineHeight: 38 }}>خط المهل</T>
      <T size={13} color={C.sub} style={{ marginBottom: 14 }}>كل مواعيدك النظامية على خط واحد، ونزيه يذكّرك قبلها.</T>

      {items.length === 0 ? (
        <View style={st.empty}>
          <T w="b" size={17} center>ما عندك مهل مسجلة</T>
          <T size={14} color={C.sub} center>أضف موعد جلسة أو مهلة اعتراض، أو احسبها من حاسبة المهل.</T>
        </View>
      ) : (
        <View>
          <View style={st.item}>
            <View style={st.when}><T w="s" size={11} color={C.green}>اليوم</T></View>
            <View style={st.rail}><View style={[st.dot, { backgroundColor: C.green, marginTop: 4 }]} /><View style={st.line} /></View>
            <View style={st.body}><T size={13} color={C.sub}>{niceDate(iso(new Date()))}</T></View>
          </View>
          {coming.map((x, i) => node(x, i === coming.length - 1 && past.length === 0))}
          {past.map((x, i) => node(x, i === past.length - 1, true))}
        </View>
      )}
      <View style={st.btns}>
        <Btn label="أضف مهلة أو موعداً" onPress={() => nav.push({ name: 'addDeadline' })} />
        <Btn label="حاسبة المهل" kind="line" onPress={() => nav.push({ name: 'calc' })} />
      </View>
    </ScrollView>
  );
}

const st = StyleSheet.create({
  fill: { flex: 1, backgroundColor: C.bg },
  item: { flexDirection: 'row', gap: 12, alignItems: 'stretch' },
  when: { width: 52, alignItems: 'center', paddingTop: 2 },
  rail: { width: 14, alignItems: 'center' },
  dot: { width: 14, height: 14, borderRadius: 7, marginTop: 8 },
  line: { flex: 1, width: 2, backgroundColor: C.line2, marginTop: 4 },
  body: { flex: 1, paddingBottom: 22 },
  tag: { alignSelf: 'flex-start', borderRadius: 6, paddingHorizontal: 8, paddingVertical: 1, marginTop: 6 },
  empty: { flex: 1, justifyContent: 'center', gap: 6, paddingVertical: 40 },
  btns: { gap: 10, marginTop: 8 },
});
