import React from 'react';
import { Text, TextProps, StyleSheet } from 'react-native';

/** الواجهة الداكنة: أخضر عميق وذهبي على خلفية شبه سوداء. */
export const C = {
  bg: '#0B1310', card: '#141E1A', card2: '#1B2823', line: '#22312B', line2: '#33473F',
  green: '#1B5A43', green2: '#247055', greenSoft: '#15302A', greenPale: '#CFE6DA',
  gold: '#D9BD6A', goldSoft: '#2C2714', goldText: '#EBD79A', goldText2: '#D9BD6A',
  accent: '#D9BD6A', ok: '#74D6AC', ink: '#0B1310',
  text: '#F2F0E7', sub: '#9BABA2', red: '#F29A9A', redSoft: '#3A1B1B', white: '#FFFFFF',
};
const AR = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];
/** يحوّل الأرقام إلى أرقام عربية (١٢٣) للتواريخ والعدّادات. */
export const ar = (v: string | number) => String(v).replace(/[0-9]/g, (d) => AR[Number(d)]);
export const F = {
  r: 'IBMPlexSansArabic_400Regular', m: 'IBMPlexSansArabic_500Medium',
  s: 'IBMPlexSansArabic_600SemiBold', b: 'IBMPlexSansArabic_700Bold',
};

type TP = TextProps & { w?: keyof typeof F; size?: number; color?: string; center?: boolean };
/** نص عربي بخط التطبيق. يكبر مع إعداد حجم الخط في الجهاز حتى حد معقول. */
export const T = React.memo(function T({ w = 'r', size = 15, color = C.text, center, style, ...rest }: TP) {
  return (
    <Text
      maxFontSizeMultiplier={1.25}
      {...rest}
      style={[st.base, { fontFamily: F[w], fontSize: size, lineHeight: Math.round(size * 1.65), color }, center && st.center, style]}
    />
  );
});
const st = StyleSheet.create({ base: { writingDirection: 'rtl' }, center: { textAlign: 'center' } });

export const shadow = { shadowColor: '#000000', shadowOpacity: 0.45, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: 4 };
