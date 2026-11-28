import React from 'react';
import { View, Pressable, StyleSheet, ViewStyle, StyleProp, Platform } from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, G } from 'react-native-svg';
import * as Haptics from 'expo-haptics';
import { C, T, shadow, ar } from './theme';
import { IBack, IHome, IChat, ISun, IClock, IMic } from './icons';
import { useNav, Tab } from './nav';

export const tap = () => { Haptics.selectionAsync().catch(() => {}); };

/** زر بمساحة لمس لا تقل عن 44 نقطة. */
export function Btn({ label, onPress, kind = 'solid', style, disabled, small }: { label: string; onPress: () => void; kind?: 'solid' | 'line' | 'soft'; style?: StyleProp<ViewStyle>; disabled?: boolean; small?: boolean }) {
  const bg = kind === 'solid' ? C.gold : kind === 'soft' ? C.greenSoft : 'transparent';
  return (
    <Pressable
      accessibilityRole="button" disabled={disabled}
      onPress={() => { tap(); onPress(); }}
      style={({ pressed }) => [st.btn, small && st.btnSmall, { backgroundColor: bg, borderColor: kind === 'line' ? C.line2 : bg, transform: [{ scale: pressed ? 0.98 : 1 }], opacity: disabled ? 0.45 : pressed ? 0.8 : 1 }, style]}>
      <T w="b" size={small ? 13 : 15} color={kind === 'solid' ? C.ink : C.accent}>{label}</T>
    </Pressable>
  );
}

/** صفحة داخلية: رأس فيه زر رجوع وعنوان. */
export function Page({ title, sub, right, children, tint }: { title: string; sub?: string; right?: React.ReactNode; children: React.ReactNode; tint?: string }) {
  const ins = useSafeAreaInsets();
  const nav = useNav();
  return (
    <View style={st.fill}>
      <View style={[st.head, { paddingTop: ins.top + 6, backgroundColor: tint || C.card }]}>
        <Pressable accessibilityRole="button" accessibilityLabel="رجوع" hitSlop={6} onPress={() => { tap(); nav.pop(); }} style={st.back}>
          <IBack color={C.accent} sw={2} />
        </Pressable>
        <View style={st.flex}>
          <T w="b" size={17} numberOfLines={1}>{title}</T>
          {sub ? <T size={12} color={C.sub} numberOfLines={1}>{sub}</T> : null}
        </View>
        {right}
      </View>
      {children}
    </View>
  );
}

/** حلقة تقدّم. */
export const Ring = React.memo(function Ring({ size, stroke, value, track = C.line, color = C.gold, children }: { size: number; stroke: number; value: number; track?: string; color?: string; children?: React.ReactNode }) {
  const r = (size - stroke) / 2, c = 2 * Math.PI * r, v = Math.max(0, Math.min(1, value));
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={track} strokeWidth={stroke} fill="none" />
        {v > 0 ? (
          <G rotation={-90} origin={`${size / 2}, ${size / 2}`}>
            <Circle cx={size / 2} cy={size / 2} r={r} stroke={color} strokeWidth={stroke} strokeLinecap="round" fill="none" strokeDasharray={`${c * v} ${c}`} />
          </G>
        ) : null}
      </Svg>
      {children}
    </View>
  );
});

const TABS: { id: Tab; label: string; Icon: typeof IHome }[] = [
  { id: 'home', label: 'الرئيسية', Icon: IHome }, { id: 'threads', label: 'المحادثات', Icon: IChat },
  { id: 'daily', label: 'اليومي', Icon: ISun }, { id: 'deadlines', label: 'مواعيدي', Icon: IClock },
];
/** الشريط السفلي العائم، والمايك في وسطه. */
export const TabBar = React.memo(function TabBar() {
  const nav = useNav();
  const ins = useSafeAreaInsets();
  const item = (t: (typeof TABS)[number]) => {
    const on = nav.tab === t.id;
    return (
      <Pressable key={t.id} accessibilityRole="tab" accessibilityState={{ selected: on }} onPress={() => { tap(); nav.setTab(t.id); }} style={st.tab}>
        <t.Icon size={22} color={on ? C.gold : C.sub} />
        <T w={on ? 'b' : 'm'} size={11} color={on ? C.text : C.sub} style={st.tabLabel}>{t.label}</T>
      </Pressable>
    );
  };
  return (
    <View style={[st.barWrap, { paddingBottom: Math.max(ins.bottom, 12) }]} pointerEvents="box-none">
      <View style={[st.bar, shadow]}>
        {TABS.slice(0, 2).map(item)}
        <Pressable accessibilityRole="button" accessibilityLabel="اسأل نزيه بصوتك" onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {}); nav.push({ name: 'chat', autoMic: true }); }} style={st.mic}>
          <IMic size={26} color={C.ink} />
        </Pressable>
        {TABS.slice(2).map(item)}
      </View>
    </View>
  );
});
export const TAB_SPACE = 96;

