import React, { useEffect, useMemo, useRef } from 'react';
import { View, Pressable, StyleSheet, useWindowDimensions, ScrollView, Animated, Easing } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle } from 'react-native-svg';
import { C, T, shadow, ar } from '../theme';
import { IMic, IBook, ICap, ICalc, IBookmark, IGear } from '../icons';
import { Ring, tap, TAB_SPACE, niceDate, niceTime } from '../ui';
import { useNav, Route } from '../nav';
import { useStore } from '../store';
import { today } from '../api';
import { daysLeft } from '../notify';

const ORBIT: { label: string; Icon: typeof IBook; to: Route; x: number; y: number }[] = [
  { label: 'المكتبة', Icon: IBook, to: { name: 'library' }, x: 175, y: 40 },
  { label: 'اختبار', Icon: ICap, to: { name: 'quiz' }, x: 303, y: 133 },
  { label: 'حاسبة المهل', Icon: ICalc, to: { name: 'calc' }, x: 254, y: 284 },
  { label: 'المحفوظات', Icon: IBookmark, to: { name: 'saved' }, x: 96, y: 284 },
  { label: 'الإعدادات', Icon: IGear, to: { name: 'settings' }, x: 47, y: 133 },
];

export default function Home() {
  const nav = useNav();
  const s = useStore();
  const ins = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  // اللوحة الدائرية تتكيف مع كل مقاسات الآيفون (من SE إلى Pro Max)
  const D = Math.max(250, Math.min(width - 32, 370, (height - ins.top - ins.bottom) * 0.44));
  const k = D / 350, H = 326 * k;
  const done = s.daily.day === today() ? (s.daily.read ? 1 : 0) + (s.daily.pick !== null ? 1 : 0) : 0;
  const next = useMemo(() => s.deadlines.map((d) => ({ d, left: daysLeft(d.due) })).filter((x) => x.left >= 0 && !x.d.done)[0], [s.deadlines]);
  const orb = 74 * Math.max(k, 0.9), core = 150 * k;
  // نبضة هادئة حول زر السؤال
  const pulse = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(Animated.timing(pulse, { toValue: 1, duration: 2600, easing: Easing.out(Easing.quad), useNativeDriver: true }));
    loop.start(); return () => loop.stop();
  }, [pulse]);

  return (
    <ScrollView style={st.fill} contentContainerStyle={{ paddingTop: ins.top + 12, paddingBottom: TAB_SPACE + ins.bottom + 12, paddingHorizontal: 20 }} showsVerticalScrollIndicator={false} bounces={false}>
      <T w="b" size={30} color={C.gold} style={st.brand}>نزيه</T>
      <T size={13} color={C.sub}>وش الموضوع القانوني اللي تبي تعرف عنه اليوم؟</T>

      <View style={[st.dial, { width: D, height: H }]}>
        <Svg width={D} height={H} style={StyleSheet.absoluteFill}>
          <Circle cx={175 * k} cy={175 * k} r={135 * k} stroke={C.line2} strokeWidth={1.5} strokeDasharray="3 7" fill="none" />
        </Svg>
        <Animated.View pointerEvents="none" style={{ position: 'absolute', left: 175 * k - core / 2, top: 175 * k - core / 2, width: core, height: core, borderRadius: core / 2, backgroundColor: C.gold, opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.22, 0] }), transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.55] }) }] }} />
        <View style={{ position: 'absolute', left: 175 * k - (core + 34) / 2, top: 175 * k - (core + 34) / 2 }}>
          <Ring size={core + 34} stroke={8} value={done / 2}>
            <Pressable accessibilityRole="button" accessibilityLabel="اسأل نزيه" onPress={() => { tap(); nav.push({ name: 'chat' }); }}
              style={({ pressed }) => [st.core, shadow, { width: core, height: core, borderRadius: core / 2, transform: [{ scale: pressed ? 0.96 : 1 }] }]}>
              <IMic size={40 * k} color={C.gold} sw={1.6} />
              <T w="b" size={16} color={C.white}>اسأل نزيه</T>
            </Pressable>
          </Ring>
        </View>
        {ORBIT.map((o) => (
          <Pressable key={o.label} accessibilityRole="button" accessibilityLabel={o.label} onPress={() => { tap(); nav.push(o.to); }}
            style={({ pressed }) => [st.orb, { width: orb, height: orb, borderRadius: orb / 2, left: o.x * k - orb / 2, top: o.y * k - orb / 2, opacity: pressed ? 0.7 : 1 }]}>
            <o.Icon size={22} color={C.accent} />
            <T w="b" size={10.5} color={C.accent} style={st.orbLabel} numberOfLines={1}>{o.label}</T>
          </Pressable>
        ))}
      </View>

      <Pressable accessibilityRole="button" onPress={() => { tap(); nav.setTab('daily'); }} style={({ pressed }) => [st.strip, pressed && st.pressed]}>
        <Ring size={48} stroke={5} value={done / 2}><T w="b" size={13}>{ar(done)}/٢</T></Ring>
        <View style={st.flex}>
          <T w="b" size={15}>{done === 2 ? 'أكملت وردك اليوم' : done === 1 ? 'باقي خطوة وتكمل يومك' : 'مادة اليوم وسؤال اليوم'}</T>
          <T size={12} color={C.sub}>{s.points > 0 ? `${s.liveStreak > 0 ? `${ar(s.liveStreak)} أيام متواصلة · ` : ''}${ar(s.points)} نقطة` : 'دقيقتين وتكمل يومك'}</T>
        </View>
        <T w="b" size={13} color={C.accent}>{done === 2 ? 'عرض' : 'أكمل'}</T>
      </Pressable>

      <Pressable accessibilityRole="button" onPress={() => { tap(); next ? (next.d.kind === 'session' ? nav.push({ name: 'session', id: next.d.id }) : nav.setTab('deadlines')) : nav.push({ name: 'quickAdd' }); }} style={({ pressed }) => [st.strip, pressed && st.pressed]}>
        <View style={[st.badge, { backgroundColor: next && next.left <= 3 ? C.redSoft : C.greenSoft }]}>
          <T w="b" size={next ? 19 : 22} color={next && next.left <= 3 ? C.red : C.ok}>{next ? ar(next.left) : '+'}</T>
        </View>
        <View style={st.flex}>
          <T w="b" size={15} numberOfLines={1}>{next ? next.d.title : 'أضف جلسة أو مهلة بكلامك'}</T>
          <T size={12} color={C.sub} numberOfLines={1}>{next ? (next.left === 0 ? 'اليوم · ' : next.left === 1 ? 'باقي يوم · ' : `باقي ${ar(next.left)} يوماً · `) + niceDate(next.d.due) + (next.d.time ? ` · ${niceTime(next.d.time)}` : '') : 'قلها لنزيه أو الصق رسالة الموعد، وهو يذكّرك'}</T>
        </View>
        <T w="b" size={13} color={C.accent}>{next ? (next.d.kind === 'session' ? 'الجلسة' : 'المواعيد') : 'أضف'}</T>
      </Pressable>
    </ScrollView>
  );
}

const st = StyleSheet.create({
  fill: { flex: 1, backgroundColor: C.bg }, flex: { flex: 1 },
  brand: { lineHeight: 44 },
  dial: { alignSelf: 'center', marginTop: 10, marginBottom: 14, direction: 'ltr' },
  core: { backgroundColor: C.green, borderWidth: 1, borderColor: C.green2, alignItems: 'center', justifyContent: 'center', gap: 2 },
  orb: { position: 'absolute', backgroundColor: C.card, borderWidth: 1, borderColor: C.line2, alignItems: 'center', justifyContent: 'center' },
  orbLabel: { lineHeight: 15, marginTop: 1 },
  strip: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 66, borderRadius: 33, backgroundColor: C.card, borderWidth: 1, borderColor: C.line, paddingStart: 8, paddingEnd: 18, marginBottom: 10 },
  pressed: { opacity: 0.75 },
  badge: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
});
