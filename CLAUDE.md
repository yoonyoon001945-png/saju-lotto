# 사주 로또 번호 추천기

사용자의 사주(생년월일시)와 1회차부터 최신 회차까지의 로또 6/45 당첨번호 통계를 섞어서, 사용자가 고른 조건대로 추천 번호를 만들어 주는 웹앱.

## 전제 (중요)
- 로또는 무작위라서 사주·통계 모두 당첨 확률을 높이지 못한다. **재미와 나만의 의미를 위한 생성기**로 만들고, 화면에 이 사실을 정직하게 안내한다. "적중률 상승" 같은 과장 문구는 쓰지 않는다.

## 기술 스택 (결정됨, 다시 묻지 않음)
- 언어: **TypeScript** (Rust 아님. 화면 디자인 자유도와 휴대폰 사용을 우선)
- 형태: 웹 코드(Vite) 하나로 **PC 설치판(Tauri 2, `src-tauri/`)**과 **안드로이드 앱(Capacitor, `android/`)**을 만든다. 아이폰은 애플 개발자 계정이 없어 보류
- 테스트: Vitest (TDD로 구현)
- 사주 계산: 만세력 수준 (절기 기준 년·월주, 일주, 시주). 출생 시간 모름 선택지 제공
  - 년·월주: 절기 기준 (라이브러리 절기 시각이 UTC+8 이라 그 시계로 환산)
  - 일·시주: 출생지 경도의 실제 태양 시각 (세계시 + 경도×4분). 서머타임·1954~61년 UTC+8:30 은 Intl 의 Asia/Seoul 시간대 자료로 반영
  - 자시: 기본은 밤 11시 이후 다음 날 일주, '그날로 보기'(야자시) 선택 가능
  - 새 회차 받기: 매주 토요일 밤 9시 당첨 발표 뒤 빠진 회차가 있을 때만, 앱을 켤 때와 화면으로 돌아올 때 확인 (`src/sync.ts`)

## 데이터
- 당첨번호 출처: `https://www.dhlottery.co.kr/lt645/selectPstLt645Info.do?srchLtEpsd=<회차>` (JSON, 2026-12 확인. 회차 없이 부르면 최신 회차)
  - 필드: `ltEpsd`(회차), `tm1WnNo`~`tm6WnNo`(당첨번호), `bnsWnNo`(보너스), `ltRflYmd`(추첨일 YYYYMMDD)
  - 예전 주소 `common.do?method=getLottoNumber`는 사이트 개편으로 막힘(메인으로 302)
- **프로그램 독립성 (사용자 결정 2026-12-05)**: 설치한 앱이 동행복권에서 **직접** 받는다. GitHub는 설치 파일 배포용으로만 쓰고, 앱이 GitHub 등 다른 서버에 기대지 않는다 (`src/net.ts`)
  - 개발 중: 개발 서버 프록시 `/dh` · PC: Tauri plugin-http (허용 주소는 `src-tauri/capabilities/default.json`) · 안드로이드: CapacitorHttp (CORS 없음)
  - 특별한 요청 헤더 없이 응답함 (2026-12-05 확인)
- 앱에 1회~최신 회차를 담은 `public/draws.json` 을 넣어 두고, 새 회차는 기기 안(localStorage)에 더해 쌓는다. 새 회차가 들어오면 통계·추천·시뮬레이션·당첨 확인이 모두 새 기록으로 다시 계산된다

## 사용자 / 기능
- 나와 가족·지인 몇 명: 사람별 프로필(이름, 생년월일시, 양/음력) 저장
- 사용자가 고르는 것: 사주:통계 비중 슬라이더, 통계 방식(많이 나온=기본 / 덜 나온 / 통계 안 씀), 고정수·제외수, 홀짝·합계 조건, 세트 수(1~10), 추천 기록 저장과 추첨 후 맞춰 보기

