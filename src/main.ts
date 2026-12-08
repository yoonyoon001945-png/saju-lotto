import { computeSaju, ELEMENTS, type BirthInput, type Element, type Saju } from './saju';
import { findPlace, placeLabel, regionOf, REGIONS, searchPlaces } from './places';
import { drawUrl, nextDrawInfo, validDraws, type Draw } from './draws';
import { checkTicket, recommend, type OddEven, type StatMode, type TicketSet } from './recommend';
import { createStore, type Profile, type Settings } from './store';
import { MAX_FIXED, toggleBoard, type Mark } from './board';
import { historyStep } from './nav';
import { addDraws, fetchNewer, isStale, shouldAutoSync, syncErrorMessage, type GetJson, type SyncError } from './sync';
import { DRAW_BASE, fetchJson } from './net';
import { Capacitor, SystemBars, SystemBarsStyle } from '@capacitor/core';
import { backtest, THEORY, type BacktestResult } from './backtest';
import { fortuneNumbers } from './fortune';
import { DEFAULT_MIX, mixFromLegacy, mixLabel, mixRows, resolveMix, type MixKey, type MixState } from './mix';
import { CARDS, cardNumbers, dailyDeck, koreaDate, SPREAD } from './tarot';
import { backArt, faceArt } from './tarotArt';
import { summarizeMine } from './myResult';
import { GUEST, NO_SAJU } from './guest';
import { analyzeSets, mixSummary, REASON_NOTE } from './reasons';
import { SUM_MODES, sumRangeOf, sumShare, type SumMode } from './sums';
import { BRANCH_SLOTS, parseDate, parseTime, wallTimeForBranch } from './birthText';

const store = createStore(localStorage, (msg) => toast(msg));
const $app = document.getElementById('app')!;

// ───────── 상태 ─────────
const S = {
  draws: [] as Draw[],
  profile: null as Profile | null,
  backupMsg: '',
  showWhy: false,
  mix: structuredClone(DEFAULT_MIX) as MixState,
  showBackup: false,
  /** 카드를 막 뒤집었을 때만 연출 */
  /** 방금 고른 카드가 몇 번째 자리인지 (뒤집기 애니메이션은 한 번만) */
  justPicked: null as number | null,
  /** 타로 탭에 막 들어와 카드를 펼치는 중 */
  tarotDeal: false,
  /** '다시 뽑기'를 한 번 눌러 확인을 기다리는 중 */
  redrawArmed: false,
  statMode: 'hot' as StatMode,
  statRange: 0, // 0 = 전체, 아니면 최근 N회
  oddEven: '3:3' as OddEven,
  sumMode: 'normal' as SumMode,
  sets: 5,
  board: {} as Record<number, Mark>,
  boardMode: 'fix' as Mark,
  results: [] as TicketSet[],
  animate: false,
  /** 결과 중 저장한 세트 번호 */
  savedIdx: [] as number[],
  error: '',
  btRange: 300,
  bt: null as BacktestResult | null,
  btError: '',
  fortuneOpen: false,
  fortuneAnim: false,
  tab: 'today' as Tab,
  myError: '',
};

type Tab = 'today' | 'tarot' | 'pick' | 'history' | 'analysis';
const TABS: [Tab, string, string][] = [
  ['today', '오늘', '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>'],
  ['tarot', '타로', '<rect x="6" y="3" width="12" height="18" rx="2"/><path d="M12 8l1.2 2.8L16 12l-2.8 1.2L12 16l-1.2-2.8L8 12l2.8-1.2z"/>'],
  ['pick', '번호 뽑기', '<circle cx="8" cy="9" r="4"/><circle cx="16" cy="9" r="4"/><circle cx="12" cy="16" r="4"/>'],
  ['history', '내 번호', '<path d="M6 3h12v18l-6-4-6 4z"/>'],
  ['analysis', '분석', '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>'],
];
const ICON = {
  moon: '<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  refresh: '<path d="M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7"/>',
  person: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
};
const icon = (d: string) => `<svg class="ic" viewBox="0 0 24 24">${d}</svg>`;
const WEEKDAY = '일월화수목금토';
/** 2026-12-05 → 12월 5일 (토) */
const fmtDay = (d: string) => { const t = new Date(d + 'T00:00:00Z'); return `${t.getUTCMonth() + 1}월 ${t.getUTCDate()}일 (${WEEKDAY[t.getUTCDay()]})`; };
/** 추첨일까지 남은 날 (한국 날짜 기준) */
const daysLeft = (d: string) => Math.round((Date.parse(d + 'T00:00:00Z') - Date.parse(new Date(Date.now() + 9 * 3600_000).toISOString().slice(0, 10) + 'T00:00:00Z')) / 86400_000);

const DEFAULTS: Settings = { mix: DEFAULT_MIX, statMode: 'hot', statRange: 0, oddEven: '3:3', sumMode: 'normal', sets: 5, fixed: [], excluded: [] };

/** 지금 화면의 조건 → 저장 형태 */
function currentSettings(): Settings {
  const pick = (m: Mark) => Object.keys(S.board).map(Number).filter((n) => S.board[n] === m).sort((a, b) => a - b);
  return { mix: S.mix, statMode: S.statMode, statRange: S.statRange, oddEven: S.oddEven, sumMode: S.sumMode, sets: S.sets, fixed: pick('fix'), excluded: pick('ex') };
}
function applySettings(v: Settings) {
  S.mix = structuredClone(v.mix ?? mixFromLegacy(v.sajuRatio ?? 60, v.statMode));
  Object.assign(S, { statMode: v.statMode === 'balanced' ? 'hot' : v.statMode, statRange: v.statRange, oddEven: v.oddEven, sumMode: v.sumMode, sets: v.sets });
  S.board = {};
  for (const n of v.fixed) S.board[n] = 'fix';
  for (const n of v.excluded) S.board[n] = 'ex';
}
/** 설정·기록·내 번호를 담는 보관함 주인: 프로필이 있으면 그 사람, 없으면 '사주 없이' */
const owner = () => S.profile ?? GUEST;
/** 사주 없이 쓰면 오행 정보가 없어 사주 영향이 모든 번호에 똑같다 */
const elementCount = () => (S.profile ? computeSaju(S.profile.birth).elementCount : NO_SAJU);

/** 프로필을 바꿀 때: 그 사람의 조건을 꺼내고 결과는 비운다 */
function setProfile(p: Profile | null) {
  S.profile = p;
  store.setCurrentProfileId(owner().id);
  applySettings(store.settings(owner().id) || DEFAULTS);
  clearResults();
}
/** 사주가 바뀌면 그 전 사주로 만든 결과는 맞지 않으니 비운다 */
function clearResults() {
  S.results = [];
  S.savedIdx = [];
  S.fortuneOpen = false;
  S.bt = null;
  S.error = '';
}

const STEM_KO: Record<string, string> = { 甲: '갑', 乙: '을', 丙: '병', 丁: '정', 戊: '무', 己: '기', 庚: '경', 辛: '신', 壬: '임', 癸: '계' };
const BRANCH_KO: Record<string, string> = { 子: '자', 丑: '축', 寅: '인', 卯: '묘', 辰: '진', 巳: '사', 午: '오', 未: '미', 申: '신', 酉: '유', 戌: '술', 亥: '해' };
const DAY_MASTER_IMAGE: Record<string, string> = {
  甲: '곧게 뻗은 큰 나무', 乙: '부드러운 풀과 꽃', 丙: '세상을 비추는 태양', 丁: '어둠을 밝히는 촛불', 戊: '든든한 큰 산',
  己: '곡식을 키우는 논밭', 庚: '단단한 바위와 쇠', 辛: '빛나는 보석', 壬: '넓은 바다와 큰 강', 癸: '생명을 적시는 비와 이슬',
};
const EL_HANJA: Record<Element, string> = { 목: '木', 화: '火', 토: '土', 금: '金', 수: '水' };
const EL_VAR: Record<Element, string> = { 목: 'var(--wood)', 화: 'var(--fire)', 토: 'var(--earth)', 금: 'var(--metal)', 수: 'var(--water)' };
const EL_DIGITS: Record<Element, string> = { 수: '1·6', 화: '2·7', 목: '3·8', 금: '4·9', 토: '5·0' };

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
const ballColor = (n: number) => (n <= 10 ? 'var(--ball1)' : n <= 20 ? 'var(--ball2)' : n <= 30 ? 'var(--ball3)' : n <= 40 ? 'var(--ball4)' : 'var(--ball5)');
const ball = (n: number, cls = '', delay?: number) =>
  `<div class="ball ${cls}" style="--bc:${ballColor(n)}${delay !== undefined ? `;animation-delay:${delay}ms` : ''}">${n}</div>`;
