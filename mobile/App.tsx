import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { View, StyleSheet, Animated, I18nManager, Easing } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { useFonts } from '@expo-google-fonts/ibm-plex-sans-arabic/useFonts';
import { IBMPlexSansArabic_400Regular } from '@expo-google-fonts/ibm-plex-sans-arabic/400Regular';
import { IBMPlexSansArabic_500Medium } from '@expo-google-fonts/ibm-plex-sans-arabic/500Medium';
import { IBMPlexSansArabic_600SemiBold } from '@expo-google-fonts/ibm-plex-sans-arabic/600SemiBold';
import { IBMPlexSansArabic_700Bold } from '@expo-google-fonts/ibm-plex-sans-arabic/700Bold';
import { C } from './src/theme';
import { NavCtx, Nav, Route, Tab } from './src/nav';
import { StoreProvider, useStore } from './src/store';
import { TabBar } from './src/ui';
import Home from './src/screens/Home';
import Threads from './src/screens/Threads';
import DailyScreen from './src/screens/Daily';
import Deadlines from './src/screens/Deadlines';
import Chat from './src/screens/Chat';
import { AddDeadline, Calc, Library, Law, Saved, Quiz, Settings } from './src/screens/Tools';
import { QuickAdd, SessionDetail } from './src/screens/Sessions';

SplashScreen.preventAutoHideAsync().catch(() => {});
// التطبيق عربي دائماً: الاتجاه من اليمين لليسار مهما كانت لغة الجهاز
if (!I18nManager.isRTL) { try { I18nManager.allowRTL(true); I18nManager.forceRTL(true); } catch {} }

/** صفحة فوق التبويبات تدخل بحركة خفيفة وسريعة. */
function Layer({ children, top }: { children: React.ReactNode; top: boolean }) {
  const a = useRef(new Animated.Value(0)).current;
  useEffect(() => { Animated.timing(a, { toValue: 1, duration: 200, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start(); }, [a]);
  return (
    <Animated.View accessibilityViewIsModal={top} accessibilityElementsHidden={!top} style={[StyleSheet.absoluteFill, { backgroundColor: C.bg, opacity: a, transform: [{ translateY: a.interpolate({ inputRange: [0, 1], outputRange: [18, 0] }) }] }]}>
      {children}
    </Animated.View>
  );
}

function screen(r: Route) {
  switch (r.name) {
    case 'chat': return <Chat threadId={r.threadId} autoMic={r.autoMic} seed={r.seed} />;
    case 'library': return <Library />;
    case 'law': return <Law id={r.id} title={r.title} />;
    case 'quiz': return <Quiz />;
    case 'calc': return <Calc />;
    case 'saved': return <Saved />;
    case 'settings': return <Settings />;
    case 'addDeadline': return <AddDeadline title={r.title} due={r.due} note={r.note} kind={r.kind} time={r.time} court={r.court} caseNo={r.caseNo} />;
    case 'quickAdd': return <QuickAdd autoMic={r.autoMic} />;
    case 'session': return <SessionDetail id={r.id} />;
  }
}

// للتجربة أثناء التطوير فقط: فتح التطبيق على تبويب أو صفحة معيّنة
const DEV_ROUTE = process.env.EXPO_PUBLIC_START_ROUTE;

function Shell() {
  const store = useStore();
  const [tab, setTab] = useState<Tab>((process.env.EXPO_PUBLIC_START_TAB as Tab) || 'home');
  const [stack, setStack] = useState<{ key: number; r: Route }[]>(() => { try { return DEV_ROUTE ? [{ key: 0, r: JSON.parse(DEV_ROUTE) }] : []; } catch { return []; } });
  const n = useRef(0);
  const push = useCallback((r: Route) => setStack((s) => [...s, { key: ++n.current, r }]), []);
  const pop = useCallback(() => setStack((s) => s.slice(0, -1)), []);
  const pickTab = useCallback((t: Tab) => { setStack([]); setTab(t); }, []);
  const nav = useMemo<Nav>(() => ({ tab, setTab: pickTab, push, pop }), [tab, pickTab, push, pop]);
  const fade = useRef(new Animated.Value(1)).current;
  useEffect(() => { fade.setValue(0); Animated.timing(fade, { toValue: 1, duration: 160, useNativeDriver: true }).start(); }, [tab, fade]);
  if (!store.ready) return <View style={st.root} />;
  return (
    <NavCtx.Provider value={nav}>
      <View style={st.root}>
        <Animated.View accessibilityElementsHidden={stack.length > 0} style={[st.fill, { opacity: fade }]}>
          {tab === 'home' ? <Home /> : tab === 'threads' ? <Threads /> : tab === 'daily' ? <DailyScreen /> : <Deadlines />}
        </Animated.View>
        <TabBar />
        {stack.map((x, i) => <Layer key={x.key} top={i === stack.length - 1}>{screen(x.r)}</Layer>)}
      </View>
    </NavCtx.Provider>
  );
}

export default function App() {
  const [loaded, error] = useFonts({ IBMPlexSansArabic_400Regular, IBMPlexSansArabic_500Medium, IBMPlexSansArabic_600SemiBold, IBMPlexSansArabic_700Bold });
  useEffect(() => { if (loaded || error) SplashScreen.hideAsync().catch(() => {}); }, [loaded, error]);
  if (!loaded && !error) return null;
  return (
    <SafeAreaProvider>
      <StoreProvider>
        <StatusBar style="light" />
        <Shell />
      </StoreProvider>
    </SafeAreaProvider>
  );
}

const st = StyleSheet.create({ root: { flex: 1, backgroundColor: C.bg, direction: 'rtl' }, fill: { flex: 1 } });
