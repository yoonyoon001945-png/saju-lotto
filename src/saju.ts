import { Lunar, Solar } from 'lunar-javascript';

export type Element = '목' | '화' | '토' | '금' | '수';
export const ELEMENTS: Element[] = ['목', '화', '토', '금', '수'];

export interface BirthInput {
  calendar: 'solar' | 'lunar';
  /** 음력 윤달이면 true */
  leapMonth?: boolean;
  year: number;
  month: number;
  day: number;
  /** 출생 시간을 모르면 hour 를 생략 */
  hour?: number;
  minute?: number;
  /** 출생지 (PLACES 의 키). 없으면 서울 */
  place?: PlaceKey;
  /** 밤 11시~자정 출생: 'next' = 다음 날 일주(기본), 'same' = 그날 일주 */
  ziSect?: 'next' | 'same';
}

/** 출생지별 경도. 실제 태양 시각 = 세계시 + 경도 × 4분 */
export const PLACES = {
  seoul: { name: '서울', lon: 126.98 }, incheon: { name: '인천', lon: 126.7 }, suwon: { name: '수원·경기', lon: 127.03 },
  chuncheon: { name: '춘천', lon: 127.73 }, gangneung: { name: '강릉', lon: 128.9 }, daejeon: { name: '대전', lon: 127.38 },
  cheongju: { name: '청주', lon: 127.49 }, jeonju: { name: '전주', lon: 127.15 }, gwangju: { name: '광주', lon: 126.85 },
  mokpo: { name: '목포', lon: 126.39 }, daegu: { name: '대구', lon: 128.6 }, pohang: { name: '포항', lon: 129.37 },
  busan: { name: '부산', lon: 129.08 }, ulsan: { name: '울산', lon: 129.31 }, changwon: { name: '창원', lon: 128.68 },
  jeju: { name: '제주', lon: 126.53 },
} as const;
export type PlaceKey = keyof typeof PLACES;

export interface Pillar {
  label: '년주' | '월주' | '일주' | '시주';
  stem: string;
  branch: string;
  stemElement: Element;
  branchElement: Element;
}

export interface Saju {
  /** 년, 월, 일, (시) 순서. 시간을 모르면 3개 */
  pillars: Pillar[];
  dayMaster: { stem: string; element: Element };
  elementCount: Record<Element, number>;
  /** 시간 보정 내용 (시간을 모르면 없음) */
  correction?: { minutes: number; dst: boolean; place: string };
}

const STEM_ELEMENT: Record<string, Element> = {
  甲: '목', 乙: '목', 丙: '화', 丁: '화', 戊: '토', 己: '토', 庚: '금', 辛: '금', 壬: '수', 癸: '수',
};
const BRANCH_ELEMENT: Record<string, Element> = {
  子: '수', 丑: '토', 寅: '목', 卯: '목', 辰: '토', 巳: '화', 午: '화', 未: '토', 申: '금', 酉: '금', 戌: '토', 亥: '수',
};

const MIN = 60_000;

/** 그 순간 한국(Asia/Seoul)의 UTC 차이(분). 옛 서머타임과 1954~61년 표준시(UTC+8:30)까지 반영된 시간대 자료를 쓴다 */
function seoulOffsetMinutes(utcMs: number): number {
  const v = new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Seoul', timeZoneName: 'longOffset' })
    .formatToParts(new Date(utcMs))
    .find((p) => p.type === 'timeZoneName')!.value; // 예: GMT+08:30
  const m = /GMT([+-])(\d{2}):(\d{2})/.exec(v);
  return m ? (m[1] === '-' ? -1 : 1) * (Number(m[2]) * 60 + Number(m[3])) : 540;
}

/** 한국 시계로 읽은 시각 → 세계시(UTC) */
function seoulWallToUtc(y: number, mo: number, d: number, h: number, mi: number): number {
  const wall = Date.UTC(y, mo - 1, d, h, mi);
  let utc = wall - seoulOffsetMinutes(wall - 540 * MIN) * MIN;
  utc = wall - seoulOffsetMinutes(utc) * MIN;
  return utc;
}

const parts = (ms: number) => {
  const t = new Date(ms);
  return [t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate(), t.getUTCHours(), t.getUTCMinutes()] as const;
};
const eightCharAt = (ms: number) => {
  const [y, mo, d, h, mi] = parts(ms);
  return Solar.fromYmdHms(y, mo, d, h, mi, 0).getLunar().getEightChar();
};

export function computeSaju(input: BirthInput): Saju {
  const hourKnown = input.hour !== undefined;
  const solar = toSolarDate(input);
  const place = PLACES[input.place ?? 'seoul'];
  // 시간을 모르면 정오로 두고 년·월·일주만 쓴다 (정오는 날짜 경계와 가장 멀다).
  const wall = Date.UTC(solar.y, solar.m - 1, solar.d, input.hour ?? 12, input.minute ?? 0);
  const utc = seoulWallToUtc(solar.y, solar.m, solar.d, input.hour ?? 12, input.minute ?? 0);

  // 년·월주는 절기(입춘 등) 기준. 계산 라이브러리의 절기 시각이 UTC+8 기준이라 그 시계로 맞춘다.
  const ymChar = eightCharAt(utc + 8 * 60 * MIN);
  // 일·시주는 출생지의 실제 태양 시각 기준
  const solarMs = hourKnown ? utc + Math.round(place.lon * 4) * MIN : wall;
  const dtChar = eightCharAt(solarMs);
  // sect 1: 밤 11시(자시) 이후면 다음 날 일주, sect 2: 그날 일주
  dtChar.setSect(input.ziSect === 'same' ? 2 : 1);

  let correction: Saju['correction'];
  if (hourKnown) {
    const jan = seoulOffsetMinutes(Date.UTC(solar.y, 0, 1));
    correction = { minutes: Math.round((solarMs - wall) / MIN), dst: seoulOffsetMinutes(utc) > jan, place: place.name };
  }

  const ec = { getYear: () => ymChar.getYear(), getMonth: () => ymChar.getMonth(), getDay: () => dtChar.getDay(), getTime: () => dtChar.getTime() };

  const raw: [Pillar['label'], string][] = [
    ['년주', ec.getYear()],
    ['월주', ec.getMonth()],
    ['일주', ec.getDay()],
  ];
  if (hourKnown) raw.push(['시주', ec.getTime()]);

  const pillars: Pillar[] = raw.map(([label, gz]) => ({
    label,
    stem: gz[0],
    branch: gz[1],
    stemElement: STEM_ELEMENT[gz[0]],
    branchElement: BRANCH_ELEMENT[gz[1]],
  }));

  const elementCount = { 목: 0, 화: 0, 토: 0, 금: 0, 수: 0 } as Record<Element, number>;
  for (const p of pillars) {
    elementCount[p.stemElement]++;
    elementCount[p.branchElement]++;
  }

  const day = pillars[2];
  return { pillars, dayMaster: { stem: day.stem, element: day.stemElement }, elementCount, correction };
}

function toSolarDate(input: BirthInput): { y: number; m: number; d: number } {
  if (input.calendar === 'solar') return { y: input.year, m: input.month, d: input.day };
  const s = Lunar.fromYmdHms(input.year, input.leapMonth ? -input.month : input.month, input.day, 0, 0, 0).getSolar();
  return { y: s.getYear(), m: s.getMonth(), d: s.getDay() };
}