const latest = () => S.draws[S.draws.length - 1];

function toast(msg: string) {
  const t = document.createElement('div');
  t.className = 'toast';
  t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 2600);
}

// ───────── 사주 카드 ─────────
function sajuCard(p: Profile | null): string {
  if (!p) return `<section class="card"><h2>사주와 섞어 보세요</h2><div class="empty">지금은 사주 없이 통계만으로 번호를 뽑고 있어요.<br>생년월일을 넣으면 사주와 통계를 섞어 나만의 번호를 만들어요.<br><button class="btn2 primary" data-act="new-profile" style="margin-top:12px;flex:none;padding:10px 18px">생년월일 입력하기</button></div></section>`;
  const s = computeSaju(p.birth);
  const b = p.birth;
  const birthText = `${b.calendar === 'solar' ? '양력' : `음력${b.leapMonth ? '(윤달)' : ''}`} ${b.year}년 ${b.month}월 ${b.day}일 ${b.hour !== undefined ? `${String(b.hour).padStart(2, '0')}:${String(b.minute ?? 0).padStart(2, '0')} · ${placeLabel(findPlace(b.place))} 출생` : '· 시간 모름'}`;
  // 전통 순서: 오른쪽부터 년·월·일·시 → 화면에는 시·일·월·년
  const order = [...s.pillars].reverse();
  const cells = (s.pillars.length === 3 ? [`<div class="pillar unknown"><div class="lbl">시주</div><div class="glyph">?<span>모름</span></div><div class="glyph">?<span>모름</span></div></div>`] : []).concat(
    order.map((pl) => `
      <div class="pillar ${pl.label === '일주' ? 'me' : ''}"><div class="lbl">${pl.label}${pl.label === '일주' ? ' (나)' : ''}</div>
        <div class="glyph" style="--c:${EL_VAR[pl.stemElement]}">${pl.stem}<span>${STEM_KO[pl.stem]}${pl.stemElement}</span></div>
        <div class="glyph" style="--c:${EL_VAR[pl.branchElement]}">${pl.branch}<span>${BRANCH_KO[pl.branch]}${pl.branchElement}</span></div>
      </div>`),
  );
  const total = s.pillars.length * 2;
  const { weak, strong } = weakStrong(s);
  const dm = s.dayMaster;
  return `<section class="card">
    <h2>사주팔자</h2>
    <div class="person"><div><div class="name">${esc(p.name)}</div><div class="birth">${birthText}</div></div>
      <button class="chip" data-act="edit-profile" style="padding:6px 12px;font-size:12px">수정</button></div>
    <div class="pillars">${cells.join('')}</div>
    <div class="daymaster">일간 <b>${STEM_KO[dm.stem]}${dm.element}(${dm.stem}${EL_HANJA[dm.element]})</b> · ${DAY_MASTER_IMAGE[dm.stem]}.<br>
      사주에 <b>${weak.map((e) => `${e}(${EL_HANJA[e]})`).join('·')}</b> 기운이 부족하고 <b>${strong.map((e) => `${e}(${EL_HANJA[e]})`).join('·')}</b> 기운이 강해요. 부족한 기운의 번호에 가중치를 줘요.</div>
    <div class="ohaeng">${ELEMENTS.map((e) => `<div class="oh-row" style="--c:${EL_VAR[e]}"><span>${EL_HANJA[e]} ${e}</span><div class="oh-bar"><i style="width:${(s.elementCount[e] / total) * 100}%"></i></div><span class="n">${s.elementCount[e]}</span></div>`).join('')}</div>
    <div class="lucky">${s.correction ? `${s.correction.place} 기준 ${-s.correction.minutes}분 늦춰 계산${s.correction.dst ? ' (서머타임 포함)' : ''} · ` : '태어난 시간 모름 · '}부족한 기운의 끝자리 ${weak.map((e) => `<b style="color:${EL_VAR[e]}">${EL_DIGITS[e]}</b>(${e})`).join(', ')}</div>
  </section>`;
}

function weakStrong(s: Saju) {
  const c = s.elementCount;
  const min = Math.min(...ELEMENTS.map((e) => c[e]));
  const max = Math.max(...ELEMENTS.map((e) => c[e]));
  return { weak: ELEMENTS.filter((e) => c[e] === min), strong: ELEMENTS.filter((e) => c[e] === max) };
}

// ───────── 섞기 ─────────
const today = () => koreaDate(new Date());
/** 오늘 고른 타로 카드 3장 (다 고르기 전이면 빈 목록) */
/** 다시 뽑으면 카드 배치도 새로 섞인다 (같은 자리에 같은 카드가 있지 않게) */
const todayDeck = () => dailyDeck(owner().id, store.tarotRedrawn(owner().id, today()) ? `${today()}#2` : today());
function todayCards(): number[] {
  const picks = store.tarotPicks(owner().id, today());
  if (picks.length < SPREAD.length) return [];
  const deck = todayDeck();
  return picks.map((i) => deck[i]);
}
const mixAvailable = () => ({ saju: !!S.profile, tarot: todayCards().length > 0 });
const shares = () => resolveMix(S.mix, mixAvailable());
/** 통계 몫이 없으면 '당첨 기록 안 씀' */
const statModeOf = (stat: number): StatMode => (stat > 0 ? S.statMode : 'balanced');

const MIX_NAME: Record<MixKey, string> = { saju: '사주', tarot: '타로', stat: '통계' };
function mixField(): string {
  const sh = shares();
  const list = mixRows(S.mix, mixAvailable());
  const rows = list.map(({ key: k, checked, waiting }) => {
    const on = checked && !waiting;
    return `<div class="mix-row ${on ? '' : 'off'}">
      <label class="switch"><input type="checkbox" data-mix="${k}" ${checked ? 'checked' : ''}><i></i>${MIX_NAME[k]}</label>
      <input type="range" min="0" max="100" step="10" value="${S.mix.w[k]}" data-mixw="${k}" ${on ? '' : 'disabled'} aria-label="${MIX_NAME[k]} 비중">
      <b data-share="${k}">${Math.round(sh[k] * 100)}%</b></div>`;
  }).join('');
  const hints = [
    list.some((r) => r.waiting) ? '<button type="button" class="chip" data-tab="tarot">오늘의 카드 3장을 뽑으면 타로가 반영돼요</button>' : '',
    S.profile ? '' : '<button type="button" class="chip" data-act="new-profile">생년월일을 넣으면 사주도 섞을 수 있어요</button>',
  ].join('');
  return `<div class="field mix-field"><label>무엇을 섞을까요? (켠 것끼리 나눠요)</label>${rows}
    ${hints ? `<div class="mix-hints">${hints}</div>` : ''}
    <p class="hint-line" id="mixNow">지금: ${mixLabel(sh, S.statMode)}</p></div>`;
}

// ───────── 조건 카드 ─────────
function seg<T extends string | number>(name: string, items: [T, string][], cur: T) {
  return `<div class="seg">${items.map(([v, l]) => `<button class="${v === cur ? 'on' : ''}" data-seg="${name}" data-val="${v}">${l}</button>`).join('')}</div>`;
}

const pct0 = (x: number) => `${Math.round(x * 100)}%`;
/** 고른 합계 범위 설명: 범위와, 지금까지 당첨번호 중 그 안에 든 비율 */
function sumHint(): string {
  const range = sumRangeOf(S.sumMode);
  if (!range) return '합계를 따지지 않아요. 실제 당첨번호 합계는 평균 약 138이에요.';
  return `합계가 ${range[0]}~${range[1]}인 조합만 나와요. 지금까지 ${S.draws.length.toLocaleString()}번의 당첨번호 중 <b>${pct0(sumShare(S.draws, range))}</b>가 이 범위였어요. 좁을수록 평범한 조합만 나오고, 당첨 확률이 달라지지는 않아요.`;
}

function controlCard(): string {
  return `<section class="card">
    <h2>추천 조건</h2>
    <div class="ctrl">
      ${mixField()}
      <div class="field"><label>통계 방식</label>${seg('statMode', [['hot', '많이 나온'], ['cold', '덜 나온']], S.statMode)}</div>
      <div class="field"><label>통계 범위</label>${seg('statRange', [[0, '전체 회차'], [100, '최근 100회'], [30, '최근 30회']], S.statRange)}</div>
      <div class="field"><label>홀짝 비율 (홀:짝)</label>${seg('oddEven', [['any', '무관'], ['3:3', '3:3'], ['4:2', '4:2'], ['2:4', '2:4']], S.oddEven)}</div>
      <div class="field"><label>번호 합계 (6개를 더한 값)</label>${seg('sumMode', SUM_MODES.map((m) => [m.key, m.range ? `${m.label}<small>${pct0(sumShare(S.draws, m.range))}</small>` : m.label] as [SumMode, string]), S.sumMode)}
        <p class="hint-line">${sumHint()}</p></div>
      <div class="field"><label>몇 세트 받을까요?</label>
        <div class="stepper"><button data-act="minus">−</button><b>${S.sets}</b><button data-act="plus">+</button><span style="font-size:12px;color:var(--sub)">세트</span></div></div>
    </div>
  </section>`;
}

