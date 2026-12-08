import { beforeEach, describe, expect, it } from 'vitest';
import { createStore, type KV } from './store';

function memoryKV(): KV {
  const m = new Map<string, string>();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v) };
}

describe('store', () => {
  let kv: KV;
  beforeEach(() => { kv = memoryKV(); });

  it('프로필을 저장하고 다시 열어도 남아 있다', () => {
    const a = createStore(kv);
    const p = a.saveProfile({ name: '엄마', birth: { calendar: 'lunar', year: 1960, month: 5, day: 3 } });
    expect(createStore(kv).profiles()).toEqual([p]);
  });

  it('같은 id로 저장하면 수정, 삭제도 된다', () => {
    const s = createStore(kv);
    const p = s.saveProfile({ name: '나', birth: { calendar: 'solar', year: 1985, month: 3, day: 15 } });
    s.saveProfile({ ...p, name: '나(수정)' });
    expect(s.profiles().map((x) => x.name)).toEqual(['나(수정)']);
    s.deleteProfile(p.id);
    expect(s.profiles()).toEqual([]);
  });

  it('추천 기록은 최신 것이 먼저', () => {
    const s = createStore(kv);
    s.addHistory({ profileName: '나', round: 1253, sets: [[1, 2, 3, 4, 5, 6]] });
    s.addHistory({ profileName: '나', round: 1254, sets: [[7, 8, 9, 10, 11, 12]] });
    expect(s.history().map((h) => h.round)).toEqual([1254, 1253]);
  });

  it('저장된 값이 깨져 있으면 빈 목록으로 시작', () => {
    kv.setItem('saju-lotto:profiles', '{깨짐');
    expect(createStore(kv).profiles()).toEqual([]);
  });
});

describe('프로필별 설정 기억', () => {
  const kv = memoryKV();
  const s = createStore(kv);
  const mine = { sajuRatio: 70, statMode: 'hot' as const, statRange: 100, oddEven: '4:2' as const, sumMode: 'any' as const, sets: 3, fixed: [7, 23], excluded: [4] };

  it('저장한 설정을 다음에 켜도 그대로 꺼낸다', () => {
    s.saveSettings('a', mine);
    expect(createStore(kv).settings('a')).toEqual(mine);
  });

  it('프로필마다 따로 기억하고, 처음 보는 프로필은 null', () => {
    s.saveSettings('b', { ...mine, fixed: [1] });
    expect(s.settings('a')!.fixed).toEqual([7, 23]);
    expect(s.settings('b')!.fixed).toEqual([1]);
    expect(s.settings('zzz')).toBeNull();
  });

  it('프로필을 지우면 그 설정과 내 번호도 지운다', () => {
    const p = s.saveProfile({ name: '삭제', birth: { calendar: 'solar', year: 1990, month: 1, day: 1 } });
    s.saveSettings(p.id, mine);
    s.addMyNumber(p.id, { label: '매주', numbers: [1, 2, 3, 4, 5, 6] });
    s.deleteProfile(p.id);
    expect(s.settings(p.id)).toBeNull();
    expect(s.myNumbers(p.id)).toEqual([]);
  });
});

describe('내 번호 직접 등록', () => {
  it('등록하면 작은 순으로 정리해 저장하고, 지울 수 있다', () => {
    const s = createStore(memoryKV());
    const n = s.addMyNumber('a', { label: '매주 사는 번호', numbers: [45, 3, 17, 8, 22, 31] });
    expect(n.numbers).toEqual([3, 8, 17, 22, 31, 45]);
    expect(s.myNumbers('a').map((x) => x.label)).toEqual(['매주 사는 번호']);
    expect(s.myNumbers('b')).toEqual([]);
    s.deleteMyNumber('a', n.id);
    expect(s.myNumbers('a')).toEqual([]);
  });

  it('6개가 아니거나, 겹치거나, 1~45 밖이면 거절한다', () => {
    const s = createStore(memoryKV());
    expect(() => s.addMyNumber('a', { label: '', numbers: [1, 2, 3, 4, 5] })).toThrow('6개');
    expect(() => s.addMyNumber('a', { label: '', numbers: [1, 1, 3, 4, 5, 6] })).toThrow('겹');
    expect(() => s.addMyNumber('a', { label: '', numbers: [0, 2, 3, 4, 5, 6] })).toThrow('1~45');
    expect(s.myNumbers('a')).toEqual([]);
  });
});

