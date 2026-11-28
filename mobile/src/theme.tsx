import React from 'react';
import { Text, TextProps, StyleSheet } from 'react-native';

export const C = {
  bg: '#F3F6F4', card: '#FFFFFF', line: '#E1E8E4', line2: '#CBD6D0',
  green: '#17503B', green2: '#2B6A52', greenSoft: '#E3EEE8', greenPale: '#DCEBE3',
  gold: '#B08D3C', goldSoft: '#F4E9C8', goldText: '#4F3A08', goldText2: '#7A5A12',
  text: '#17211C', sub: '#55615A', red: '#8A2323', redSoft: '#F6DEDA', white: '#FFFFFF',
};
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

export const shadow = { shadowColor: '#0F3828', shadowOpacity: 0.12, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: 4 };