// ───────── 고정수·제외수 카드 ─────────
function boardCard(): string {
  const list = (m: Mark) => Object.keys(S.board).map(Number).filter((n) => S.board[n] === m).sort((a, b) => a - b);
  const fixed = list('fix'), ex = list('ex');
  const chips = (nums: number[], m: Mark) => nums.length
    ? nums.map((n) => `<button class="nchip ${m}" data-unmark="${n}" title="빼기">${n}<span>✕</span></button>`).join('')
    : '<span class="none">없음</span>';
  const board = Array.from({ length: 45 }, (_, i) => i + 1)
    .map((n) => `<button class="${S.board[n] ?? ''}" data-num="${n}">${n}</button>`).join('');
  return `<section class="card">
    <h2>고정수 · 제외수</h2>
    <div class="mode-seg">
      <button class="${S.boardMode === 'fix' ? 'on fix' : ''}" data-mode="fix"><b>꼭 넣을 번호</b><small>고정수 ${fixed.length}/${MAX_FIXED}</small></button>
      <button class="${S.boardMode === 'ex' ? 'on ex' : ''}" data-mode="ex"><b>뺄 번호</b><small>제외수 ${ex.length}개</small></button>
    </div>
    <div class="picked"><span class="lbl">고정</span>${chips(fixed, 'fix')}</div>
    <div class="picked"><span class="lbl">제외</span>${chips(ex, 'ex')}</div>
    <div class="board">${board}</div>
    <div class="board-foot"><span>${S.boardMode === 'fix' ? '누른 번호가 모든 세트에 들어가요' : '누른 번호는 추천에서 빠져요'}</span>${fixed.length + ex.length ? '<button class="link" data-act="clear-board">모두 지우기</button>' : ''}</div>
  </section>`;
}

// ───────── 결과 카드 ─────────
function resultCard(): string {
  const nx = nextInfo();
  const head = `${nx ? `<div class="eyebrow">제${nx.round}회 · ${fmtDay(nx.date)}</div>` : ''}<h2>추천 번호</h2>`;
  if (!S.results.length) return `<section class="card">${head}<div class="empty">조건을 고르고 <b>번호 뽑기</b>를 눌러 보세요.</div></section>`;
  const rows = S.results.map((s, i) => {
    const els = ELEMENTS.filter((e) => s.elements[e] > 0).sort((a, b) => s.elements[b] - s.elements[a]).slice(0, 2);
    const on = S.savedIdx.includes(i);
    return `<div class="set"><div class="no">${String.fromCharCode(65 + i)}</div>
      <div class="balls">${s.numbers.map((n, j) => ball(n, `${S.animate ? 'anim' : ''} ${S.board[n] === 'fix' ? 'fixed' : ''}`, S.animate ? i * 160 + j * 80 : undefined)).join('')}</div>
      <div class="tags">${els.map((e) => `<span class="tag">${e} 기운 ${s.elements[e]}개</span>`).join('')}<span class="tag">홀짝 ${s.odd}:${6 - s.odd}</span><span class="tag">합계 ${s.sum}</span></div>
      <button class="star ${on ? 'on' : ''}" data-star="${i}" title="${on ? '저장됨' : '이 세트 저장'}" ${on ? 'disabled' : ''}>${on ? '★' : '☆'}</button></div>`;
  });
  const allSaved = S.savedIdx.length === S.results.length;
  return `<section class="card" id="resultCard">${head}<div class="sets">${rows.join('')}</div>
    <div class="odds">이 ${S.results.length}세트 중 하나라도 <b>5등 이상</b>일 확률 약 <b>${pct(1 - (1 - THEORY.anyWin) ** S.results.length)}</b> · 1등 확률 약 <b>${fmtOdds(S.results.length / THEORY.total)}</b></div>
    <div class="actions"><button class="btn2 primary" data-act="save" ${allSaved ? 'disabled' : ''}>${allSaved ? '모두 저장됨' : '모두 저장'}</button><button class="btn2" data-act="copy">복사하기</button><button class="btn2" data-act="why">${S.showWhy ? '근거 닫기' : '근거 보기'}</button></div>
    ${S.showWhy ? whyBox() : ''}
  </section>`;
}

/** 추천 세트 전체를 요약한 분석 상자 (번호별이 아니라 전체) */
function whyBox(): string {
  const o = currentOptions();
  const lines = analyzeSets(S.results.map((r) => r.numbers), { sajuRatio: o.sajuRatio, tarotRatio: o.tarotRatio, tarotCards: o.tarotCards, statMode: o.statMode, fixed: o.fixed, draws: statDraws(), elementCount: elementCount() });
  return `<div class="why"><b>${esc(mixSummary(shares(), S.statMode))}</b><ul>${lines.map((l) => `<li>${esc(l)}</li>`).join('')}</ul><p>${esc(REASON_NOTE)}</p></div>`;
}

// ───────── 당첨번호 배너 (모든 탭 위) ─────────
function winBanner(): string {
  const l = latest();
  if (!l) return '';
  const m = summarizeMine(l, store.history(owner()), store.myNumbers(owner().id));
  const mine = !m ? '저장·등록한 번호가 없어요'
    : m.bestRank ? `내 번호 ${m.tickets}세트 중 <b>${m.wins}세트 당첨 · 최고 ${m.bestRank}등</b>`
    : `내 번호 ${m.tickets}세트 모두 낙첨 (최고 ${m.bestMatched}개 맞음)`;
  return `<section class="banner ${m?.bestRank ? 'win' : ''}">
    <div class="banner-head"><span><b>제${l.round}회</b> ${fmtDay(l.date)}</span><button class="icon-btn sm" data-act="refresh" title="새 회차 확인" aria-label="새 회차 확인">${icon(ICON.refresh)}</button></div>
    <div class="win-row">${l.numbers.map((n) => ball(n)).join('')}<span class="plus">+</span>${ball(l.bonus)}</div>
    <button class="banner-mine" data-tab="history">${mine} ›</button>
  </section>`;
}

// ───────── 이번 주 운명 번호 ─────────

/** 주간 번호는 한 주 동안 같아야 해서, 날마다 바뀌는 타로는 빼고 섞는다 */
const weekShares = () => resolveMix(S.mix, { saju: !!S.profile, tarot: false });
function fortuneOf(round: number) {
  const sh = weekShares();
  return fortuneNumbers(S.profile ? computeSaju(S.profile.birth) : null, round, { draws: statDraws(), sajuRatio: sh.saju, statMode: statModeOf(sh.stat) });
}

/** 주간 번호를 섞는 방식 한 줄 설명 */
const mixText = () => mixLabel(weekShares(), S.statMode);

function fortuneCard(): string {
  if (!latest()) return '';
  const nx = nextInfo()!;
  const f = fortuneOf(nx.round);
  const left = daysLeft(nx.date);
  const head = `<div class="eyebrow">제${nx.round}회 · ${fmtDay(nx.date)}${left > 0 ? ` · ${left}일 남음` : left === 0 ? ' · 오늘 추첨' : ''}</div><h2 class="big">${S.profile ? '이번 주 운명 번호' : '이번 주 추천 번호'}</h2>`;
  if (!S.fortuneOpen)
    return `<section class="card fortune">${head}
      <p class="desc">${S.profile ? '사주 여덟 글자와 당첨 기록 통계를 섞어 정해지는 한 세트예요' : '사주 없이 당첨 기록 통계로 정해지는 한 세트예요'} (${mixText()}). 방식은 번호 뽑기 탭에서 바꿔요.</p>
      <button class="go" data-act="fortune-open">열어 보기</button></section>`;
  const saved = store.history(owner()).some((h) => h.round === nx.round && h.sets.some((s) => s.join() === f.numbers.join()));
  const els = ELEMENTS.filter((e) => f.elements[e] > 0).sort((a, b) => f.elements[b] - f.elements[a]);
  const anim = S.fortuneAnim;
  S.fortuneAnim = false;
  return `<section class="card fortune">${head}
    <div class="fortune-balls">${f.numbers.map((n, j) => ball(n, anim ? 'anim big' : 'big', anim ? j * 140 : undefined)).join('')}</div>
    ${S.profile ? `<div class="tags fortune-tags">${els.map((e) => `<span class="tag">${e} 기운 ${f.elements[e]}개</span>`).join('')}</div>` : ''}
    <p class="desc" style="margin:14px 0 0">${S.profile ? `${esc(S.profile.name)}님의 운명 번호예요` : '사주 없이 뽑은 이번 주 번호예요'} (${mixText()}). ${S.profile ? '섞는 비율이나 통계 방식' : '통계 방식'}을 바꾸면 번호도 바뀌고, 다음 회차에도 바뀌어요.</p>
    <div class="actions"><button class="btn2 primary" data-act="fortune-save" ${saved ? 'disabled' : ''}>${saved ? '저장됨' : '저장'}</button><button class="btn2" data-act="fortune-copy">복사하기</button></div>
  </section>`;
}

