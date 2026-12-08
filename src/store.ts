import type { BirthInput } from './saju';
import { validDraws, type Draw } from './draws';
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

interface TarotDay {
  date: string;
  picks: number[];
  redrawn?: boolean;
}

/** 백업 파일 형식 버전. 구조를 바꾸면 올린다 */
const BACKUP_VERSION = 1;
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

const newId = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);

/** 저장값의 큰 모양 검사: 배열이어야 하는 곳엔 배열, 사전이어야 하는 곳엔 사전. 틀리면 기본값으로 */
const isProfile = (p: unknown): p is Profile => isObj(p) && typeof p.id === 'string' && typeof p.name === 'string' && isObj(p.birth);
const isHistory = (h: unknown): h is HistoryEntry => isObj(h) && typeof h.id === 'string' && typeof h.profileName === 'string' && Array.isArray(h.sets);
const isMine = (m: unknown): m is MyNumber => isObj(m) && typeof m.id === 'string' && Array.isArray(m.numbers);
const cleanList = <T>(v: unknown, ok: (x: unknown) => x is T): T[] | null => (Array.isArray(v) ? v.filter(ok) : null);
const cleanMap = <T>(v: unknown, ok: (x: unknown) => boolean): Record<string, T> | null => {
  if (!isObj(v)) return null;
  const out: Record<string, T> = {};
  for (const [k, x] of Object.entries(v)) if (ok(x)) out[k] = x as T;
  return out;
};

