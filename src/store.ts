import type { BirthInput } from './saju';
import type { Draw } from './draws';
import type { OddEven, StatMode } from './recommend';

export interface KV { getItem(k: string): string | null; setItem(k: string, v: string): void }

export interface Profile { id: string; name: string; birth: BirthInput }
export interface Settings {
  sajuRatio: number;
  statMode: StatMode;
  statRange: number;
  oddEven: OddEven;
  sumMode: 'any' | 'normal';
  sets: number;
  fixed: number[];
  excluded: number[];
}
/** 사용자가 직접 등록한 번호 (매주 사는 번호 등) */
export interface MyNumber { id: string; label: string; numbers: number[]; createdAt: string }
/** profileId 가 없는 것은 예전 기록(이름으로만 묶음) */
export interface HistoryEntry { id: string; profileId?: string; profileName: string; round: number; createdAt: string; sets: number[][] }

const K = { profiles: 'saju-lotto:profiles', history: 'saju-lotto:history', draws: 'saju-lotto:extra-draws', current: 'saju-lotto:current', theme: 'saju-lotto:theme', settings: 'saju-lotto:settings', mine: 'saju-lotto:my-numbers' };

const newId = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);

export function createStore(kv: KV) {
  const read = <T>(k: string, fallback: T): T => {
    try { const v = kv.getItem(k); return v ? (JSON.parse(v) as T) : fallback; } catch { return fallback; }
  };
  const write = (k: string, v: unknown) => kv.setItem(k, JSON.stringify(v));

  return {
    profiles: () => read<Profile[]>(K.profiles, []),
    saveProfile(p: Omit<Profile, 'id'> & { id?: string }): Profile {
      const list = read<Profile[]>(K.profiles, []);
      const saved: Profile = { ...p, id: p.id ?? newId() };
      const i = list.findIndex((x) => x.id === saved.id);
      if (i >= 0) list[i] = saved; else list.push(saved);
      write(K.profiles, list);
      return saved;
    },
    deleteProfile(id: string) {
      write(K.profiles, read<Profile[]>(K.profiles, []).filter((p) => p.id !== id));
      write(K.history, read<HistoryEntry[]>(K.history, []).filter((h) => h.profileId !== id));
      const st = read<Record<string, Settings>>(K.settings, {});
      const mn = read<Record<string, MyNumber[]>>(K.mine, {});
      delete st[id];
      delete mn[id];
      write(K.settings, st);
      write(K.mine, mn);
    },

    /** 프로필별 추천 조건 (처음이면 null) */
    settings: (profileId: string) => read<Record<string, Settings>>(K.settings, {})[profileId] ?? null,
    saveSettings(profileId: string, v: Settings) {
      write(K.settings, { ...read<Record<string, Settings>>(K.settings, {}), [profileId]: v });
    },

    myNumbers: (profileId: string) => read<Record<string, MyNumber[]>>(K.mine, {})[profileId] ?? [],
    addMyNumber(profileId: string, v: { label: string; numbers: number[] }): MyNumber {
      const nums = [...v.numbers].sort((a, b) => a - b);
      if (nums.length !== 6) throw new Error('번호는 6개를 넣어 주세요.');
      if (nums.some((n) => !Number.isInteger(n) || n < 1 || n > 45)) throw new Error('번호는 1~45 사이여야 해요.');
      if (new Set(nums).size !== 6) throw new Error('겹치는 번호가 있어요.');
      const all = read<Record<string, MyNumber[]>>(K.mine, {});
      const item: MyNumber = { id: newId(), label: v.label.trim(), numbers: nums, createdAt: new Date().toISOString() };
      all[profileId] = [...(all[profileId] ?? []), item];
      write(K.mine, all);
      return item;
    },
    deleteMyNumber(profileId: string, id: string) {
      const all = read<Record<string, MyNumber[]>>(K.mine, {});
      all[profileId] = (all[profileId] ?? []).filter((x) => x.id !== id);
      write(K.mine, all);
    },
    currentProfileId: () => read<string | null>(K.current, null),
    setCurrentProfileId: (id: string) => write(K.current, id),

    /** 저장 기록. 프로필을 주면 그 사람 것만 (예전 기록은 이름으로 찾음) */
    history(of?: Pick<Profile, 'id' | 'name'>): HistoryEntry[] {
      const all = read<HistoryEntry[]>(K.history, []);
      return of ? all.filter((h) => (h.profileId ? h.profileId === of.id : h.profileName === of.name)) : all;
    },
    addHistory(e: Omit<HistoryEntry, 'id' | 'createdAt'>): HistoryEntry {
      const entry: HistoryEntry = { ...e, id: newId(), createdAt: new Date().toISOString() };
      write(K.history, [entry, ...read<HistoryEntry[]>(K.history, [])]);
      return entry;
    },
    deleteHistory(id: string) { write(K.history, read<HistoryEntry[]>(K.history, []).filter((h) => h.id !== id)); },

    /** 앱에서 새로 받은 회차 (public/draws.json 에 없는 것) */
    extraDraws: () => read<Draw[]>(K.draws, []),
    saveExtraDraws: (d: Draw[]) => write(K.draws, d),

    theme: () => read<'light' | 'dark'>(K.theme, 'light'),
    setTheme: (t: 'light' | 'dark') => write(K.theme, t),
  };
}

export type Store = ReturnType<typeof createStore>;