// ───────── 타로 탭 ─────────
function tarotCardFace(c: number, label: string, flip: boolean): string {
  return `<figure class="tarot-slot ${flip ? 'flip' : ''}"><figcaption>${label}</figcaption>
    <div class="tarot-card" role="img" aria-label="${label} 카드: ${CARDS[c].name}">
      <div class="tarot-face" style="--hue:${CARDS[c].hue}">${faceArt(c)}</div>
      <div class="tarot-rear">${backArt()}</div>
    </div></figure>`;
}

function tarotTab(): string {
  const picks = store.tarotPicks(owner().id, today());
  const head = `<div class="eyebrow">${fmtDay(today())} · ${esc(S.profile?.name ?? '사주 없이')}</div><h2 class="big">오늘의 타로</h2>`;
  const foot = '<p class="hint-line">재미로 보는 운세예요. 당첨 확률과는 관계가 없어요.</p>';
  const just = S.justPicked;
  const deal = S.tarotDeal;
  S.justPicked = null;
  S.tarotDeal = false;
  const redrawn = store.tarotRedrawn(owner().id, today());
  if (picks.length < SPREAD.length) {
    const deck = todayDeck();
    const slots = SPREAD.map((label, i) => (i < picks.length
      ? tarotCardFace(deck[picks[i]], label, i === just)
      : `<figure class="tarot-slot blank ${i === picks.length ? 'next' : ''}"><figcaption>${label}</figcaption><div class="tarot-card"></div></figure>`)).join('');
    return `<section class="card tarot">${head}
      <p class="desc">마음을 가라앉히고 카드 ${SPREAD.length}장을 골라 주세요. <b>${SPREAD[picks.length]}</b> 카드를 고를 차례예요 (${picks.length}/${SPREAD.length}). ${redrawn ? '다시 뽑는 기회를 썼으니 이번 결과는 오늘 하루 그대로예요.' : '마음에 안 들면 오늘 한 번만 다시 뽑을 수 있어요.'}</p>
      <div class="spread">${slots}</div>
      <div class="deck ${deal ? 'deal' : ''}">${CARDS.map((_, i) => `<button class="tarot-back ${picks.includes(i) ? 'picked' : ''}" style="--i:${i}" data-pick="${i}" ${picks.includes(i) ? 'disabled' : ''} aria-label="${i + 1}번째 카드">${picks.includes(i) ? '' : backArt()}</button>`).join('')}</div>${foot}</section>`;
  }
  const cards = todayCards();
  const texts = cards.map((c, i) => {
    const card = CARDS[c];
    const text = [card.general, card.money, card.advice][i];
    return `<li style="--i:${i}"><b>${SPREAD[i]} · ${card.name}</b><p>${text}</p><small>연결 번호 ${cardNumbers(c).join(', ')}</small></li>`;
  }).join('');
  return `<section class="card tarot">${head}
    <div class="spread done">${cards.map((c, i) => tarotCardFace(c, SPREAD[i], i === just)).join('')}</div>
    <ul class="tarot-text ${just !== null ? 'reveal' : ''}">${texts}</ul>
    <button class="go" data-act="tarot-pick">이 카드를 섞어 번호 뽑기</button>
    ${redrawn ? '<p class="hint-line">오늘은 다시 뽑기를 이미 썼어요. 내일 새로 고를 수 있어요.</p>' : `<button class="btn2 tarot-redraw" data-act="tarot-redraw">${S.redrawArmed ? '한 번 더 누르면 지금 카드가 사라져요' : '다시 뽑기 (오늘 한 번)'}</button>`}${foot}</section>`;
}

// ───────── 기록 카드 ─────────
function historyCard(): string {
  const list = store.history(owner());
  const byRound = new Map(S.draws.map((d) => [d.round, d]));
  const body = list.length
    ? `<div class="hist">${list.slice(0, 20).map((h) => {
        const d = byRound.get(h.round);
        const rows = h.sets.map((nums) => {
          if (!d) return `<div class="hist-row">${nums.map((n) => ball(n, 'sm')).join('')}</div>`;
          const r = checkTicket(nums, d);
          return `<div class="hist-row">${nums.map((n) => ball(n, `sm ${d.numbers.includes(n) || (n === d.bonus && r.rank === 2) ? '' : 'miss'}`)).join('')}
            <span class="rank ${r.rank ? 'win' : 'lose'}">${r.rank ? `${r.rank}등!` : `${r.matched.length}개 맞음`}</span></div>`;
        });
        return `<div class="hist-item"><div class="hist-head"><span><b>제${h.round}회</b> · ${esc(h.profileName)}</span>
          <span class="meta">${d ? `당첨번호 ${d.numbers.join(' ')} + ${d.bonus}` : '추첨 전'} <button class="del" data-del="${h.id}">삭제</button></span></div>${rows.join('')}</div>`;
      }).join('')}</div>`
    : `<div class="empty">추천 번호를 저장하면 여기에 모이고,<br>추첨이 끝나면 자동으로 맞춰 봐요.</div>`;
  return `<section class="card"><h2>저장한 번호</h2>${body}</section>`;
}

// ───────── 내 번호 (직접 등록) ─────────
function myNumbersCard(): string {
  const list = store.myNumbers(owner().id);
  const l = latest();
  const rows = list.map((m) => {
    const r = l ? checkTicket(m.numbers, l) : null;
    const tally = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 } as Record<number, number>;
    for (const d of S.draws) { const x = checkTicket(m.numbers, d); if (x.rank) tally[x.rank]++; }
    const ever = ([1, 2, 3, 4, 5] as const).filter((k) => tally[k]).map((k) => `${k}등 ${tally[k]}번`).join(' · ') || '당첨 없음';
    return `<div class="hist-item"><div class="hist-head"><span><b>${esc(m.label || '내 번호')}</b></span><button class="del" data-mydel="${m.id}">삭제</button></div>
      <div class="hist-row">${m.numbers.map((n) => ball(n, `sm ${r && !l!.numbers.includes(n) && !(n === l!.bonus && r.rank === 2) ? 'miss' : ''}`)).join('')}
        ${r ? `<span class="rank ${r.rank ? 'win' : 'lose'}">제${l!.round}회 ${r.rank ? `${r.rank}등!` : `${r.matched.length}개`}</span>` : ''}</div>
      <div class="ever">1회부터 매주 샀다면: ${ever}</div></div>`;
  }).join('');
  return `<section class="card"><h2>내 번호</h2>
    <form class="my-form" id="myForm">
      <input type="text" name="label" maxlength="16" placeholder="이름 (예: 매주 자동)">
      <input type="text" name="nums" inputmode="numeric" placeholder="번호 6개 (예: 3 8 17 22 31 45)" required>
      <button class="btn2 primary" type="submit">등록</button>
    </form>
    ${S.myError ? `<div class="error" style="text-align:left">${esc(S.myError)}</div>` : ''}
    ${list.length ? `<div class="hist" style="margin-top:14px">${rows}</div>` : '<div class="empty">등록한 번호는 최신 회차와 자동으로 맞춰 보고,<br>1회부터 샀다면 몇 번 당첨됐을지도 알려 줘요.</div>'}
  </section>`;
}

// ───────── 백업 카드 ─────────
function backupCard(): string {
  if (!S.showBackup) return '<div class="backup-fold"><button class="link" data-act="backup-toggle">백업·옮기기 ›</button></div>';
  return `<section class="card"><div class="card-head"><h2>백업·옮기기</h2><button class="link" data-act="backup-toggle">접기</button></div>
    <p class="desc">앱을 지우거나 폰을 바꿀 때를 대비해, 프로필·저장 기록·내 번호·조건을 글 하나로 옮길 수 있어요. 백업 글을 복사해 나에게 메시지로 보내 두세요.</p>
    <div class="actions"><button class="btn2 primary" data-act="backup-copy">백업 글 복사</button><button class="btn2" data-act="backup-save">파일로 저장</button></div>
    <label class="blabel" for="backupText">가져오기: 백업 글을 붙여 넣거나 파일을 골라 주세요</label>
    <textarea id="backupText" class="backup-text" rows="3" placeholder="여기에 붙여 넣기"></textarea>
    <div class="actions"><button class="btn2 primary" data-act="backup-import">가져오기</button><label class="btn2 file-btn">파일 고르기<input type="file" id="backupFile" accept=".json,application/json,text/plain" hidden></label></div>
    ${S.backupMsg ? `<div class="${S.backupMsg.startsWith('✓') ? 'hint-line' : 'error'}" style="text-align:left">${esc(S.backupMsg)}</div>` : ''}
    <p class="hint-line">같은 백업을 여러 번 가져와도 겹치지 않고, 지금 있는 것은 그대로 두고 없는 것만 더해요.</p>
  </section>`;
}