describe('저장 기록은 프로필별', () => {
  it('이름이 같아도 프로필이 다르면 섞이지 않고, 이름을 바꿔도 내 기록은 남는다', () => {
    const s = createStore(memoryKV());
    const a = s.saveProfile({ name: '민수', birth: { calendar: 'solar', year: 1990, month: 1, day: 1 } });
    const b = s.saveProfile({ name: '민수', birth: { calendar: 'solar', year: 1991, month: 2, day: 2 } });
    s.addHistory({ profileId: a.id, profileName: a.name, round: 1253, sets: [[1, 2, 3, 4, 5, 6]] });
    s.addHistory({ profileId: b.id, profileName: b.name, round: 1253, sets: [[7, 8, 9, 10, 11, 12]] });
    s.saveProfile({ ...a, name: '민수(형)' });
    const renamed = s.profiles().find((p) => p.id === a.id)!;
    expect(s.history(renamed).map((h) => h.sets[0][0])).toEqual([1]);
    expect(s.history(b).map((h) => h.sets[0][0])).toEqual([7]);
  });

  it('예전 기록(프로필 id 없이 이름만 있는 것)은 이름으로 찾아 준다', () => {
    const kv = memoryKV();
    kv.setItem('saju-lotto:history', JSON.stringify([{ id: 'x', profileName: '엄마', round: 1200, createdAt: '2026-01-01', sets: [[1, 2, 3, 4, 5, 6]] }]));
    const s = createStore(kv);
    expect(s.history({ id: 'mom', name: '엄마' })).toHaveLength(1);
    expect(s.history({ id: 'me', name: '나' })).toHaveLength(0);
  });

  it('프로필을 지우면 그 사람의 기록도 지운다', () => {
    const s = createStore(memoryKV());
    const a = s.saveProfile({ name: '나', birth: { calendar: 'solar', year: 1990, month: 1, day: 1 } });
    s.addHistory({ profileId: a.id, profileName: a.name, round: 1253, sets: [[1, 2, 3, 4, 5, 6]] });
    s.deleteProfile(a.id);
    expect(s.history()).toEqual([]);
  });
});

// 백업: 앱을 지우거나 폰을 바꿔도 프로필·기록·내 번호를 파일 하나로 옮긴다
describe('백업 내보내기·가져오기', () => {
  const birth = { calendar: 'solar' as const, year: 1985, month: 3, day: 15, hour: 9, minute: 30, place: '부산' };
  const settings = { sajuRatio: 70, statMode: 'cold' as const, statRange: 100, oddEven: '4:2' as const, sumMode: 'any' as const, sets: 3, fixed: [7], excluded: [13] };

  function filled() {
    const s = createStore(memoryKV());
    const p = s.saveProfile({ name: '나', birth });
    s.addHistory({ profileId: p.id, profileName: p.name, round: 1253, sets: [[1, 2, 3, 4, 5, 6]] });
    s.addHistory({ profileId: 'guest', profileName: '사주 없이', round: 1253, sets: [[7, 8, 9, 10, 11, 12]] });
    s.addMyNumber(p.id, { label: '생일', numbers: [3, 15, 19, 21, 30, 44] });
    s.saveSettings(p.id, settings);
    s.setCurrentProfileId(p.id);
    return { s, p };
  }

  it('내보낸 글을 빈 앱에 가져오면 프로필·기록·내 번호·조건이 그대로 돌아온다', () => {
    const { s, p } = filled();
    const fresh = createStore(memoryKV());
    const r = fresh.importBackup(s.exportBackup());
    expect(r).toEqual({ profiles: 1, history: 2, myNumbers: 1 });
    expect(fresh.profiles()).toEqual([p]);
    expect(fresh.history(p)).toHaveLength(1);
    expect(fresh.history({ id: 'guest', name: '사주 없이' })).toHaveLength(1);
    expect(fresh.myNumbers(p.id).map((m) => m.numbers)).toEqual([[3, 15, 19, 21, 30, 44]]);
    expect(fresh.settings(p.id)).toEqual(settings);
    expect(fresh.currentProfileId()).toBe(p.id);
  });

  it('같은 백업을 두 번 가져와도 겹쳐서 늘어나지 않는다', () => {
    const { s } = filled();
    const text = s.exportBackup();
    const fresh = createStore(memoryKV());
    fresh.importBackup(text);
    const again = fresh.importBackup(text);
    expect(again).toEqual({ profiles: 0, history: 0, myNumbers: 0 });
    expect(fresh.profiles()).toHaveLength(1);
    expect(fresh.history()).toHaveLength(2);
  });

  it('이미 있는 프로필은 덮어쓰지 않고, 없는 것만 더한다', () => {
    const { s } = filled();
    const text = s.exportBackup();
    const other = createStore(memoryKV());
    const mine = other.saveProfile({ name: '다른 사람', birth });
    other.importBackup(text);
    expect(other.profiles().map((p) => p.name).sort()).toEqual(['나', '다른 사람']);
    expect(other.profiles().find((p) => p.id === mine.id)?.name).toBe('다른 사람');
  });

  it('백업이 아닌 글이나 깨진 글은 알기 쉬운 오류로 거절하고 아무것도 바꾸지 않는다', () => {
    const s = createStore(memoryKV());
    s.saveProfile({ name: '나', birth });
    expect(() => s.importBackup('안녕')).toThrow('백업 파일이 아니에요');
    expect(() => s.importBackup('{"app":"다른앱"}')).toThrow('백업 파일이 아니에요');
    expect(() => s.importBackup(JSON.stringify({ app: 'saju-lotto', version: 1, profiles: 'x' }))).toThrow('백업 파일이 아니에요');
    expect(s.profiles()).toHaveLength(1);
  });

  it('더 새로운 버전의 백업은 안내와 함께 거절한다', () => {
    const s = createStore(memoryKV());
    expect(() => s.importBackup(JSON.stringify({ app: 'saju-lotto', version: 99 }))).toThrow('새 버전');
  });
});

