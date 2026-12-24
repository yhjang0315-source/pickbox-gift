# pickbox

**선물, 여럿이 안 겹치게.** 명절·생신·어버이날에 형제자매가 각자 선물을 사면 홍삼 세트가 세 개씩 겹치곤 합니다. pickbox는 "뭘 살래?"를 묻지 않습니다. 함께 준비하는 사람들이 각자 받는 사람에게서 **눈치챈 것**("저녁이면 종아리를 두드리신다")을 몰래 누르면, 단서를 모아 **겹치지 않게 한 사람에 하나씩** 나눠 줍니다. 단서 64개(부모님 24, 친구·부부·동료 24, 아이 16)는 저마다 GenRank가 AI 여섯 곳(ChatGPT, Claude, Gemini, 구글 AI 개요, 네이버 AI 브리핑, 네이버 AI탭)에 물은 질문 하나와 이어져 있어, 맡은 사람은 AI 여러 곳이 함께 답한 제품을 바로 봅니다.

- 사이트: https://ai-hapui-l3sk.vercel.app/
- 데이터 출처: [GenRank.com](https://www.genrank.com/ko-kr) API. 브랜드·품목마다 GenRank.com 원래 페이지로 링크합니다.
- 2027 GenRank.com 개발 공모전 출품작.

## 다섯 줄 요약

- Astro로 만든 정적 사이트이고, 선물방만 Supabase 함수를 부릅니다.
- GenRank 답변은 `data/`에 모아 두고, 사이트를 만들 때 단서(본 모습)와 이어 줍니다.
- 선물을 나누는 일은 데이터베이스 함수 `pb_assign` 하나가 합니다.
- 화면은 자기 열쇠로 자기 것만 받아 오고, 표를 직접 읽는 길은 막혀 있습니다.
- 혼자 고르기(`/solo`)는 서버 없이 브라우저 안에서만 돕니다.

```
GenRank API ──(npm run fetch)──> data/ ──(astro build)──> 정적 페이지 1,180쪽
                                                             ├─ /c 품목, 질문, 브랜드
                                                             ├─ /solo  브라우저에서만 계산
                                                             └─ /r  선물방 ──(열쇠)──> Supabase 함수
                                                                                      초대, 고르기, 나누기, 파하기
```

| 고치고 싶은 것 | 파일 |
|---|---|
| 단서와 질문 | `src/lib/gift/clues.ts`, `clues-more.ts` |
| 선물방 화면 | `src/pages/r.astro`, `src/scripts/room.js` |
| 혼자 고르기 | `src/pages/solo.astro`, `src/scripts/solo.ts` |
| 나누는 식 | `supabase/functions.sql`(완성본), `supabase/migrations/`(바뀐 순서) |

## 바로 실행하기 (키 없이)

저장소에 수집한 데이터(`data/raw/`)가 들어 있어 API 키 없이 사이트 전체가 만들어집니다. 다만 `.env`가 비어 있으면 선물방 만들기는 막힙니다(시험 방이 운영 데이터베이스에 생기지 않게). 예시 방과 혼자 고르기는 그대로 되고, 방까지 시험하려면 아래처럼 내 Supabase를 연결합니다.

```bash
git clone https://github.com/yhjang0315-source/ai-hapui.git
cd ai-hapui
npm ci            # Node 22.12 이상
npm test          # 단위 테스트, 메모리 Postgres로 실제 나누기, 빌드 검사(약 3분). dist/ 를 다시 만듭니다
npm run build     # dist/ 에 정적 사이트(약 1,180쪽: 선물 품목 42개, 브랜드, 질문별 페이지) 생성
npm run preview   # http://localhost:4321
```

## 어떻게 동작하나

1. 홈에서 방을 만들면 Supabase에 방이 생기고, 방장 열쇠(owner token)는 만든 사람 브라우저에만 저장됩니다(방장 링크로 옮길 수 있음). 방은 초대받은 사람만 들어옵니다. 방장이 이름을 적으면 `pb_invite`가 한 사람만 쓸 수 있는 초대장을 만들고, 초대장 링크는 `/r?id=<방>#i=<초대장>`입니다(`0019_invites_secret.sql`). 초대 목록과 거두기는 `pb_invites`, `pb_uninvite`.
2. 초대받은 사람은 초대장 링크로 들어와 이름, 예산, 눈치챈 단서 3~5개를 넣습니다. 서버는 나누기 전까지 누가 무엇을 눌렀는지 아무에게도 돌려주지 않습니다(`pb_me`는 본인 것만, `pb_room_info`는 인원 수만). 초대장이 없거나 이미 쓴 초대장이면 `pb_join`이 거절합니다.
3. 방장이 "지금 나누기"를 누르면 `pb_assign`(지금 도는 함수의 완성본은 모두 `supabase/functions.sql`에 있음, 단서표는 `0018_more_people.sql`)이 무작위 순서 300가지로 나눠 보고 점수 합이 가장 작은 것을 고릅니다. 점수표는 아래에 있습니다. 이어서 AI 점수만 뺀 같은 식으로 한 번 더 나눠 보고, 달라진 선물은 본인에게(`pb_me`의 `plain`), 달라진 사람 수는 방 사람에게(`pb_mates`) 보여 줍니다.
4. **맡은 선물은 본인만 봅니다.** 같은 방 사람과 방장에게는 이름과 "샀어요"만 보이고, 남의 선물을 돌려주는 서버 함수가 아예 없습니다(`0021_kin_pool.sql`의 `pb_mates`, `0026`이 셋 이하인 방의 숫자를 가림). 모두 확인하면 방장이 "방 파하기"로 바로 지웁니다.
5. 각자 "내 담당 열어 보기"로 맡은 단서, 이어진 질문, AI 두 곳 이상이 함께 답한 제품(GenRank 링크, 네이버 쇼핑 가격)을 봅니다.

**나누기 점수표** (작을수록 먼저, 계산은 `supabase/functions.sql`의 `pb_assign`과 `pb_room_gifts`)

| 항목 | 점수 | 어디서 |
| --- | --- | --- |
| 내가 누른 단서 | 누른 순서대로 1~5 | `pb_assign` |
| 남이 누른 단서 | 7. 누른 사람 모두에게 비싼데 나는 예산에 맞는 내 단서가 없으면 2 | `pb_assign`의 `poor`, `own.fits` |
| 아무도 안 누른 단서 | 20 | `pb_assign` |
| 여럿이 눈치챈 단서 | 한 명 늘 때마다 -1 | `pb_assign`의 `vt.n` |
| AI 답이 모인 정도 | `gifts.ai` ÷ 4만큼 뺌. `ai`는 많이 나온 이름 셋의 횟수로 정하고, 1위가 24번 중 8번 미만이면 8을 깎음 | `pb_ai`, `clues.ts`의 `clueScore` |
| 예산 | 비싸면 +40, 가벼우면 +2 | `pb_assign` |
| 철과 날 | 어울리면 -0.75, 철이 지났으면 +5, 그날 선물로 생활용품에 가까우면 +3 | `pb_room_gifts`, `gift_occ` |
| 아이 묶음 | 아무도 안 누른 나이 묶음이면 +8 | `pb_room_gifts` |
| 닮은 선물 | 한 방에 둘째로 나가면 +9 | `gifts.kin` |

명절이나 잔치에는 `gift_variants`의 다른 질문으로 바꿉니다. 받는 사람에 맞는 단서표 하나(`rooms.aud`)만 쓰고, 아이의 정확한 나이는 묻지 않습니다. 고른 나이대는 서버에 보내지 않고, 나이대가 먼 단서의 순서를 브라우저에서 뒤로 옮길 때만 씁니다.

**혼자 쓸 때(`/solo`)**: 서버 없이 화면 안에서만 돕니다. 여럿이면 사람에게 나누지만, 혼자면 내 단서끼리 겹칩니다. 정해 둔 짝(`clues.ts`의 `MIXES`)이 만나면 GenRank의 다른 질문이 열리고("차"와 "와인"이 만나면 수제 초콜릿), 가장 많이 나온 답 옆에 AI 두 곳 이상이 꼽았지만 24번 중 8번 이하로 나온 "덜 흔한 답"을 보여 줍니다. 무난한 선물이 나을 때를 위해 "흔하지 않은 선물로 찾기"를 끌 수 있고, 끄면 가장 많이 나온 답이 앞에 옵니다. 곁들일 것, 슬쩍 물어볼 말, 카드 한마디(`src/lib/gift/touch.ts`)는 사람이 쓴 문장입니다. 남은 단서는 다가오는 날에 철이 맞게 하나씩 놓고 달력 파일로 받을 수 있습니다. 고른 내용은 주소의 `#` 뒤에만 남습니다.

**혼자 고르기 점수표** (작을수록 먼저, 계산은 `src/scripts/solo.ts`의 `candidates`). 나눌 사람이 없으니 겹침 점수는 없고, 고른 방식에 따라 무게가 달라집니다.

| 항목 | 흔하지 않은 선물로 찾기 켬 | 끔 |
| --- | --- | --- |
| 누른 순서 | 누른 순서대로 1~5 | 하나 뒤로 갈 때마다 +2 |
| AI 답이 모인 정도 | `ai` ÷ 8만큼 뺌. 1위가 8번 미만이면 +1.5, 6번 미만이면 +4 | 1위가 24번 중 못 나온 횟수만큼 더함. 8번, 6번 기준은 같음 |
| 두 모습을 겹친 답 | 먼저 누른 쪽보다 앞(-7) | 열지 않음 |
| 흔한 선물, 덜 흔한 답이 없는 선물 | +16, +6 | 없음 |
| 예산 | 비싸면 +40, 가벼우면 +8 | 비싸면 +40, 가벼우면 +12 |
| 그날과 특히 어울림(그날에 맞춘 질문이 따로 있으면 2 더 뺌) | -0.75 | -8.75 |
| 철이 지남, 그날 선물로 생활용품에 가까움 | +27, +12 | 같음 |
| 아이 나이대가 한 단계 어림, 한 단계 큼, 두 단계 넘게 멂 | +12, +32, +60 | 같음 |

단서와 질문의 연결은 `src/lib/gift/clues.ts`(부모님)와 `clues-more.ts`(친구·부부·동료, 아이), 고를 수 있는 기념일은 `clues.ts`의 `OCCASIONS`에 있고, 4주 반복 측정은 `npm run fetch:clues`로 `data/clue_cells.json`에 받습니다. 병이나 진단 같은 민감한 단서는 일부러 넣지 않았습니다. 품목 페이지(`/c`)의 브랜드는 빌드할 때 계산합니다: 한 AI가 그 품목에서 가장 자주 언급한 10개 안에 들고 2번 이상 언급하면 "꼽았다"고 봅니다(`src/lib/genrank/consensus.ts`). 가격대는 pickbox가 정한 대략값이며 GenRank 데이터가 아닙니다.

## 내 Supabase로 선물방 돌리기

1. [Supabase](https://supabase.com)에서 프로젝트를 만듭니다(서울 리전 권장).
2. SQL Editor에 `supabase/setup.sql` 하나를 붙여 넣고 실행합니다(`supabase/migrations/`의 0001 → 0036을 차례로 이어 붙인 파일. 다시 만들기는 `npm run sql`). Supabase CLI가 있으면 `supabase link` 뒤 `supabase db push`.
3. (필수) 만료된 방과 접속 기록 지우기: 개인정보처리방침에서 약속한 일이라 꼭 켭니다. SQL Editor에서 `create extension if not exists pg_cron; select cron.schedule('pickbox-cleanup', '17 3 * * *', 'select public.pb_cleanup()');`
4. 꼭 바꿔 주세요. `.env`를 비워 두면 `npm run dev`든 `npm run build`든 방 만들기가 막힙니다(시험 방이 운영 데이터베이스에 생기지 않게. 운영 배포만 `vercel.json`의 `PUBLIC_PICKBOX_LIVE=1`로 엽니다). 예시 방과 혼자 고르기는 그대로 됩니다. Project Settings → API에서 URL과 **publishable** 키를 복사해 `.env`(`.env.example` 참고)의 `PUBLIC_SUPABASE_URL`, `PUBLIC_SUPABASE_KEY`에 넣습니다. service_role 키는 절대 넣지 마세요. 테이블은 RLS로 막혀 있고 익명 사용자는 `pb_` 함수만 실행할 수 있습니다.

## 데이터 다시 받기

1. https://www.genrank.com/api-key 에서 키를 발급받아 `.env`의 `GENRANK_API_KEY`에 넣습니다(또는 `export GENRANK_API_KEY=grk_...`).
2. `npm run fetch` — 품목 87개를 받습니다. 분당 요청 제한을 지키며, 이미 받은 파일은 건너뛰므로 중단되면 다시 실행해 이어 받습니다. 저장소에 든 데이터를 새로 받으려면 `npm run fetch -- --force`를 씁니다. 단서와 겹치기 질문의 4주 기록은 `npm run fetch:clues`로 받습니다.
3. 회사 프록시 뒤라면 `NODE_EXTRA_CA_CERTS=<CA 파일>`을 함께 지정하세요.

## 배포

Vercel에 저장소를 연결하면 됩니다(Framework: Astro, Build: `npm run build`, Output: `dist`). 내 Supabase를 쓰면 Vercel 환경변수에 `PUBLIC_SUPABASE_URL`, `PUBLIC_SUPABASE_KEY`를 넣습니다. `src/site.config.ts`의 `SITE_URL`을 내 주소로 바꿔야 canonical, sitemap, OG 주소가 맞습니다.

## 파일 찾기

| 찾는 것 | 있는 곳 |
|---|---|
| **화면** | `src/pages/` |
| 홈(방 만들기) | `src/pages/index.astro` |
| 선물방(고르기, 나누기, 결과) | `src/pages/r.astro`(틀), `src/scripts/room.js`(움직임), `src/scripts/room-image.js`(결과 그림), `src/styles/room.css` |
| 혼자 고르기 | `src/pages/solo.astro`, `src/scripts/solo.ts` |
| 품목, 브랜드, 질문 페이지 | `src/pages/c/` |
| 판정 방법, 이용약관, 개인정보처리방침 | `src/pages/about.astro`, `terms.astro`, `privacy.astro` |
| 덤: AI 빙고 | `src/pages/bingo.astro`, `src/lib/bingo/` |
| 보자기 WebGL | `src/scripts/bojagi.ts` |
| **계산** | `src/lib/` |
| 단서와 질문의 연결, 선물 문장, 그림 | `src/lib/gift/` |
| GenRank 데이터 읽기와 집계 | `src/lib/genrank/` |
| 공유 그림(OG) | `src/lib/share/`, `src/pages/og/` |
| **화면 조각** | `src/components/data/`(표), `src/components/page/`(머리말, 꼬리말, 날짜) |
| **데이터** | `data/raw/<품목>/`(수집 원본), `data/clue_cells.json`(단서별 4주 기록), `data/sample/`(테스트용) |
| **서버** | `supabase/migrations/`(번호 순서), `supabase/setup.sql`(한 번에 설치) |
| 표 8개 | `rooms`(방), `members`(참여자, 단서와 맡은 선물), `invites`(초대장), `gifts`·`gift_variants`·`gift_occ`·`gift_low`(단서표, 그날의 질문, 날과 어울리는 것, 예산별 점수), `hits`(남용 막기). 모두 직접 읽기는 막고 `pb_` 함수로만 다룸 |
| 마이그레이션 묶음 | 0001~0017 방과 나누기, 0018 친구·아이 단서, 0019~0026 초대장과 비밀, 0027~0035 철과 예산, 갈린 답 계산 손질, 0036 열쇠 없이는 방 정보 안 주기. 지금 함수는 `supabase/functions.sql`만 보면 됨 |
| **스크립트** | `scripts/data/`(수집), `scripts/db/`(SQL 합치기), `scripts/images/`(그림 자르기), `scripts/check/`(출시 점검) |
| **테스트** | `tests/gift/`(실제로 나눠 보기, 단서), `tests/genrank/`(데이터), `tests/site/`(완성된 사이트, 링크) |
| **그림, 글꼴** | `public/gifts/`, `public/fonts/`, `assets/fonts/` |
| **문서** | `docs/genrank-api.md`(API 설명), `docs/history/`(첫 설계 기록, 지금과 다름) |

## 만든 방법과 쓴 도구

- 기획·코드·문구: 사람이 방향(선물 나누기, 보자기 디자인, 부모님 세대 화면)을 정하고 Claude Code(Anthropic)와 함께 작성했습니다. 아이디어는 여러 AI 에이전트가 근거를 들어 토론한 뒤 사람이 골랐고, 화면은 만드는 세션과 검토하는 세션을 나눠 여러 번 고쳤습니다.
- 데이터: GenRank.com API(빌드할 때 한 번 받아 저장).
- 선물방 서버: Supabase(Postgres 함수, RLS). 호스팅: Vercel.
- 공유 그림: satori, resvg. 글꼴: Pretendard, Do Hyeon. 보자기 화면은 라이브러리 없이 WebGL로 직접 그립니다(`src/scripts/bojagi.ts`).

## 라이선스와 글꼴

- 선물 그림(`public/gifts`): 참가자가 ChatGPT 이미지 생성으로 만든 원본을 `scripts/images/cut-icons.py`로 한 개씩 잘랐습니다. 원본은 `gift-art`, `gift-art-2`(부모님), `gift-art-3`(친구·아이) 브랜치에 있습니다. 11번 원본은 둘째 줄이 가운데로 몰려 독서대만 여섯째 칸에서 잘랐습니다.

- 코드: MIT (`LICENSE`).
- 데이터: GenRank.com 이용약관(Data license)에 따라 출처를 표기해 사용합니다.
- 제목 글꼴: [Do Hyeon](https://github.com/fontsource/font-files/tree/main/fonts/google/do-hyeon), SIL Open Font License 1.1 (`@fontsource/do-hyeon`).
- 글꼴: [Pretendard](https://github.com/orioncactus/pretendard), SIL Open Font License 1.1 (`public/fonts/LICENSE.txt`).