/** 백업 글을 가져와 합치고 화면을 다시 그린다 */
function importBackup(text: string) {
  try {
    const r = store.importBackup(text);
    if (!S.profile && store.profiles().length) setProfile(store.profiles()[0]);
    S.backupMsg = `✓ 프로필 ${r.profiles}개, 저장 기록 ${r.history}개, 내 번호 ${r.myNumbers}개를 더했어요.`;
  } catch (e) {
    S.backupMsg = (e as Error).message;
  }
  render();
}

// ───────── 시뮬레이션 카드 ─────────
const pct = (x: number) => `${(x * 100).toFixed(x < 0.1 ? 2 : 1)}%`;
const fmtOdds = (p: number) => `${Math.round(1 / p).toLocaleString()}분의 1`;

function backtestCard(): string {
  const head = `<h2>지난 회차에 샀다면?</h2>
    <p class="desc">지난 몇 주 동안 <b>매주 ${S.sets}세트씩</b> 샀다면 어땠을지 봐요. 매주 그 주 추첨 전 기록만 보고 지금 조건으로 ${S.sets}세트를 뽑아, 실제 당첨번호와 맞춰요. 아무렇게나 고른 ${S.sets}세트, 계산으로 나오는 값과 나란히 비교해요.</p>
    <div class="bt-ctrl">${seg('btRange', [[100, '최근 100회'], [300, '최근 300회'], [0, `전체 ${Math.max(0, S.draws.length - 1)}회`]], S.btRange)}
      <button class="btn2 primary" data-act="backtest" style="flex:none;padding:9px 18px">맞춰 보기</button></div>
    ${shares().tarot ? '<p class="hint-line">타로는 오늘 뽑은 카드를 모든 회차에 똑같이 적용해요.</p>' : ''}
    ${S.btError ? `<div class="error">${esc(S.btError)}</div>` : ''}`;
  const r = S.bt;
  if (!r) return `<section class="card">${head}</section>`;
  const exp = (k: 1 | 2 | 3 | 4 | 5) => r.mine.tickets * THEORY.rankProb[k];
  const weekExp = r.rounds * THEORY.weekWin(r.sets);
  const fmtExp = (x: number) => (x < 0.01 ? '거의 0' : x.toFixed(x < 10 ? 1 : 0));
  const prize = { 1: '1등 (6개)', 2: '2등 (5개+보너스)', 3: '3등 (5개)', 4: '4등 (4개)', 5: '5등 (3개)' } as const;
  const rows = ([1, 2, 3, 4, 5] as const).map((k) => `<tr><td>${prize[k]}</td><td><b>${r.mine.rankCounts[k]}</b></td><td>${r.random.rankCounts[k]}</td><td>${fmtExp(exp(k))}</td></tr>`).join('');
  const b = r.mine.best;
  const verdict = Math.abs(r.mine.winRate - THEORY.anyWin) < 0.01
    ? '세 가지가 거의 같아요. 로또는 무작위라서 어떻게 골라도 길게 보면 같은 확률이 돼요.'
    : '조금 차이가 나지만 우연히 생기는 정도예요. 회차를 늘리면 계산값에 가까워져요.';
  return `<section class="card">${head}
    <div class="bt-sum">
      <div><span>시험한 기간</span><b>${r.rounds}주</b><small>제${r.fromRound}~${r.toRound}회 · 매주 ${r.sets}세트씩 (모두 ${r.mine.tickets.toLocaleString()}세트)</small></div>
      <div><span>5등 이상이 나온 주</span><b>${r.mine.winRounds}주 / ${r.rounds}주</b><small>아무 번호 ${r.random.winRounds}주 · 계산값 약 ${weekExp.toFixed(weekExp < 10 ? 1 : 0)}주 (매주 ${r.sets}세트 중 하나라도)</small></div>
      <div><span>세트 하나가 맞힌 개수 평균</span><b>${r.mine.avgMatched.toFixed(2)}개</b><small>아무 번호 ${r.random.avgMatched.toFixed(2)} · 계산값 ${THEORY.avgMatched.toFixed(2)}</small></div>
    </div>
    <p class="bt-cap">등수별로 몇 번 나왔는지 (${r.rounds}주 동안 산 ${r.mine.tickets.toLocaleString()}세트 전체)</p>
    <table class="bt-table"><thead><tr><th>등수</th><th>내 방식</th><th>아무 번호</th><th>계산값</th></tr></thead><tbody>${rows}</tbody></table>
    ${b ? `<div class="bt-best">가장 잘 맞은 기록: <b>제${b.round}회</b> ${b.numbers.map((n) => ball(n, 'sm')).join('')} → ${b.matched}개${b.rank ? ` (${b.rank}등)` : ''}</div>` : ''}
    <div class="daymaster" style="margin-top:12px">${verdict}</div>
  </section>`;
}

// ───────── 통계 카드 ─────────
function statDraws() {
  return S.statRange ? S.draws.slice(-S.statRange) : S.draws;
}

function statCard(): string {
  const ds = statDraws();
  const freq = Array(46).fill(0);
  for (const d of ds) for (const n of d.numbers) freq[n]++;
  const vals = freq.slice(1);
  const min = Math.min(...vals), max = Math.max(...vals);
  const cells = vals.map((f, i) => {
    const h = max === min ? 50 : Math.round(8 + ((f - min) / (max - min)) * 82);
    return `<div class="${h > 55 ? 'hi' : ''}" style="--h:${h}" title="${i + 1}번: ${f}회">${i + 1}</div>`;
  });
  const range = ds.length ? `${ds[0].round}~${ds[ds.length - 1].round}회` : '';
  return `<section class="card"><div class="eyebrow">${range}</div><h2>번호별 출현 횟수</h2>
    <div class="heat">${cells.join('')}</div><div class="legend"><span>적게 나옴 (${min}회)</span><span>많이 나옴 (${max}회)</span></div></section>`;
}

// ───────── 전체 그리기 ─────────
let renderedTab: Tab | null = null;
function render() {
  S.tarotDeal = S.tab === 'tarot' && renderedTab !== 'tarot';
  if (S.tab !== 'tarot') S.redrawArmed = false;
  renderedTab = S.tab;
  const profiles = store.profiles();
  $app.innerHTML = `<div class="wrap">
    <header>
      <div class="brand"><div class="seal">命</div><h1>사주 로또</h1></div>
      <div class="hdr-right">
        <span class="chip prof">${icon(ICON.person)}<select id="profileSel">${profiles.map((p) => `<option value="${p.id}" ${p.id === S.profile?.id ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}<option value="__guest" ${S.profile ? '' : 'selected'}>사주 없이</option><option value="__new">+ 새 프로필</option></select></span>
        <button class="icon-btn" data-act="theme" title="화면 밝기" aria-label="화면 밝기">${icon(document.documentElement.dataset.theme === 'dark' ? ICON.sun : ICON.moon)}</button>
      </div>
    </header>
    ${winBanner()}
    <nav class="tabs">${TABS.map(([k, label, icon]) => `<button class="${S.tab === k ? 'on' : ''}" data-tab="${k}"><svg viewBox="0 0 24 24">${icon}</svg><span>${label}</span></button>`).join('')}</nav>
    ${tabBody()}
    <p class="notice">로또는 무작위 추첨이라 어떤 번호든 1등 확률은 약 814만분의 1로 같아요. 재미로 즐겨 주세요.</p>
  </div>`;
  S.animate = false;
  store.saveSettings(owner().id, currentSettings());
}

function tabBody(): string {
  const grid = (a: string, b: string, cls = '') => `<div class="grid ${cls}"><div class="stack">${a}</div><div class="stack">${b}</div></div>`;
  switch (S.tab) {
    case 'today': return grid(fortuneCard(), sajuCard(S.profile), 'even');
    case 'tarot': return tarotTab();
    case 'pick': return `${grid(controlCard() + boardCard(), resultCard(), 'even')}
      <div class="go-bar"><button class="go" data-act="go">${S.results.length ? '다시 뽑기' : '번호 뽑기'}</button>
      ${S.error ? `<div class="error">${esc(S.error)}</div>` : ''}</div>`;
    case 'history': return `${grid(myNumbersCard(), historyCard(), 'even')}${backupCard()}`;
    case 'analysis': return grid(backtestCard(), statCard(), 'even');
  }
}

/** 탭 이동. 안드로이드 뒤로 가기가 다른 탭 → '오늘' → 종료 순서가 되도록 방문 기록을 관리한다 */
function goTab(t: Tab) {
  const step = historyStep(S.tab, t, history.state?.sub === true);
  if (step === 'none') return;
  if (step === 'back') return history.back(); // popstate 에서 화면을 바꾼다
  if (step === 'push') history.pushState({ sub: true }, '', `#${t}`);
  else history.replaceState(t === 'today' ? null : history.state, '', `#${t}`);
  showTab(t);
}
function showTab(t: Tab) {
  S.tab = t;
  render();
  window.scrollTo({ top: 0 });
}
window.addEventListener('popstate', () => {
  document.querySelector('.modal-bg')?.remove();
  const h = location.hash.slice(1) as Tab;
  showTab(TABS.some(([k]) => k === h) ? h : 'today');
});