/** onWriteError: 저장 공간이 가득 찼거나 막혀서 쓰지 못했을 때 부른다 (예외는 던지지 않는다) */
export function createStore(kv: KV, onWriteError: (message: string) => void = () => {}) {
  /** check 가 있으면 읽은 값을 검사·정리하고, null 을 돌려주면 기본값을 쓴다 */
  const read = <T>(k: string, fallback: T, check?: (v: unknown) => T | null): T => {
    try {
      const raw = kv.getItem(k);
      if (!raw) return fallback;
      const v: unknown = JSON.parse(raw);
      if (!check) return v as T;
      return check(v) ?? fallback;
    } catch { return fallback; }
  };
  const write = (k: string, v: unknown) => {
    try { kv.setItem(k, JSON.stringify(v)); } catch { onWriteError('저장하지 못했어요. 기기 저장 공간을 확인해 주세요.'); }
  };
  const readProfiles = () => read<Profile[]>(K.profiles, [], (v) => cleanList(v, isProfile));
  const readHistory = () => read<HistoryEntry[]>(K.history, [], (v) => cleanList(v, isHistory));
  const readSettings = () => read<Record<string, Settings>>(K.settings, {}, (v) => cleanMap<Settings>(v, isObj));
  const readMine = () => read<Record<string, MyNumber[]>>(K.mine, {}, (v) => {
    const m = cleanMap<unknown[]>(v, Array.isArray);
    if (!m) return null;
    return Object.fromEntries(Object.entries(m).map(([k, l]) => [k, l.filter(isMine)]));
  });

  return {
    profiles: () => readProfiles(),
    saveProfile(p: Omit<Profile, 'id'> & { id?: string }): Profile {
      const list = readProfiles();
      const saved: Profile = { ...p, id: p.id ?? newId() };
      const i = list.findIndex((x) => x.id === saved.id);
      if (i >= 0) list[i] = saved; else list.push(saved);
      write(K.profiles, list);
      return saved;
    },
    deleteProfile(id: string) {
      write(K.profiles, readProfiles().filter((p) => p.id !== id));
      write(K.history, readHistory().filter((h) => h.profileId !== id));
      const st = readSettings();
      const mn = readMine();
      delete st[id];
      delete mn[id];
      write(K.settings, st);
      write(K.mine, mn);
    },

    /** 프로필별 추천 조건 (처음이면 null) */
    settings: (profileId: string) => readSettings()[profileId] ?? null,
    saveSettings(profileId: string, v: Settings) {
      write(K.settings, { ...readSettings(), [profileId]: v });
    },

    myNumbers: (profileId: string) => readMine()[profileId] ?? [],
    addMyNumber(profileId: string, v: { label: string; numbers: number[] }): MyNumber {
      const nums = [...v.numbers].sort((a, b) => a - b);
      if (nums.length !== 6) throw new Error('번호는 6개를 넣어 주세요.');
      if (nums.some((n) => !Number.isInteger(n) || n < 1 || n > 45)) throw new Error('번호는 1~45 사이여야 해요.');
      if (new Set(nums).size !== 6) throw new Error('겹치는 번호가 있어요.');
      const all = readMine();
      const item: MyNumber = { id: newId(), label: v.label.trim(), numbers: nums, createdAt: new Date().toISOString() };
      all[profileId] = [...(all[profileId] ?? []), item];
      write(K.mine, all);
      return item;
    },
    deleteMyNumber(profileId: string, id: string) {
      const all = readMine();
      all[profileId] = (all[profileId] ?? []).filter((x) => x.id !== id);
      write(K.mine, all);
    },
    currentProfileId: () => read<string | null>(K.current, null),
    setCurrentProfileId: (id: string) => write(K.current, id),

    /** 저장 기록. 프로필을 주면 그 사람 것만 (예전 기록은 이름으로 찾음) */
    history(of?: Pick<Profile, 'id' | 'name'>): HistoryEntry[] {
      const all = readHistory();
      return of ? all.filter((h) => (h.profileId ? h.profileId === of.id : h.profileName === of.name)) : all;
    },
    addHistory(e: Omit<HistoryEntry, 'id' | 'createdAt'>): HistoryEntry {
      const entry: HistoryEntry = { ...e, id: newId(), createdAt: new Date().toISOString() };
      write(K.history, [entry, ...readHistory()]);
      return entry;
    },
    deleteHistory(id: string) { write(K.history, readHistory().filter((h) => h.id !== id)); },

    /** 앱에서 새로 받은 회차 (public/draws.json 에 없는 것) */
    extraDraws: () => read<Draw[]>(K.draws, [], (v) => (Array.isArray(v) ? validDraws(v) : null)),
    saveExtraDraws: (d: Draw[]) => write(K.draws, d),

    /** 프로필·기록·조건·내 번호를 글 하나로 (받아 온 당첨 기록은 앱이 다시 받으니 빼고, 화면 밝기도 뺀다) */
    exportBackup(): string {
      return JSON.stringify({
        app: 'saju-lotto',
        version: BACKUP_VERSION,
        exportedAt: new Date().toISOString(),
        profiles: readProfiles(),
        history: readHistory(),
        settings: readSettings(),
        myNumbers: readMine(),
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

      const haveP = readProfiles();
      const newP = (profiles as Profile[]).filter((p) => !haveP.some((x) => x.id === p.id));
      write(K.profiles, [...haveP, ...newP]);

      const haveH = readHistory();
      const newH = (history as HistoryEntry[]).filter((h) => !haveH.some((x) => x.id === h.id));
      write(K.history, [...haveH, ...newH].sort((a, b) => b.createdAt.localeCompare(a.createdAt)));

      const st = readSettings();
      for (const [id, v] of Object.entries(settings)) if (!(id in st)) st[id] = v as Settings;
      write(K.settings, st);

      const mn = readMine();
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
      const v = read<Record<string, TarotDay>>(K.tarot, {})[ownerId];
      return v?.date === date ? v.picks : [];
    },
    saveTarotPicks(ownerId: string, date: string, picks: number[]) {
      const all = read<Record<string, TarotDay>>(K.tarot, {});
      const redrawn = all[ownerId]?.date === date && all[ownerId].redrawn;
      write(K.tarot, { ...all, [ownerId]: { date, picks, ...(redrawn ? { redrawn } : {}) } });
    },
    /** 오늘 이미 다시 뽑기를 썼는지 */
    tarotRedrawn(ownerId: string, date: string): boolean {
      const v = read<Record<string, TarotDay>>(K.tarot, {})[ownerId];
      return v?.date === date && !!v.redrawn;
    },
    /** 오늘 카드를 비우고 다시 고르게 한다. 하루 한 번만 */
    redrawTarot(ownerId: string, date: string): boolean {
      const all = read<Record<string, TarotDay>>(K.tarot, {});
      const v = all[ownerId];
      if (v?.date !== date || v.redrawn) return false;
      write(K.tarot, { ...all, [ownerId]: { date, picks: [], redrawn: true } });
      return true;
    },

    theme: () => read<'light' | 'dark'>(K.theme, 'light'),
    setTheme: (t: 'light' | 'dark') => write(K.theme, t),
  };
}

export type Store = ReturnType<typeof createStore>;
