import { createContext, useContext } from 'react';

export type Tab = 'home' | 'threads' | 'daily' | 'deadlines';
export type Route =
  | { name: 'chat'; threadId?: string; autoMic?: boolean; seed?: string }
  | { name: 'library' }
  | { name: 'law'; id: string; title: string }
  | { name: 'quiz' }
  | { name: 'calc' }
  | { name: 'saved' }
  | { name: 'settings' }
  | { name: 'addDeadline'; title?: string; due?: string; note?: string };

export type Nav = { tab: Tab; setTab: (t: Tab) => void; push: (r: Route) => void; pop: () => void };
export const NavCtx = createContext<Nav | null>(null);
export const useNav = () => { const n = useContext(NavCtx); if (!n) throw new Error('no nav'); return n; };