## 디자인
- **시안 C "모던 카드"로 결정** (2026-12-04): 밝은 회색 바탕, 흰 카드, 큰 둥근 모서리, 파란 포인트(#3d5afe), Pretendard 글꼴
- 오행 색(목 초록, 화 빨강, 토 노랑, 금 회색, 수 파랑)은 사주 카드에서만 사용
- 라이트 모드 기본, 다크 전환 제공
- 로또 공 색은 실제 규칙(1~10 노랑, 11~20 파랑, 21~30 빨강, 31~40 회색, 41~45 초록)
- 시안: `prototype/design.html`
- 앱 아이콘: **B안 "命 로또 공"** (남색 바탕, 노란 로또 공 위 命). 원본 `assets/icon-only.png`, 시안 `prototype/icons.html` (`?only=B` 로 1024px 단독 표시)

## 명령어
- `npm run dev` : 개발 서버 (동행복권 프록시 `/dh` 포함, 화면의 ↻ 버튼으로 새 회차 추가 가능)
- `npm test` : 단위 테스트 (src)
- `npm run bench` : 실제 1~최신 회차로 시뮬레이션 속도·결과 측정
- `npm run update-data` : `public/draws.json` 에 새 회차 추가 (설치판 새로 낼 때 기본 데이터 갱신용)
- `npm run icons` : `assets/icon-only.png` 로 PC 아이콘 만들기 (안드로이드는 생성된 mipmap 을 `android/app/src/main/res` 에 복사)
- 설치 파일 내기: `package.json`·`src-tauri/tauri.conf.json` 버전을 올리고 `git tag vX.Y.Z` → `git push --tags`. GitHub Actions(`.github/workflows/release.yml`)가 `SajuLotto.exe`(PC: 설치 없이 바로 실행, 사용자 결정 2026-12-05), `SajuLotto-Android.apk` 를 릴리스에 올린다. 릴리스는 초안으로 만들고 **두 파일이 다 올라간 뒤에만 공개** (사용자 요구: PC·모바일 둘 다 함께)
- GitHub CLI: `C:\Program Files\GitHub CLI\gh.exe` (PATH 에 없을 수 있음). 저장소 https://github.com/yoonyoon001945-png/saju-lotto (공개)

## 구조
- `src/saju.ts` 사주 계산 · `src/draws.ts` 당첨번호 변환 · `src/recommend.ts` 추천 엔진·당첨 확인
- `src/backtest.ts` 회차별 시뮬레이션 (각 회차는 그 이전 기록만 사용) · `src/store.ts` 프로필·기록·프로필별 조건·내 번호(localStorage)
- `src/fortune.ts` 이번 주 운명 번호 (사주 8글자 + 회차 + 번호 뽑기에서 고른 사주:통계 비율·통계 방식으로 씨앗을 만든 1세트. 번호 뽑기와 같은 추천 엔진을 써서 사주와 통계가 섞임. 조건이 같으면 언제 열어도 같은 번호)
- `src/birthText.ts` 생년월일·시간 한 줄 읽기(19850315, 오후 3시 20분 등)와 띠 시간대(자시~해시) → 한국 시계 시각 역산
- `src/places.ts` 태어난 곳: 17개 시·도 → 시·군 경도 + 북한 주요 도시(평양 시계 Asia/Pyongyang), 글자 찾기, 예전 저장값(busan 등)도 읽음
- `src/board.ts` 번호판 고정수(최대 5)·제외수 규칙 · `src/net.ts` 동행복권 통신(개발/PC/안드로이드)
- `src/main.ts` 화면: 탭 4개(오늘 / 번호 뽑기 / 내 번호 / 분석). 휴대폰은 아래쪽 탭, PC는 위쪽 탭. 주소 #today 등으로 탭 기억 · `src/style.css` 디자인 C

## 배포 (2026-12-05 시작)
- 사용자 요청: 소스가 아니라 **PC용 실행 파일·모바일용 앱**을 GitHub에 올려 가족도 받게. 저장소는 공개
- 작업실 페이지 https://yoonyoon001945-png.github.io/ (저장소 `yoonyoon001945-png.github.io`)가 공개 저장소 릴리스를 자동으로 읽어 받기 버튼을 만든다. 파일이 기기별로 여러 개면 버튼도 기기별로 나온다
- 남은 일: 아이폰(개발자 계정 필요), 설치 파일 서명(지금은 윈도우 경고·안드로이드 '출처를 알 수 없는 앱' 안내가 뜸)
