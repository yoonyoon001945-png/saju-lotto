import { computeSaju, type BirthInput } from './saju';

export interface YMD { year: number; month: number; day: number }
export interface HM { hour: number; minute: number }

/**
 * 생년월일 한 줄 읽기. 19850315, 1985.3.15, 1985-03-15, 1985년 3월 15일, 850315 등.
 * 두 자리 연도는 올해(nowYear)보다 뒤면 1900년대로 본다.
 */
export function parseDate(text: string, nowYear: number, calendar: 'solar' | 'lunar' = 'solar'): YMD | null {
  const parts = text.trim().split(/\D+/).filter(Boolean);
  let y: string, m: string, d: string;
  if (parts.length === 1 && parts[0].length === 8) [y, m, d] = [parts[0].slice(0, 4), parts[0].slice(4, 6), parts[0].slice(6)];
  else if (parts.length === 1 && parts[0].length === 6) [y, m, d] = [parts[0].slice(0, 2), parts[0].slice(2, 4), parts[0].slice(4)];
  else if (parts.length === 3 && (parts[0].length === 4 || parts[0].length === 2)) [y, m, d] = parts;
  else return null;

  let year = Number(y);
  if (y.length === 2) year = 2000 + year <= nowYear ? 2000 + year : 1900 + year;
  const month = Number(m);
  const day = Number(d);
  if (year < 1900 || year > 2100 || month < 1 || month > 12 || day < 1) return null;
  if (calendar === 'lunar') {
    if (day > 30) return null;
  } else if (new Date(Date.UTC(year, month - 1, day)).getUTCDate() !== day) return null;
  return { year, month, day };
}

/** 태어난 시간 한 줄 읽기. 0930, 9:30, 15시, 오후 3시 20분, pm 3:05 등 */
export function parseTime(text: string): HM | null {
  let s = text.trim().toLowerCase();
  const pm = /오후|pm|저녁|밤/.test(s);
  const am = /오전|am|새벽|아침/.test(s);
  s = s.replace(/오전|오후|am|pm|새벽|아침|저녁|밤/g, '').trim();
  let hour: number, minute: number;
  const digits = /^\d{1,4}$/.exec(s);
  if (digits) {
    const v = digits[0];
    if (v.length <= 2) [hour, minute] = [Number(v), 0];
    else [hour, minute] = [Number(v.slice(0, -2)), Number(v.slice(-2))];
  } else {
    const m = /^(\d{1,2})\s*(?:[:시.]\s*(?:(\d{1,2})\s*분?)?)?$/.exec(s);
    if (!m) return null;
    [hour, minute] = [Number(m[1]), m[2] ? Number(m[2]) : 0];
  }
  if (pm && hour < 12) hour += 12;
  if (am && hour === 12) hour = 0;
  if (hour > 23 || minute > 59) return null;
  return { hour, minute };
}

/** 띠 시간 12개. 시각은 실제 태양 기준 (자시 23~1시, 축시 1~3시 …) */
export const BRANCH_SLOTS = [
  ['자시', '子', '쥐'], ['축시', '丑', '소'], ['인시', '寅', '호랑이'], ['묘시', '卯', '토끼'], ['진시', '辰', '용'], ['사시', '巳', '뱀'],
  ['오시', '午', '말'], ['미시', '未', '양'], ['신시', '申', '원숭이'], ['유시', '酉', '닭'], ['술시', '戌', '개'], ['해시', '亥', '돼지'],
].map(([name, hanja, animal], i) => ({ name, hanja, animal, from: (i * 2 + 23) % 24, to: i * 2 + 1 }));

/**
 * 띠 시간(0=자시 … 11=해시)을 골랐을 때 넣을 한국 시계 시각.
 * 그 시간대 한가운데의 실제 태양 시각이 되도록 출생지·서머타임 보정을 거꾸로 적용한다.
 */
export function wallTimeForBranch(index: number, base: Omit<BirthInput, 'hour' | 'minute'>): HM {
  const center = index * 2 * 60; // 태양 시각(분)
  let wall = center;
  for (let k = 0; k < 2; k++) {
    const c = computeSaju({ ...base, hour: Math.floor(wall / 60), minute: wall % 60 }).correction!;
    wall = (((center - c.minutes) % 1440) + 1440) % 1440;
  }
  return { hour: Math.floor(wall / 60), minute: wall % 60 };
}
