# pickbox

**선물, 여럿이 안 겹치게.** 명절·생신·어버이날에 형제자매가 각자 선물을 사면 홍삼 세트가 세 개씩 겹치곤 합니다. pickbox에서는 함께 준비하는 사람들이 받는 분에게 맞는 **단서**("저녁이면 종아리를 두드리신다")를 각자 고릅니다. 서로 무엇을 골랐는지 보이지 않고, 모두 고르면 **겹치지 않게 한 사람에 하나씩** 나눠 줍니다. 단서 64개(부모님 24, 친구·부부·동료 24, 아이 16)는 각각 GenRank가 AI 여섯 곳(ChatGPT, Claude, Gemini, 구글 AI 개요, 네이버 AI 브리핑, 네이버 AI탭)에 물은 질문 하나와 연결됩니다. 맡은 사람은 AI 여러 곳이 함께 답한 제품을 봅니다.

- 사이트: https://ai-hapui-l3sk.vercel.app/
- 1분 만에 보기: [예시 결과](https://ai-hapui-l3sk.vercel.app/example) · [우리 식구는 얼마나 겹칠까](https://ai-hapui-l3sk.vercel.app/overlap) · [혼자 고르기](https://ai-hapui-l3sk.vercel.app/solo)
- 데이터 출처: [GenRank.com](https://www.genrank.com/ko-kr) API. 브랜드·품목마다 GenRank.com 원래 페이지로 링크합니다.
- 2027 GenRank.com 개발 공모전 출품작.

![휴대폰 화면 네 장: 첫 화면, 우리 식구 계산, 예시 선물방 결과, 혼자 고른 결과](docs/screens/phone.png)

## 첫 화면에서 해 보기

두 사람이 조카 선물을 고르는 가상의 예입니다. 이모는 "노래만 나오면 엉덩이를 흔든다", 삼촌은 "서랍마다 다 열어 본다"를 골랐습니다. 단서가 다르니 GenRank 질문도 다른데, 두 질문의 답에 **스마트베어 튤립 사운드북**이 함께 나옵니다(24번 중 17번, 12번, 12월 6일~12월 27일 측정). "겹치지 않게 나눠 보기"를 누르면 사운드북과 코니스 에듀테이블(24번 중 15번)로 갈라집니다.

- 이런 짝은 드뭅니다. 받는 분이 같은 단서 672쌍 가운데 같은 이름이 하나라도 나온 짝은 20쌍, AI 두 곳 이상이 답한 상위 네 이름 안에서 만난 짝은 7쌍입니다. 그래서 "바꾸기"로 다른 단서를 고르면 "같은 후보가 없어요"가 나옵니다.
- 같은 것은 추천 이름입니다. 같은 판본이나 모델인지는 확인하지 않았습니다.
- 횟수는 빌드할 때 `data/`에서 읽습니다. 예시에서 고를 수 있는 단서 네 개는 어떤 짝이든 실제 나누기 함수(`pb_assign`)의 결과와 같은지 시험합니다(`src/lib/gift/duo.ts`, `tests/gift/duo.test.ts`).

## 데이터에서 찾은 것: 같은 선물을 따로 물어도 이름이 겹칩니다

GenRank.com은 같은 질문을 AI 6곳에 매주 묻습니다. 그 답으로 **세 사람이 서로 다른 AI에게 물었을 때 셋 다 같은 이름을 볼 가능성**을 선물마다 계산했습니다.

- 온수매트는 AI 6곳이 4주 동안 24번 모두 경동나비엔을 답해 100%입니다. 막걸리(복순도가)도 100%입니다(12월 6일~12월 27일 측정).
- 미니 크로스백은 0%입니다. 세 AI가 함께 답한 이름이 없습니다.
- **누가 어떤 AI를 쓰는지에 따라 달라집니다.** 셋 다 Gemini에게 물으면 부모님 선물 24가지에서 같은 추천 이름이 세 답에 모두 나올 모형 추정치가 평균 77%, ChatGPT·Gemini·네이버 AI탭으로 나뉘면 27%입니다(12월 6일~12월 27일 측정). 서로 따로 묻는다고 가정한 값이고, 실제 구매가 겹치는 비율이 아닙니다. `/overlap`에서 둘부터 다섯까지 각자 쓰는 AI를 고르면 우리 집 값이 나오고, 결과를 주소로 보낼 수 있습니다(`src/lib/gift/family.ts`).
- 물은 말은 “온수매트 좋은 브랜드 추천해 줘”처럼 선물마다 하나입니다. 그래서 "무엇을 살지"가 아니라 "같은 선물을 샀을 때 같은 제품일지"를 뜻합니다. 전체 순위는 `/overlap`에 있습니다.
- 계산: AI 6곳에서 3곳을 고르는 20가지마다 이름이 나온 비율 셋을 곱해 평균 냅니다. 식은 `src/lib/gift/overlap.ts`, 시험은 `tests/gift/overlap.test.ts`에 있습니다.

## 결과를 본 다음

결과 바로 아래에 할 일이 차례로 나옵니다(`src/scripts/room.js`의 `todoBox`).

1. **가격 견주기**: 권한 이름마다 AI 답 횟수를 적고, 예산 상한을 건 네이버 쇼핑 검색으로 잇습니다.
2. **샀어요 표시**: 함께 준비하는 사람에게 산 사람 수가 보입니다. 나중에 살 거면 2주 전(가까우면 3일 전) 알림을 달력 파일로 저장합니다.
3. **알리기**: 선물 이름 없이 진행 상황만 휴대폰 공유나 복사로 보냅니다.

혼자 고르기에서는 가격 견주기와 "이 추천 보내기"로 이어집니다.

## 다시 찾아올 이유: 선물 수첩

드린 선물을 `/book`에 적어 두면 다음에는 그 선물을 빼고 고릅니다. 선물방에서 "샀어요"를 누른 뒤나 혼자 고르기 결과에서 바로 적을 수 있습니다. 적힌 사람마다 다가오는 명절과 생일을 첫 화면에 보여 주고, 2주 전 알림을 달력 파일로 줍니다. 기록은 브라우저에만 있고 서버로 보내지 않습니다(`src/lib/gift/book.js`, 시험 `tests/gift/book.test.ts`).

## 화면 디자인

- 펠트 천 그림에서 색과 모양을 가져왔어요. 솜빛 바탕에 초록·노랑·파랑·분홍 네 색 조각을 두고, 지금 할 일 단추는 그림 속 데님 남색 하나로 써요. 큰 제목과 선물 이름은 모서리가 둥근 글꼴(나눔스퀘어라운드)로 적어요.
- 옅은 네 색은 단서 묶음을 뜻해요. 부모님 선물이라면 몸과 잠은 초록, 입맛은 모래, 집안일은 하늘, 나들이와 취향은 살구예요.
- 글꼴은 자주 쓰는 글자만 모은 165KB 파일 하나를 먼저 받습니다. 전에는 첫 화면에서 조각 16개를 받았습니다.
- 폭 390px 화면을 먼저 맞췄고, 첫 화면의 “우리 선물방 만들기”는 390×844에서 밀지 않고 보여요.

## 짧은 요약

- Astro로 만든 정적 사이트이고, 선물방만 Supabase 함수를 부릅니다.
- GenRank 답변은 `data/`에 모아 두고, 사이트를 만들 때 단서와 연결합니다.
- 선물을 나누는 일은 데이터베이스 함수 `pb_assign` 하나가 합니다.
- 화면은 자기 열쇠로 자기 것만 받아 오고, 표를 직접 읽는 길은 막혀 있습니다.
- 혼자 고르기(`/solo`)는 서버 없이 브라우저 안에서만 돕니다.
- 공방 체험과 주문제작 추천은 `src/lib/gift/made.js`에 있습니다. 단서, 날, 남은 날수로 고르고 업체 이름은 GenRank 답에서만 가져옵니다.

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

## 쓰는 GenRank.com API 경로

모두 `https://www.genrank.com/api/v2` 아래 GET 요청이고 `language=ko`를 붙입니다. 화면에서 직접 부르지 않고 `scripts/data/`가 받아 `data/`에 저장합니다.

| 경로 | 쓰는 곳 | 저장하는 곳 |
|---|---|---|
| `/runs?weeks=4` | 새 주 측정이 끝났는지 확인 (`refresh.ts`) | `data/refresh.json` |
| `/questions/results?slugs=...` | 단서·품목 질문의 AI별 답과 4주 반복 횟수(`cells_4w`). 선물 이름, "24번 중 몇 번", 나누는 점수가 여기서 나옵니다 | `data/clue_cells.json`, `data/raw/<품목>/results.json` |
| `/categories/{key}/matrix?limit=50` | 품목마다 AI별로 많이 말한 브랜드 (`/c/<품목>`) | `data/raw/<품목>/matrix.json` |
| `/categories/{key}/questions?limit=200` | 품목의 질문 목록 (`/c/<품목>/q/<질문>`) | `data/raw/<품목>/questions.json` |
| `/categories?limit=1000` | 품목 이름과 묶음 | `data/cats.json` |

**새 주 갱신**: GitHub Actions([refresh.yml](.github/workflows/refresh.yml))가 날마다 `/runs`를 보고, 새 주 측정이 끝났으면 `npm run refresh`로 저장한 답을 새것으로 바꿉니다. 무료 키는 하루에 질문 100개까지라 여러 날에 나눠 이어 받습니다. 점수를 다시 계산하고 시험을 통과한 것만 올립니다. 숫자 옆의 "○월 ○일~○월 ○일 측정"은 그 선물의 답을 실제로 잰 날입니다.

**늦거나 실패할 때**: 2.5초를 넘기면 "평소보다 오래 걸려요"가 뜨고, 시간 초과·연결 끊김·서버 오류를 나눠 알리고 다시 열기 버튼을 보여 줍니다(`src/scripts/net.js`). AI가 답하지 않은 칸은 "답변 없음", 못 잰 칸은 "측정 실패"로 적습니다(`src/components/data/QuestionTable.astro`).

**페이지마다 다른 제목, 설명, 공유 그림**: `src/layouts/Base.astro`가 `title`, `description`, `ogImage`를 받아 넣습니다. 품목(`/c/<품목>`), 브랜드(`/c/<품목>/b/<브랜드>`), 질문(`/c/<품목>/q/<질문>`) 페이지는 그 답의 내용으로 제목과 설명을 쓰고, 공유 그림도 `src/pages/og/`에서 하나씩 만듭니다.

## 바로 실행하기 (키 없이)

저장소에 수집한 데이터(`data/raw/`)가 들어 있어 API 키 없이 사이트 전체가 만들어집니다. 선물방까지 돌려 보려면 `npm run dev:rooms` 한 줄이면 됩니다. 메모리 안의 Postgres에 `supabase/setup.sql`을 그대로 깔아, 계정이나 설치 없이 방 만들기부터 나누기까지 됩니다(끄면 방은 사라집니다). `npm run dev`와 `npm run build`에서는 `.env`가 비어 있으면 방 만들기를 막습니다(시험 방이 운영 데이터베이스에 생기지 않게).

```bash
git clone https://github.com/yhjang0315-source/pickbox-gift.git
cd pickbox-gift
npm ci            # Node 22.12 이상
npm run dev:rooms # http://localhost:4321 선물방까지 되는 개발 서버
npm test          # 단위 테스트, 메모리 Postgres로 실제 나누기, 빌드 검사(약 3분). dist/ 를 다시 만듭니다
npm run build     # dist/ 에 정적 사이트(약 1,180쪽: 선물 품목 42개, 브랜드, 질문별 페이지) 생성
npm run preview   # http://localhost:4321
```

## 어떻게 동작하나

1. 홈에서 방을 만들면 Supabase에 방이 생기고, 방장 열쇠(owner token)는 만든 사람 브라우저에만 저장됩니다(방장 링크로 옮길 수 있음). 방은 초대받은 사람만 들어옵니다. 방장이 이름을 적으면 `pb_invite`가 한 사람만 쓸 수 있는 초대장을 만들고, 초대장 링크는 `/r?id=<방>#i=<초대장>`입니다(`0019_invites_secret.sql`). 초대 목록과 거두기는 `pb_invites`, `pb_uninvite`.
2. 초대받은 사람은 초대장 링크로 들어와 닉네임, 예산, 단서 5개까지를 넣습니다. 예산과 단서는 비워 둘 수 있습니다(아이 선물만 나이대를 알 수 있게 단서 하나가 필요합니다). 서버는 나누기 전까지 누가 무엇을 눌렀는지 아무에게도 돌려주지 않습니다(`pb_me`는 본인 것만, `pb_room_info`는 인원 수만). 초대장이 없거나 이미 쓴 초대장이면 `pb_join`이 거절합니다.
3. 방장이 "지금 나누기"를 누르면 `pb_assign`(지금 도는 함수의 완성본은 모두 `supabase/functions.sql`에 있음, 단서표는 `0018_more_people.sql`)이 무작위 순서 300가지로 나눠 보고 점수 합이 가장 작은 것을 고릅니다. 이어서 AI 점수만 뺀 같은 식으로 한 번 더 나눠 보고, 달라진 선물은 본인에게(`pb_me`의 `plain`), 달라진 사람 수는 방 사람에게(`pb_mates`) 보여 줍니다.
4. **맡은 선물은 본인만 봅니다.** 같은 방 사람과 방장에게는 이름과 "샀어요"만 보이고, 남의 선물을 돌려주는 서버 함수가 아예 없습니다(`0021_kin_pool.sql`의 `pb_mates`, `0026`이 셋 이하인 방의 숫자를 가림). 받을 사람이 이미 가진 선물이면 `pb_swap`이 겹치지 않는 다음 선물로 바꿉니다(셋 이하 한 번, 넷부터 두 번. 여러 번 바꿔 남의 선물을 짐작하지 못하게). 모두 확인하면 방장이 "방 파하기"로 바로 지웁니다.
5. 각자 "내 담당 열어 보기"로 맡은 단서, 이어진 질문, AI 두 곳 이상이 함께 답한 제품(GenRank 링크, 네이버 쇼핑 가격)을 봅니다.

점수표는 [docs/scores.md](docs/scores.md)에 있습니다.

명절이나 잔치에는 `gift_variants`의 다른 질문으로 바꿉니다. 받는 사람에 맞는 단서표 하나(`rooms.aud`)만 쓰고, 아이의 정확한 나이는 묻지 않습니다. 고른 나이대는 서버에 보내지 않고, 나이대가 먼 단서의 순서를 브라우저에서 뒤로 옮길 때만 씁니다.

**혼자 쓸 때(`/solo`)**: 서버 없이 화면 안에서만 돕니다. 여럿이면 사람에게 나누지만, 혼자면 내 단서끼리 겹칩니다. 정해 둔 짝(`clues.ts`의 `MIXES`)이 만나면 GenRank의 다른 질문이 열리고("차"와 "와인"이 만나면 수제 초콜릿), 가장 많이 나온 답 옆에 AI 두 곳 이상이 꼽았지만 24번 중 8번 이하로 나온 "덜 흔한 답"을 보여 줍니다. 무난한 선물이 나을 때를 위해 "흔하지 않은 선물로 찾기"를 끌 수 있고, 끄면 가장 많이 나온 답이 앞에 옵니다. 곁들일 것, 슬쩍 물어볼 말, 카드 한마디(`src/lib/gift/touch.ts`)는 사람이 쓴 문장입니다. 남은 단서는 다가오는 날에 철이 맞게 하나씩 놓고 달력 파일로 받을 수 있습니다. 고른 내용은 주소의 `#` 뒤에만 남습니다.

단서와 질문의 연결은 `src/lib/gift/clues.ts`(부모님)와 `clues-more.ts`(친구·부부·동료, 아이), 고를 수 있는 기념일은 `clues.ts`의 `OCCASIONS`에 있고, 4주 반복 측정은 `npm run fetch:clues`로 `data/clue_cells.json`에 받습니다. 병이나 진단 같은 민감한 단서는 일부러 넣지 않았습니다. 품목 페이지(`/c`)의 브랜드는 빌드할 때 계산합니다: 한 AI가 그 품목에서 가장 자주 언급한 10개 안에 들고 2번 이상 언급하면 "꼽았다"고 봅니다(`src/lib/genrank/consensus.ts`). 가격대는 pickbox가 정한 대략값이며 GenRank 데이터가 아닙니다.

## 내 Supabase로 선물방 돌리기

1. [Supabase](https://supabase.com)에서 프로젝트를 만듭니다(서울 리전 권장).
2. SQL Editor에 `supabase/setup.sql` 하나를 붙여 넣고 실행합니다(`supabase/migrations/`의 0001 → 0040과 데이터로 계산한 점수 `supabase/scores.sql`을 차례로 이어 붙인 파일. 다시 만들기는 `npm run sql`). Supabase CLI가 있으면 `supabase link` 뒤 `supabase db push`.
3. (필수) 만료된 방과 접속 기록 지우기: 개인정보처리방침에서 약속한 일이라 꼭 켭니다. SQL Editor에서 `create extension if not exists pg_cron; select cron.schedule('pickbox-cleanup', '17 3 * * *', 'select public.pb_cleanup()');`
4. 꼭 바꿔 주세요. `.env`를 비워 두면 `npm run dev`든 `npm run build`든 방 만들기가 막힙니다(시험 방이 운영 데이터베이스에 생기지 않게. 운영 배포만 `vercel.json`의 `PUBLIC_PICKBOX_LIVE=1`로 엽니다). 예시 방과 혼자 고르기는 그대로 됩니다. Project Settings → API에서 URL과 **publishable** 키를 복사해 `.env`(`.env.example` 참고)의 `PUBLIC_SUPABASE_URL`, `PUBLIC_SUPABASE_KEY`에 넣습니다. service_role 키는 절대 넣지 마세요. 테이블은 RLS로 막혀 있고 익명 사용자는 `pb_` 함수만 실행할 수 있습니다.

## 데이터 다시 받기

1. https://www.genrank.com/api-key 에서 키를 발급받아 `.env`의 `GENRANK_API_KEY`에 넣습니다(또는 `export GENRANK_API_KEY=grk_...`).
2. 새 주만 받을 때는 `npm run refresh`(하루 한도만큼 받고 멈추며, 다음에 이어 받음). 처음부터 다 받을 때는 `npm run fetch` — 품목 87개를 받습니다. 분당 요청 제한을 지키며, 이미 받은 파일은 건너뛰므로 중단되면 다시 실행해 이어 받습니다. 저장소에 든 데이터를 새로 받으려면 `npm run fetch -- --force`를 씁니다. 단서와 겹치기 질문의 4주 기록은 `npm run fetch:clues`로 받습니다.
3. 회사 프록시 뒤라면 `NODE_EXTRA_CA_CERTS=<CA 파일>`을 함께 지정하세요.

## 배포

Vercel에 저장소를 연결하면 됩니다(Framework: Astro, Build: `npm run build`, Output: `dist`). 내 Supabase를 쓰면 Vercel 환경변수에 `PUBLIC_SUPABASE_URL`, `PUBLIC_SUPABASE_KEY`를 넣습니다. `src/site.config.ts`의 `SITE_URL`을 내 주소로 바꿔야 canonical, sitemap, OG 주소가 맞습니다.

## 파일 찾기

| 찾는 것 | 있는 곳 |
|---|---|
| **화면** | `src/pages/` |
| 홈(겹치는 답 보기, 방 만들기) | `src/pages/index.astro` |
| 선물 수첩 | `src/pages/book.astro`, `src/lib/gift/book.js` |
| 우리 식구 계산, 겹치기 쉬운 선물 순위 | `src/pages/overlap.astro`, `src/lib/gift/family.ts`, `src/lib/gift/overlap.ts` |
| 예시 결과(미리 만든 쪽) | `src/pages/example/[...aud].astro` |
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
| 마이그레이션 묶음 | 0001~0017 방과 나누기, 0018 친구·아이 단서, 0019~0026 초대장과 비밀, 0027~0035 철과 예산, 갈린 답 계산 손질, 0036 열쇠 없이는 방 정보 안 주기, 0037 내 단서 먼저와 "이미 있대요, 바꾸기", 0038 이름 없는 요약, 0039 예산과 단서 없이도 저장, 0040 예산 짐작 막기와 나이에 맞게 바꾸기. 지금 함수는 `supabase/functions.sql`만 보면 됨 |
| **스크립트** | `scripts/data/`(수집), `scripts/dev/`(메모리 Postgres로 선물방 돌리기), `scripts/db/`(SQL 합치기), `scripts/images/`(그림 자르기), `scripts/check/`(출시 점검) |
| **테스트** | `tests/gift/`(실제로 나눠 보기, 단서), `tests/genrank/`(데이터), `tests/site/`(완성된 사이트, 링크) |
| **그림, 글꼴** | `public/gifts/`, `public/fonts/`, `assets/fonts/` |
| **문서** | `docs/genrank-api.md`(API 설명), `docs/history/`(첫 설계 기록, 지금과 다름) |

## 만든 방법과 쓴 도구

- 기획·코드·문구: 사람이 방향(선물 나누기, 보자기 디자인, 부모님 세대 화면)을 정하고 Claude Code(Anthropic)와 함께 작성했습니다. 아이디어는 여러 AI 에이전트가 근거를 들어 토론한 뒤 사람이 골랐고, 화면은 만드는 세션과 검토하는 세션을 나눠 여러 번 고쳤습니다.
- 데이터: GenRank.com API(빌드할 때 한 번 받아 저장).
- 선물방 서버: Supabase(Postgres 함수, RLS). 호스팅: Vercel.
- 공유 그림: satori, resvg. 글꼴: Pretendard. 보자기 화면은 라이브러리 없이 WebGL로 직접 그립니다(`src/scripts/bojagi.ts`).

## 라이선스와 글꼴

- 선물 그림(`public/gifts`): 참가자가 ChatGPT 이미지 생성으로 만든 원본을 `scripts/images/cut-icons.py`로 한 개씩 잘랐습니다. 원본은 `gift-art`, `gift-art-2`(부모님), `gift-art-3`(친구·아이), `gift-art-4`(만들기·주문제작, `made-`로 시작) 브랜치에 있습니다. 11번 원본은 둘째 줄이 가운데로 몰려 독서대만 여섯째 칸에서 잘랐습니다.

- 코드: MIT (`LICENSE`).
- 데이터: GenRank.com 이용약관(Data license)에 따라 출처를 표기해 사용합니다.
- 글꼴: [Pretendard](https://github.com/orioncactus/pretendard), SIL Open Font License 1.1 (`public/fonts/LICENSE.txt`). 자주 쓰는 글자만 모은 파일은 이름을 `pickbox Sans`로 바꿔 함께 둡니다(`scripts/gen/font.py`).
- 큰 제목 글꼴: [나눔스퀘어라운드](https://hangeul.naver.com/font) ExtraBold(네이버), SIL Open Font License 1.1 (`public/fonts/LICENSE-NanumSquareRound.txt`). 라이선스가 고친 글꼴에 원래 이름을 못 쓰게 해서, 화면에 나오는 글자만 모은 파일과 전체 파일 모두 이름을 `pickbox Round`로 바꿔 둡니다(`scripts/gen/round.py`).