// ───────── 동작 ─────────
function currentOptions() {
  const sh = shares();
  return {
    sajuRatio: sh.saju,
    tarotRatio: sh.tarot,
    tarotCards: sh.tarot ? todayCards() : [],
    statMode: statModeOf(sh.stat),
    fixed: Object.keys(S.board).filter((k) => S.board[+k] === 'fix').map(Number),
    excluded: Object.keys(S.board).filter((k) => S.board[+k] === 'ex').map(Number),
    oddEven: S.oddEven,
    sumRange: sumRangeOf(S.sumMode),
    sets: S.sets,
  };
}

function runBacktest() {
  try {
    S.bt = backtest({
      draws: S.draws,
      lastRounds: S.btRange || S.draws.length - 1,
      statRange: S.statRange || undefined,
      options: currentOptions(),
      elementCount: elementCount(),
    });
    S.btError = '';
  } catch (e) {
    S.btError = (e as Error).message;
  }
  render();
}

function generate() {
  try {
    S.results = recommend(currentOptions(), statDraws(), elementCount());
    S.error = '';
    S.animate = true;
    S.savedIdx = [];
  } catch (e) {
    S.error = (e as Error).message;
  }
  render();
  if (!S.error && window.innerWidth < 920) document.getElementById('resultCard')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

const fetchDraw: GetJson = (round) => fetchJson(drawUrl(DRAW_BASE, round));

/** 검사를 통과한 새 회차만 화면 기록과 저장소에 더한다. 더한 개수를 돌려준다 */
function applyDraws(added: Draw[]): number {
  const fresh = addDraws(S.draws, added);
  if (!fresh.length) return 0;
  store.saveExtraDraws([...store.extraDraws(), ...fresh]);
  S.draws = [...S.draws, ...fresh].sort((a, b) => a.round - b.round);
  return fresh.length;
}

/** 지금 한국 시각 기준으로 살 수 있는 다음 회차 */
const nextInfo = () => (latest() ? nextDrawInfo(latest(), new Date()) : null);

/** 기록이 오래됐으면(발표된 회차가 빠짐) 번호 저장을 막는다 */
function canSave(): boolean {
  const l = latest();
  if (l && isStale(l, new Date())) {
    toast('새 회차를 먼저 받아 주세요. 맨 위 당첨번호 배너의 새로고침 버튼을 눌러 주세요');
    return false;
  }
  return true;
}

let syncing = false;
/** 받는 중 상태는 어떤 경우에도 끝나면 풀린다 (통신에는 12초 제한이 있다) */
async function syncDraws(): Promise<{ count: number; error?: SyncError }> {
  syncing = true;
  try {
    const { added, error } = await fetchNewer(fetchDraw, S.draws);
    // 중간에 실패해도 받은 데까지는 저장한다
    return { count: applyDraws(added), error };
  } finally {
    syncing = false;
  }
}

/** 매주 토요일 밤 9시 당첨 발표 이후 새 회차가 빠져 있을 때(또는 가운데 구멍이 있을 때)만 동행복권에서 받아온다 */
async function autoSync() {
  if (!shouldAutoSync(S.draws, new Date(), syncing)) return;
  const { count, error } = await syncDraws();
  if (count) { toast(`새 회차를 받아왔어요 (제${latest().round}회까지)`); render(); }
  // 자동 확인은 조용히: 아직 발표 전이거나 오프라인이면 다음에 다시. 이상한 응답만 알린다
  else if (error && error.kind === 'bad-response') toast(syncErrorMessage(error.kind));
}

async function refreshDraws() {
  if (syncing) return toast('이미 새 회차를 확인하고 있어요');
  toast('새 회차를 확인하고 있어요…');
  const { count, error } = await syncDraws();
  if (count) render();
  if (error) return toast(count ? `제${latest().round}회까지 받았어요. ${syncErrorMessage(error.kind)}` : syncErrorMessage(error.kind));
  toast(count ? `제${latest().round}회까지 추가했어요` : `이미 최신이에요 (제${latest()?.round ?? 0}회)`);
}

function copyResults() {
  const nx = nextInfo();
  const text = [`사주 로또 추천 번호${nx ? ` (제${nx.round}회)` : ''}`, ...S.results.map((s, i) => `${String.fromCharCode(65 + i)}: ${s.numbers.join(' ')}`)].join('\n');
  navigator.clipboard.writeText(text).then(() => toast('복사했어요'), () => toast('복사하지 못했어요'));
}

// ───────── 프로필 창 ─────────
/** 시·도 하나의 시·군 목록 (특별·광역시는 하나뿐) */
function placeOptions(region: string, selected: string) {
  const r = REGIONS.find((x) => x.name === region) ?? REGIONS[0];
  return r.places.map((x) => `<option value="${x.id}" ${x.id === selected ? 'selected' : ''}>${x.name}</option>`).join('');
}

function openProfileModal(p?: Profile) {
  if (document.querySelector('.modal-bg')) return;
  const b: Partial<BirthInput> = p?.birth ?? { calendar: 'solar' };
  const place0 = findPlace(b.place);
  const bg = document.createElement('div');
  bg.className = 'modal-bg';
  bg.innerHTML = `<div class="modal">
    <h3>${p ? '프로필 수정' : '새 프로필'}</h3>
    <p class="desc">생년월일과 태어난 시간으로 사주팔자를 계산해요. 정보는 이 기기 안에만 저장돼요.</p>
    <form class="form">
      <div><label>이름</label><input type="text" name="name" maxlength="20" required value="${esc(p?.name ?? '')}" placeholder="예: 홍길동"></div>
      <div><label>양력 / 음력</label>${seg('cal', [['solar', '양력'], ['lunar', '음력']], b.calendar ?? 'solar')}</div>
      <label class="check" id="leapWrap" style="${b.calendar === 'lunar' ? '' : 'display:none'}"><input type="checkbox" name="leap" ${b.leapMonth ? 'checked' : ''}> 윤달</label>
      <div><label>생년월일</label>
        <input type="text" name="date" inputmode="numeric" autocomplete="off" required placeholder="예: 19850315 또는 1985.3.15" value="${b.year ? `${b.year}.${b.month}.${b.day}` : ''}">
        <div class="hint" id="dateHint"></div></div>
      <div id="timeWrap"><label>태어난 시간 (한국 시계 기준)</label>
        <input type="text" name="time" autocomplete="off" placeholder="예: 0930, 15:20, 오후 3시 20분" value="${b.hour !== undefined ? `${b.hour}:${String(b.minute ?? 0).padStart(2, '0')}` : ''}">
        <div class="hint" id="timeHint"></div>
        <label style="margin-top:10px">정확한 시간을 모르면 대략의 시간대를 눌러 주세요</label>
        <div class="slots">${BRANCH_SLOTS.map((t, i) => `<button type="button" data-slot="${i}"><b>${t.name}</b><small>${t.animal}</small><small>${String(t.from).padStart(2, '0')}:30~${String(t.to).padStart(2, '0')}:30</small></button>`).join('')}</div></div>
      <label class="check"><input type="checkbox" name="noTime" ${p && b.hour === undefined ? 'checked' : ''}> 태어난 시간을 몰라요</label>
      <div><label>태어난 곳 (지역마다 해 뜨는 시각이 달라 시간을 보정해요)</label>
        <input type="search" name="placeQuery" autocomplete="off" placeholder="찾기: 시·군 이름 (예: 울릉, 고성)">
        <div class="place-hits" id="placeHits"></div>
        <div class="place-row"><select name="region" aria-label="시·도">${REGIONS.map((r) => `<option ${r.name === regionOf(place0) ? 'selected' : ''}>${r.name}</option>`).join('')}</select>
        <select name="place" aria-label="시·군">${placeOptions(regionOf(place0), place0.id)}</select></div></div>
      <div><label>밤 11시~자정 사이에 태어났다면</label><select name="ziSect">
        <option value="next" ${b.ziSect !== 'same' ? 'selected' : ''}>다음 날로 보기 (많이 쓰는 방식)</option>
        <option value="same" ${b.ziSect === 'same' ? 'selected' : ''}>그날로 보기 (야자시)</option></select></div>
      <div class="error" id="formErr"></div>
      <div class="actions">
        ${p ? '<button type="button" class="btn2" data-m="delete" style="flex:none;color:var(--danger)">삭제</button>' : ''}
        <button type="button" class="btn2" data-m="cancel">취소</button>
        <button type="submit" class="btn2 primary">저장</button>
      </div>
    </form></div>`;
  document.body.appendChild(bg);
  const form = bg.querySelector('form')!;
  let cal: 'solar' | 'lunar' = b.calendar ?? 'solar';
  const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
  const close = () => { bg.remove(); document.removeEventListener('keydown', onKey); };
  document.addEventListener('keydown', onKey);

  const placeSel = form.elements.namedItem('place') as HTMLSelectElement;
  const regionSel = form.elements.namedItem('region') as HTMLSelectElement;
  const hits = bg.querySelector<HTMLElement>('#placeHits')!;
  (form.elements.namedItem('placeQuery') as HTMLInputElement).addEventListener('input', (e) => {
    const q = (e.target as HTMLInputElement).value;
    const found = searchPlaces(q);
    hits.innerHTML = q.trim() && !found.length ? '<span class="hint">찾는 곳이 없어요. 가장 가까운 시·군을 골라 주세요.</span>'
      : found.map((x) => `<button type="button" class="chip" data-place="${x.id}">${placeLabel(x)}</button>`).join('');
  });
  // 찾기 칸에서 Enter: 저장하지 말고 첫 번째 결과를 고른다
  (form.elements.namedItem('placeQuery') as HTMLInputElement).addEventListener('keydown', (e) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    hits.querySelector<HTMLElement>('[data-place]')?.click();
  });
  bg.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    const hit =t.closest<HTMLElement>('[data-place]');
    if (hit) {
      const pl = findPlace(hit.dataset.place);
      regionSel.value = regionOf(pl);
      placeSel.innerHTML = placeOptions(regionOf(pl), pl.id);
      hits.innerHTML = '';
      (form.elements.namedItem('placeQuery') as HTMLInputElement).value = '';
      updateHints();
      return;
    }
    if (t === bg || t.dataset.m === 'cancel') return close();
    if (t.dataset.m === 'delete' && p && confirm(`'${p.name}' 프로필을 지울까요?`)) {
      store.deleteProfile(p.id);
      setProfile(store.profiles()[0] ?? null);
      close();
      render();
    }
    if (t.dataset.seg === 'cal') {
      cal = t.dataset.val as 'solar' | 'lunar';
      bg.querySelectorAll('[data-seg=cal]').forEach((x) => x.classList.toggle('on', x === t));
      (bg.querySelector('#leapWrap') as HTMLElement).style.display = cal === 'lunar' ? '' : 'none';
      updateHints();
    }
    const slot = t.closest<HTMLElement>('[data-slot]');
    if (slot) {
      const base = baseBirth();
      if (!base) {
        hint('#dateHint', '시간대를 고르려면 생년월일을 먼저 넣어 주세요.', true);
        return (form.elements.namedItem('date') as HTMLInputElement).focus();
      }
      const hm = wallTimeForBranch(Number(slot.dataset.slot), base);
      (form.elements.namedItem('time') as HTMLInputElement).value = `${hm.hour}:${String(hm.minute).padStart(2, '0')}`;
      (form.elements.namedItem('noTime') as HTMLInputElement).checked = false;
      updateHints(`${BRANCH_SLOTS[Number(slot.dataset.slot)].name} 한가운데 시각으로 넣었어요.`);
    }
  });

  const inputOf = (n: string) => form.elements.namedItem(n) as HTMLInputElement;
  const hint = (sel: string, text: string, bad = false) => {
    const el = bg.querySelector(sel) as HTMLElement;
    el.textContent = text;
    el.classList.toggle('bad', bad);
  };
  /** 지금 입력된 날짜·지역 (시간 제외). 날짜를 못 읽으면 null */
  const baseBirth = () => {
    const d = parseDate(inputOf('date').value, new Date().getFullYear(), cal);
    if (!d) return null;
    return {
      calendar: cal, ...d,
      leapMonth: cal === 'lunar' && inputOf('leap').checked ? true : undefined,
      place: (form.elements.namedItem('place') as HTMLSelectElement).value || '서울',
      ziSect: (form.elements.namedItem('ziSect') as HTMLSelectElement).value === 'same' ? ('same' as const) : undefined,
    };
  };
  const WEEK = '일월화수목금토';
  function updateHints(extra = '') {
    const dv = inputOf('date').value.trim();
    const base = baseBirth();
    if (!dv) hint('#dateHint', '');
    else if (!base) hint('#dateHint', '없는 날짜이거나 읽지 못했어요. 19850315처럼 8자리로 넣어 보세요.', true);
    else hint('#dateHint', `${cal === 'lunar' ? '음력 ' : ''}${base.year}년 ${base.month}월 ${base.day}일${cal === 'solar' ? ` ${WEEK[new Date(Date.UTC(base.year, base.month - 1, base.day)).getUTCDay()]}요일` : ''}${base.leapMonth ? ' (윤달)' : ''}`);

    const noTime = inputOf('noTime').checked;
    (bg.querySelector('#timeWrap') as HTMLElement).classList.toggle('off', noTime);
    const tv = inputOf('time').value.trim();
    const tm = tv ? parseTime(tv) : null;
    let branch = '';
    if (base && tm) {
      try { branch = computeSaju({ ...base, ...tm }).pillars[3].branch; } catch { /* 음력 날짜 오류는 저장할 때 알려 준다 */ }
    }
    bg.querySelectorAll<HTMLElement>('[data-slot]').forEach((x) => x.classList.toggle('on', !noTime && BRANCH_SLOTS[Number(x.dataset.slot)].hanja === branch));
    if (noTime || !tv) hint('#timeHint', noTime ? '시간 없이 년·월·일주만 계산해요.' : '');
    else if (!tm) hint('#timeHint', '시간을 읽지 못했어요. 0930이나 오후 3시 20분처럼 넣어 보세요.', true);
    else {
      const slot = BRANCH_SLOTS.find((x) => x.hanja === branch);
      hint('#timeHint', `${tm.hour < 12 ? '오전' : '오후'} ${tm.hour % 12 || 12}시 ${tm.minute}분${slot ? ` → ${slot.name}(${slot.animal})` : ''}${extra ? ` · ${extra}` : ''}`);
    }
  }
  form.addEventListener('input', () => updateHints());
  form.addEventListener('change', (e) => {
    const t = e.target as HTMLSelectElement;
    if (t.name === 'region') placeSel.innerHTML = placeOptions(t.value, '');
    updateHints();
  });
  updateHints();
  setTimeout(() => inputOf(p ? 'date' : 'name').focus(), 0);

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const f = new FormData(form);
    const err = bg.querySelector('#formErr')!;
    const base = baseBirth();
    if (!base) { err.textContent = '생년월일을 읽지 못했어요. 19850315처럼 넣어 주세요.'; return; }
    const noTime = f.get('noTime') === 'on' || !String(f.get('time') ?? '').trim();
    const tm = noTime ? null : parseTime(String(f.get('time')));
    if (!noTime && !tm) { err.textContent = '태어난 시간을 읽지 못했어요. 모르면 "태어난 시간을 몰라요"를 눌러 주세요.'; return; }
    const birth: BirthInput = { ...base, hour: tm?.hour, minute: tm?.minute };
    try {
      computeSaju(birth); // 음력 날짜가 잘못되면 여기서 오류
    } catch {
      err.textContent = '날짜를 계산할 수 없어요. 음력 날짜와 윤달 여부를 확인해 주세요.';
      return;
    }
    const saved = store.saveProfile({ id: p?.id, name: String(f.get('name')).trim() || '이름 없음', birth });
    if (saved.id === S.profile?.id) { S.profile = saved; clearResults(); } else setProfile(saved);
    close();
    render();
  });
}