describe('저장값 검사와 쓰기 실패', () => {
  const mem = () => { const m = new Map<string, string>(); return { m, kv: { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) } }; };
  const good = { round: 5, numbers: [1, 2, 3, 4, 5, 6], bonus: 7, date: '2003-01-04' };

  it('저장된 받은 회차에서 틀린 것은 버리고 맞는 것만 읽는다', () => {
    const { m, kv } = mem();
    m.set('saju-lotto:extra-draws', JSON.stringify([good, { ...good, round: 6, numbers: [1, null, 3, 4, 5, 6] }, { ...good, round: 7, bonus: 99 }, 'x']));
    expect(createStore(kv).extraDraws()).toEqual([good]);
  });
  it('저장값 모양이 틀리면(배열이어야 하는데 객체 등) 빈 값으로 읽는다', () => {
    const { m, kv } = mem();
    m.set('saju-lotto:profiles', '{"a":1}');
    m.set('saju-lotto:history', '"x"');
    m.set('saju-lotto:settings', '[1]');
    m.set('saju-lotto:my-numbers', '5');
    const s = createStore(kv);
    expect(s.profiles()).toEqual([]);
    expect(s.history()).toEqual([]);
    expect(s.settings('a')).toBeNull();
    expect(s.myNumbers('a')).toEqual([]);
  });
  it('글자 모양이 아닌 프로필·기록 항목은 걸러낸다', () => {
    const { m, kv } = mem();
    m.set('saju-lotto:profiles', JSON.stringify([{ id: 'a', name: '나', birth: { year: 1990 } }, { id: 1 }, null]));
    m.set('saju-lotto:history', JSON.stringify([{ id: 'h', profileName: '나', round: 1, createdAt: 'x', sets: [[1, 2, 3, 4, 5, 6]] }, { id: 'bad', sets: 'x' }]));
    const s = createStore(kv);
    expect(s.profiles().map((p) => p.id)).toEqual(['a']);
    expect(s.history().map((h) => h.id)).toEqual(['h']);
  });
  it('저장 공간이 가득 차 쓰기가 실패해도 예외를 던지지 않고 알려 준다', () => {
    const errors: string[] = [];
    const kv = { getItem: () => null, setItem: () => { throw new Error('QuotaExceededError'); } };
    const s = createStore(kv, (msg) => errors.push(msg));
    expect(() => s.addHistory({ profileName: '나', round: 1, sets: [[1, 2, 3, 4, 5, 6]] })).not.toThrow();
    expect(() => s.setTheme('dark')).not.toThrow();
    expect(errors.length).toBe(2);
  });
});

describe('오늘의 타로 저장', () => {
  const kv = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) }; };
  it('사람별로 저장하고, 날이 바뀌면 비어 있다', () => {
    const s = createStore(kv());
    s.saveTarotPicks('me', '2026-12-07', [3, 1, 20]);
    expect(s.tarotPicks('me', '2026-12-07')).toEqual([3, 1, 20]);
    expect(s.tarotPicks('me', '2026-12-08')).toEqual([]);
    expect(s.tarotPicks('mom', '2026-12-07')).toEqual([]);
  });

  it('하루에 한 번만 다시 뽑을 수 있고, 다음 날에는 다시 기회가 생긴다', () => {
    const map = new Map<string, string>();
    const s = createStore({ getItem: (k) => map.get(k) ?? null, setItem: (k, v) => void map.set(k, v) });
    s.saveTarotPicks('me', '2026-12-08', [3, 1, 20]);
    expect(s.tarotRedrawn('me', '2026-12-08')).toBe(false);
    expect(s.redrawTarot('me', '2026-12-08')).toBe(true);
    expect(s.tarotPicks('me', '2026-12-08')).toEqual([]);
    // 새로 고르는 동안에도 '다시 뽑음' 표시가 남는다
    s.saveTarotPicks('me', '2026-12-08', [5, 6, 7]);
    expect(s.tarotRedrawn('me', '2026-12-08')).toBe(true);
    expect(s.redrawTarot('me', '2026-12-08')).toBe(false);
    expect(s.tarotPicks('me', '2026-12-08')).toEqual([5, 6, 7]);
    expect(s.tarotRedrawn('me', '2026-12-09')).toBe(false);
  });
});