/** منتقي تاريخ بسيط: يوم / شهر / سنة. */
const MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
const DAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
export const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const fromIso = (s: string) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
export const niceDate = (s: string) => { const d = fromIso(s); return `${DAYS[d.getDay()]} ${ar(d.getDate())} ${MONTHS[d.getMonth()]} ${ar(d.getFullYear())}`; };
/** التاريخ الهجري (تقويم أم القرى) كما يحسبه الجهاز. يرجع نصاً فارغاً إن لم يتوفر. */
export const hijri = (s: string) => {
  try {
    const out = new Intl.DateTimeFormat('ar-SA-u-ca-islamic-umalqura-nu-arab', { day: 'numeric', month: 'long', year: 'numeric' }).format(fromIso(s));
    const y = Number(out.replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))).match(/\d{4}/)?.[0] || 0);
    return y >= 1400 && y <= 1600 ? out.replace(/\s*هـ?\s*$/, '') + ' هـ' : '';
  } catch { return ''; }
};
export const niceTime = (hhmm: string) => { const [h, m] = hhmm.split(':').map(Number); return `${ar(h % 12 || 12)}:${ar(String(m).padStart(2, '0'))} ${h < 12 ? 'ص' : 'م'}`; };
export const hhmm = (d: Date) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
export const addDays = (s: string, n: number) => { const d = fromIso(s); d.setDate(d.getDate() + n); return iso(d); };

export function DateStepper({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const d = fromIso(value);
  const move = (part: 'd' | 'm' | 'y', by: number) => {
    const n = new Date(d);
    if (part === 'd') n.setDate(n.getDate() + by);
    else if (part === 'm') { const day = n.getDate(); n.setDate(1); n.setMonth(n.getMonth() + by); n.setDate(Math.min(day, new Date(n.getFullYear(), n.getMonth() + 1, 0).getDate())); }
    else { const day = n.getDate(); n.setDate(1); n.setFullYear(n.getFullYear() + by); n.setDate(Math.min(day, new Date(n.getFullYear(), n.getMonth() + 1, 0).getDate())); }
    tap(); onChange(iso(n));
  };
  const col = (part: 'd' | 'm' | 'y', label: string, name: string, grow: number) => (
    <View style={[st.stepCol, { flex: grow }]}>
      <Pressable accessibilityRole="button" accessibilityLabel={`زيادة ${name}`} onPress={() => move(part, 1)} style={st.stepBtn}><T w="b" size={20} color={C.accent}>+</T></Pressable>
      <T w="b" size={17} center>{ar(label)}</T>
      <Pressable accessibilityRole="button" accessibilityLabel={`إنقاص ${name}`} onPress={() => move(part, -1)} style={st.stepBtn}><T w="b" size={20} color={C.accent}>−</T></Pressable>
    </View>
  );
  return (
    <View>
      <View style={st.stepRow}>
        {col('d', String(d.getDate()), 'اليوم', 1)}
        {col('m', MONTHS[d.getMonth()], 'الشهر', 1.5)}
        {col('y', String(d.getFullYear()), 'السنة', 1.2)}
      </View>
    </View>
  );
}

/** اختيار التاريخ (ومعه الوقت اختيارياً): عجلة الآيفون، وتحتها الميلادي والهجري. */
export function DatePick({ value, time, onChange, onTime }: { value: string; time?: string; onChange: (v: string) => void; onTime?: (t: string) => void }) {
  const d = fromIso(value);
  if (time) { const [h, m] = time.split(':').map(Number); d.setHours(h, m, 0, 0); }
  const h = hijri(value);
  return (
    <View style={st.pick}>
      {Platform.OS === 'ios' ? (
        <DateTimePicker
          value={d} mode={time ? 'datetime' : 'date'} display="spinner" locale="ar" themeVariant="dark" textColor={C.text} minuteInterval={5}
          onChange={(_, nd) => { if (!nd) return; onChange(iso(nd)); if (time && onTime) onTime(hhmm(nd)); }}
          style={st.wheel}
        />
      ) : (
        <DateStepper value={value} onChange={onChange} />
      )}
      <View style={st.pickFoot}>
        <T w="b" size={14} center>{niceDate(value)}{time ? ` · ${niceTime(time)}` : ''}</T>
        {h ? <T size={13} color={C.gold} center>{h}</T> : null}
      </View>
    </View>
  );
}

const st = StyleSheet.create({
  fill: { flex: 1, backgroundColor: C.bg }, flex: { flex: 1 },
  btn: { minHeight: 50, borderRadius: 14, borderWidth: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 18 },
  btnSmall: { minHeight: 44, borderRadius: 12, paddingHorizontal: 14 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingBottom: 8, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: C.line },
  back: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  barWrap: { position: 'absolute', start: 0, end: 0, bottom: 0, paddingHorizontal: 16 },
  bar: { height: 64, borderRadius: 32, backgroundColor: C.card2, borderWidth: 1, borderColor: C.line2, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 6 },
  tab: { flex: 1, height: 60, alignItems: 'center', justifyContent: 'center' },
  tabLabel: { lineHeight: 16, marginTop: 2 },
  mic: { width: 62, height: 62, borderRadius: 31, backgroundColor: C.gold, alignItems: 'center', justifyContent: 'center', marginTop: -28, borderWidth: 4, borderColor: C.bg },
  pick: { backgroundColor: C.card, borderRadius: 18, borderWidth: 1, borderColor: C.line, overflow: 'hidden' },
  wheel: { height: 170, alignSelf: 'stretch' },
  pickFoot: { paddingVertical: 10, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: C.line, gap: 2 },
  stepRow: { flexDirection: 'row', gap: 8, padding: 8 },
  stepCol: { backgroundColor: C.card2, borderRadius: 14, borderWidth: 1, borderColor: C.line, alignItems: 'center', paddingVertical: 2 },
  stepBtn: { width: '100%', height: 44, alignItems: 'center', justifyContent: 'center' },
});
