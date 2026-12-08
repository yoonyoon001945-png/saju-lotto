import type { BirthInput } from './saju';
import type { Draw } from './draws';
import type { OddEven, StatMode } from './recommend';
import type { SumMode } from './sums';
import type { MixState } from './mix';

export interface KV { getItem(k: string): string | null; setItem(k: string, v: string): void }

export interface Profile { id: string; name: string; birth: BirthInput }
export interface Settings {
  /** 예전 판의 사주:통계 비중 (mix 가 없을 때만 읽는다) */
  sajuRatio?: number;
  mix?: MixState;
  statMode: StatMode;
  statRange: number;
  oddEven: OddEven;
  sumMode: SumMode;
  sets: number;
  fixed: number[];
  excluded: number[];
}
/** 사용자가 직접 등록한 번호 (매주 사는 번호 등) */
export interface MyNumber { id: string; label: string; numbers: number[]; createdAt: string }
/** profileId 가 없는 것은 예전 기록(이름으로만 묶음) */
export interface HistoryEntry { id: string; profileId?: string; profileName: string; round: number; createdAt: string; sets: number[][] }

const K = { profiles: 'saju-lotto:profiles', history: 'saju-lotto:history', draws: 'saju-lotto:extra-draws', current: 'saju-lotto:current', theme: 'saju-lotto:theme', settings: 'saju-lotto:settings', mine: 'saju-lotto:my-numbers', tarot: 'saju-lotto:tarot' };

/** 백업 파일 형식 버전. 구조를 바꾸면 올린다 */
const BACKUP_VERSION = 1;
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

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

    /** 프로필·기록·조건·내 번호를 글 하나로 (받아 온 당첨 기록은 앱이 다시 받으니 빼고, 화면 밝기도 뺀다) */
    exportBackup(): string {
      return JSON.stringify({
        app: 'saju-lotto',
        version: BACKUP_VERSION,
        exportedAt: new Date().toISOString(),
        profiles: read<Profile[]>(K.profiles, []),
        history: read<HistoryEntry[]>(K.history, []),
        settings: read<Record<string, Settings>>(K.settings, {}),
        myNumbers: read<Record<string, MyNumber[]>>(K.mine, {}),
        current: read<string | null>(K.current, null),
      }, null, 2);
    },
    /**
     * 백업을 합쳐 넣는다. 같은 id 는 지금 있는 것을 지키고 없는 것만 더하므로 몇 번 가져와도 늘어나지 않는다.
     * 백업이 잘못됐으면 아무것도 바꾸지 않고 오류를 던진다. 새로 더해진 개수를 돌려준다.
     */
    importBackup(text: string): { profiles: number; history: number; myNumbers: number } {
      const bad = () => new Error('백업 파일이 아니에요. 사주 로또에서 내보낸 파일을 골라 주세요.');
      let d: unknown;
      try { d = JSON.parse(text); } catch { throw bad(); }
      if (!isObj(d) || d.app !== 'saju-lotto') throw bad();
      if (typeof d.version === 'number' && d.version > BACKUP_VERSION) throw new Error('더 새 버전에서 만든 백업이에요. 앱을 새 버전으로 바꾼 뒤 다시 해 주세요.');
      const { profiles = [], history = [], settings = {}, myNumbers = {} } = d;
      if (!Array.isArray(profiles) || !Array.isArray(history) || !isObj(settings) || !isObj(myNumbers)) throw bad();
      if (!profiles.every((p) => isObj(p) && typeof p.id === 'string' && typeof p.name === 'string' && isObj(p.birth))) throw bad();
      if (!history.every((h) => isObj(h) && typeof h.id === 'string' && Array.isArray(h.sets))) throw bad();
      if (!Object.values(myNumbers).every((l) => Array.isArray(l) && l.every((m) => isObj(m) && typeof m.id === 'string' && Array.isArray(m.numbers)))) throw bad();

      const haveP = read<Profile[]>(K.profiles, []);
      const newP = (profiles as Profile[]).filter((p) => !haveP.some((x) => x.id === p.id));
      write(K.profiles, [...haveP, ...newP]);

      const haveH = read<HistoryEntry[]>(K.history, []);
      const newH = (history as HistoryEntry[]).filter((h) => !haveH.some((x) => x.id === h.id));
      write(K.history, [...haveH, ...newH].sort((a, b) => b.createdAt.localeCompare(a.createdAt)));

      const st = read<Record<string, Settings>>(K.settings, {});
      for (const [id, v] of Object.entries(settings)) if (!(id in st)) st[id] = v as Settings;
      write(K.settings, st);

      const mn = read<Record<string, MyNumber[]>>(K.mine, {});
      let addedM = 0;
      for (const [id, list] of Object.entries(myNumbers) as [string, MyNumber[]][]) {
        const have = mn[id] ?? [];
        const fresh = list.filter((m) => !have.some((x) => x.id === m.id));
        addedM += fresh.length;
        mn[id] = [...have, ...fresh];
      }
      write(K.mine, mn);

      if (typeof d.current === 'string' && read<string | null>(K.current, null) === null) write(K.current, d.current);
      return { profiles: newP.length, history: newH.length, myNumbers: addedM };
    },

    /** 오늘 고른 타로 자리 (사람별, 그날 것만) */
    tarotPicks(ownerId: string, date: string): number[] {
      const v = read<Record<string, { date: string; picks: number[] }>>(K.tarot, {})[ownerId];
      return v?.date === date ? v.picks : [];
    },
    saveTarotPicks(ownerId: string, date: string, picks: number[]) {
      write(K.tarot, { ...read<Record<string, unknown>>(K.tarot, {}), [ownerId]: { date, picks } });
    },

    theme: () => read<'light' | 'dark'>(K.theme, 'light'),
    setTheme: (t: 'light' | 'dark') => write(K.theme, t),
  };
}

export type Store = ReturnType<typeof createStore>;
