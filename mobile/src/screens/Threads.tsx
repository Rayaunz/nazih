import React, { useCallback } from 'react';
import { View, Pressable, StyleSheet, FlatList, Alert } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C, T, ar } from '../theme';
import { IChat, IMic, IPlus } from '../icons';
import { tap, TAB_SPACE } from '../ui';
import { useNav } from '../nav';
import { useStore, Thread } from '../store';

const when = (at: number) => {
  const d = new Date(at), now = new Date();
  if (d.toDateString() === now.toDateString()) { const h = d.getHours(), m = String(d.getMinutes()).padStart(2, '0'); return `${ar(h % 12 || 12)}:${ar(m)} ${h < 12 ? 'ص' : 'م'}`; }
  const diff = Math.floor((now.getTime() - at) / 86400000);
  return diff < 1 ? 'أمس' : diff < 7 ? `قبل ${ar(diff + 1)} أيام` : ar(`${d.getDate()}/${d.getMonth() + 1}`);
};

export default function Threads() {
  const nav = useNav();
  const s = useStore();
  const ins = useSafeAreaInsets();
  const remove = useCallback((t: Thread) => {
    Alert.alert('حذف المحادثة', `تبي تحذف «${t.title}»؟`, [{ text: 'إلغاء', style: 'cancel' }, { text: 'حذف', style: 'destructive', onPress: () => s.removeThread(t.id) }]);
  }, [s]);
  const row = useCallback(({ item }: { item: Thread }) => {
    const last = item.msgs[item.msgs.length - 1];
    return (
      <Pressable accessibilityRole="button" accessibilityHint="اضغط مطولاً للحذف" onPress={() => { tap(); nav.push({ name: 'chat', threadId: item.id }); }} onLongPress={() => remove(item)} style={({ pressed }) => [st.row, pressed && { opacity: 0.7 }]}>
        <View style={st.ico}>{item.msgs[0]?.voice ? <IMic color={C.accent} /> : <IChat color={C.accent} />}</View>
        <View style={st.flex}>
          <View style={st.top}>
            <T w="b" size={16} numberOfLines={1} style={st.flex}>{item.title}</T>
            <T size={12} color={C.sub}>{when(item.at)}</T>
          </View>
          <T size={13} color={C.sub} numberOfLines={1}>{last ? (last.role === 'assistant' ? 'نزيه: ' : 'أنت: ') + last.content : ''}</T>
        </View>
      </Pressable>
    );
  }, [nav, remove]);

  return (
    <View style={[st.fill, { paddingTop: ins.top + 12 }]}>
      <View style={st.head}>
        <T w="b" size={26} color={C.accent} style={{ lineHeight: 38 }}>المحادثات</T>
        <Pressable accessibilityRole="button" accessibilityLabel="محادثة جديدة" onPress={() => { tap(); nav.push({ name: 'chat' }); }} style={st.new}><IPlus color={C.ink} /></Pressable>
      </View>
      <FlatList
        data={s.threads} keyExtractor={(t) => t.id} renderItem={row}
        contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: TAB_SPACE + ins.bottom + 12, flexGrow: 1 }}
        ListEmptyComponent={
          <View style={st.empty}>
            <T w="b" size={17} center>ما عندك محادثات للحين</T>
            <T size={14} color={C.sub} center>اضغط المايك تحت واسأل نزيه بصوتك، أو ابدأ محادثة مكتوبة من زر الإضافة.</T>
          </View>
        }
        showsVerticalScrollIndicator={false}
      />
    </View>
  );
}

const st = StyleSheet.create({
  fill: { flex: 1, backgroundColor: C.bg }, flex: { flex: 1 },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, marginBottom: 6 },
  new: { width: 44, height: 44, borderRadius: 22, backgroundColor: C.gold, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: C.line },
  ico: { width: 48, height: 48, borderRadius: 14, backgroundColor: C.greenSoft, alignItems: 'center', justifyContent: 'center' },
  top: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 6, paddingHorizontal: 20 },
});