// ───────── 이벤트 ─────────
$app.addEventListener('click', (e) => {
  const t = (e.target as HTMLElement).closest('button') as HTMLButtonElement | null;
  if (!t) return;
  if (t.dataset.tab) return goTab(t.dataset.tab as Tab);
  if (t.dataset.pick) {
    const picks = store.tarotPicks(owner().id, today());
    if (picks.length >= SPREAD.length) return;
    store.saveTarotPicks(owner().id, today(), [...picks, Number(t.dataset.pick)]);
    S.justPicked = picks.length;
    // 카드를 다 뽑으면 타로를 섞기에 바로 켠다 (번호 뽑기 탭에서 끌 수 있다)
    if (picks.length + 1 === SPREAD.length) { S.mix.use.tarot = true; clearResults(); }
    return render();
  }
  if (t.dataset.num) {
    const r = toggleBoard(S.board, Number(t.dataset.num), S.boardMode);
    if (r.error) return toast(r.error);
    S.board = r.board;
    return render();
  }
  if (t.dataset.mode) { S.boardMode = t.dataset.mode as Mark; return render(); }
  if (t.dataset.unmark) { delete S.board[Number(t.dataset.unmark)]; return render(); }
  if (t.dataset.star) {
    const i = Number(t.dataset.star);
    if (!latest() || S.savedIdx.includes(i) || !canSave()) return;
    store.addHistory({ profileId: owner().id, profileName: owner().name, round: nextInfo()!.round, sets: [S.results[i].numbers] });
    S.savedIdx = [...S.savedIdx, i];
    toast(`${String.fromCharCode(65 + i)}세트를 저장했어요`);
    return render();
  }
  if (t.dataset.mydel) { store.deleteMyNumber(owner().id, t.dataset.mydel); return render(); }
  if (t.dataset.seg) {
    const v = t.dataset.val!;
    if (t.dataset.seg === 'statMode') S.statMode = v as StatMode;
    if (t.dataset.seg === 'statRange') S.statRange = Number(v);
    if (t.dataset.seg === 'oddEven') S.oddEven = v as OddEven;
    if (t.dataset.seg === 'sumMode') S.sumMode = v as SumMode;
    if (t.dataset.seg === 'btRange') S.btRange = Number(v);
    return render();
  }
  if (t.dataset.del) {
    store.deleteHistory(t.dataset.del);
    return render();
  }
  switch (t.dataset.act) {
    case 'tarot-redraw':
      if (!S.redrawArmed) { S.redrawArmed = true; return render(); }
      S.redrawArmed = false;
      store.redrawTarot(owner().id, today());
      clearResults();
      renderedTab = null; // 카드를 다시 펼친다
      window.scrollTo(0, 0);
      return render();
    case 'why':
      S.showWhy = !S.showWhy;
      S.animate = false;
      return render();
    case 'backup-toggle': S.showBackup = !S.showBackup; S.backupMsg = ''; return render();
    case 'tarot-pick': S.mix.use.tarot = true; clearResults(); return goTab('pick');
    case 'backup-copy': {
      void navigator.clipboard.writeText(store.exportBackup()).then(() => toast('백업 글을 복사했어요. 나에게 메시지로 보내 두세요'), () => toast('복사하지 못했어요. 파일로 저장해 보세요'));
      return;
    }
    case 'backup-save': {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([store.exportBackup()], { type: 'application/json' }));
      a.download = `사주로또-백업-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      toast('파일로 저장했어요. 폰에서는 안 될 수 있으니 백업 글 복사를 써 주세요');
      return;
    }
    case 'backup-import': return importBackup((document.getElementById('backupText') as HTMLTextAreaElement).value);
    case 'fortune-open': S.fortuneOpen = true; S.fortuneAnim = true; return render();
    case 'fortune-save':
    case 'fortune-copy': {
      if (!latest() || !canSave()) return;
      const r = nextInfo()!.round;
      const nums = fortuneOf(r).numbers;
      if (t.dataset.act === 'fortune-copy') {
        void navigator.clipboard.writeText(`제${r}회 운명 번호: ${nums.join(' ')}`).then(() => toast('복사했어요'));
        return;
      }
      store.addHistory({ profileId: owner().id, profileName: owner().name, round: r, sets: [nums] });
      toast('운명 번호를 기록에 저장했어요');
      return render();
    }
    case 'go': return generate();
    case 'backtest': return runBacktest();
    case 'plus': S.sets = Math.min(10, S.sets + 1); return render();
    case 'minus': S.sets = Math.max(1, S.sets - 1); return render();
    case 'clear-board': S.board = {}; return render();
    case 'new-profile': return openProfileModal();
    case 'edit-profile': return openProfileModal(S.profile ?? undefined);
    case 'refresh': return void refreshDraws();
    case 'copy': return copyResults();
    case 'theme': {
      const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
      applyTheme(next);
      store.setTheme(next);
      return render();
    }
    case 'save': {
      if (!latest() || !canSave()) return;
      const rest = S.results.map((_, i) => i).filter((i) => !S.savedIdx.includes(i));
      if (!rest.length) return;
      store.addHistory({ profileId: owner().id, profileName: owner().name, round: nextInfo()!.round, sets: rest.map((i) => S.results[i].numbers) });
      S.savedIdx = S.results.map((_, i) => i);
      toast(`${rest.length}세트를 저장했어요 · 내 번호 탭에서 볼 수 있어요`);
      return render();
    }
  }
});

$app.addEventListener('submit', (e) => {
  const f = e.target as HTMLFormElement;
  if (f.id !== 'myForm') return;
  e.preventDefault();
  const d = new FormData(f);
  const nums = String(d.get('nums')).split(/\D+/).filter(Boolean).map(Number);
  try {
    store.addMyNumber(owner().id, { label: String(d.get('label') ?? ''), numbers: nums });
    S.myError = '';
    toast('내 번호를 등록했어요');
  } catch (x) {
    S.myError = (x as Error).message;
  }
  render();
});

$app.addEventListener('input', (e) => {
  const t = e.target as HTMLInputElement;
  if (t.dataset.mixw) {
    S.mix.w[t.dataset.mixw as MixKey] = Number(t.value);
    // 슬라이더를 끄는 중에는 다시 그리지 않고 숫자만 바꾼다
    const sh = shares();
    for (const k of ['saju', 'tarot', 'stat'] as MixKey[]) document.querySelector(`[data-share=${k}]`)?.replaceChildren(`${Math.round(sh[k] * 100)}%`);
    document.getElementById('mixNow')!.textContent = `지금: ${mixLabel(sh, S.statMode)}`;
    store.saveSettings(owner().id, currentSettings());
  }
});

$app.addEventListener('change', (e) => {
  const t = e.target as HTMLSelectElement;
  if (t.id === 'backupFile') {
    const f = (t as unknown as HTMLInputElement).files?.[0];
    if (f) void f.text().then(importBackup);
    return;
  }
  if (t.dataset.mix) {
    S.mix.use[t.dataset.mix as MixKey] = (t as unknown as HTMLInputElement).checked;
    return render();
  }
  if (t.id !== 'profileSel') return;
  if (t.value === '__new') { t.value = S.profile?.id ?? '__guest'; return openProfileModal(); }
  if (t.value === '__guest') { setProfile(null); return render(); }
  setProfile(store.profiles().find((p) => p.id === t.value) ?? null);
  render();
});

function applyTheme(t: 'light' | 'dark') {
  document.documentElement.dataset.theme = t;
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', t === 'dark' ? '#0f1116' : '#f2f4f7');
  // 안드로이드: 상태 표시줄 글자색을 바탕에 맞춘다 (밝은 화면 → 어두운 글자)
  if (Capacitor.isNativePlatform()) SystemBars.setStyle({ style: t === 'dark' ? SystemBarsStyle.Dark : SystemBarsStyle.Light }).catch(() => {});
}

// ───────── 시작 ─────────
async function init() {
  applyTheme(store.theme());
  const base: Draw[] = validDraws(await fetch(`${import.meta.env.BASE_URL}draws.json`).then((r) => r.json()).catch(() => []));
  const have = new Set(base.map((d) => d.round));
  S.draws = [...base, ...store.extraDraws().filter((d) => !have.has(d.round))].sort((a, b) => a.round - b.round);
  const profiles = store.profiles();
  const cur = store.currentProfileId();
  setProfile(profiles.find((p) => p.id === cur) ?? (cur === GUEST.id ? null : profiles[0]) ?? null);
  const h = location.hash.slice(1) as Tab;
  if (TABS.some(([k]) => k === h)) S.tab = h;
  render();
  void autoSync();
  // 앱을 켜 둔 채 토요일 밤을 넘겼거나 발표가 늦어졌을 때: 화면으로 돌아올 때마다 다시 확인
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') void autoSync(); });
}
void init();

