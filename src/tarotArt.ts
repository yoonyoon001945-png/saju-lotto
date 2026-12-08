/** 타로 카드 그림: 앞면은 생성한 그림 + SVG 테두리, 뒷면은 직접 그린 SVG 장식 */
import { CARDS } from './tarot';

export function roman(n: number): string {
  if (n === 0) return '0';
  let out = '';
  for (const [v, s] of [[10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']] as [number, string][]) {
    while (n >= v) { out += s; n -= v; }
  }
  return out;
}

const around = (count: number, draw: (deg: number, i: number) => string) =>
  Array.from({ length: count }, (_, i) => draw((360 / count) * i, i)).join('');

/** 네 갈래로 반짝이는 별 */
const sparkle = (x: number, y: number, r: number) =>
  `<path class="star" d="M${x} ${y - r}Q${x} ${y} ${x + r} ${y}Q${x} ${y} ${x} ${y + r}Q${x} ${y} ${x - r} ${y}Q${x} ${y} ${x} ${y - r}Z"/>`;

/** 겹테두리와 네 귀퉁이 장식 */
const frame = () => {
  const corner = '<path d="M8 22Q8 8 22 8M8 17Q13 17 13 13Q17 13 17 8"/><circle class="fill" cx="11" cy="11" r="1.3"/>';
  return `<rect x="3" y="3" width="94" height="154" rx="7" stroke-width="1.4"/><rect x="6" y="6" width="88" height="148" rx="5" stroke-width=".5"/>
    <g stroke-width=".8">${corner}<g transform="matrix(-1 0 0 1 100 0)">${corner}</g><g transform="matrix(1 0 0 -1 0 160)">${corner}</g><g transform="matrix(-1 0 0 -1 100 160)">${corner}</g></g>`;
};

const svg = (body: string) => `<svg class="tarot-art" viewBox="0 0 100 160" aria-hidden="true">${body}</svg>`;

/** 앞면: 그림(public/tarot, scripts/tarot-images.py 로 생성) 위에 번호·이름·금장 테두리 */
export function faceArt(c: number): string {
  return svg(`<image href="tarot/${String(c).padStart(2, '0')}.webp" x="0" y="0" width="100" height="160" preserveAspectRatio="xMidYMid slice"/>
    <rect class="shade" x="31" y="6" width="38" height="13" rx="6.5"/><rect class="shade" x="9" y="134" width="82" height="19" rx="6"/>
    ${frame()}
    <text class="num" x="50" y="15.5">${roman(c)}</text>
    <text class="name" x="50" y="147">${CARDS[c].name}</text>`);
}

export function backArt(): string {
  const petals = around(12, (deg) => `<ellipse cx="50" cy="60" rx="6" ry="20" transform="rotate(${deg} 50 80)"/>`);
  const stars = [[22, 32], [78, 32], [22, 128], [78, 128], [50, 24], [50, 136]].map(([x, y]) => sparkle(x, y, 4)).join('');
  return svg(`${frame()}
    <g stroke-width=".7">${petals}</g>
    <circle cx="50" cy="80" r="40" stroke-width=".5"/><circle class="core" cx="50" cy="80" r="15" stroke-width="1.4"/>
    ${stars}<text class="seal-text" x="50" y="89">命</text>`);
}
