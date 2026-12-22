# AI 합의판 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 소비재 품목(L3 60개)마다 GenRank의 AI 6개가 공통으로 꼽는 브랜드와 한 AI만 미는 브랜드를 갈라 보여 주고, 브랜드별 판정 카드를 공유할 수 있는 정적 사이트를 만든다.

**Architecture:** 1단계: 키가 있는 환경에서 Node 스크립트가 GenRank API를 받아 `data/raw/`에 JSON으로 캐시하고 저장소에 커밋한다. 2단계: 순수 함수 모듈(`src/lib/`)이 원본 데이터를 합의 데이터로 바꾼다. 3단계: Astro가 키 없이 정적 HTML과 OG 이미지를 생성한다.

**Tech Stack:** Node 22, TypeScript, Astro 5 (static output), Vitest, undici(프록시), satori + @resvg/resvg-js(OG 이미지), @astrojs/sitemap, Pretendard 폰트(SIL OFL).

**Spec:** `/home/user/genrank/docs/2026-12-21-ai-consensus-design.md`

## Global Constraints

- 모든 API 요청에 `language=ko`. Base `https://www.genrank.com/api/v2`. 키는 코드에 두지 않는다(프록시가 주입). 헤더가 필요하면 `GENRANK_API_KEY=proxy-injected`.
- Node fetch는 `undici`의 `EnvHttpProxyAgent`를 dispatcher로 쓰고, `NODE_EXTRA_CA_CERTS=/root/.ccr/ca-bundle.crt`로 실행한다.
- 한도는 30/분·1000/일. 요청 간격은 2,200ms 이상으로 하고, 429를 받으면 `X-Ratelimit-Reset`(epoch 초)까지 기다린 뒤 재시도한다.
- 대상 품목: `data/cats.json`에서 `parent_key`가 `products-electronics`, `products-food`, `products-pets`, `products-health` 중 하나인 L3(60개).
- "AI 6개" = matrix `surfaces` 중 `role === "scored"`. trials가 0인 AI는 그 품목의 분모에서 뺀다.
- 브랜드 링크는 `https://www.genrank.com/ko-kr/e/${encodeURIComponent(slug)}`, 그 밖의 GenRank 링크는 `https://www.genrank.com/ko-kr`, API 안내는 `https://www.genrank.com/data/api`.
- 모든 페이지 하단에 "출처: GenRank.com" 링크(홈), 측정 기간(`window.from_week`~`to_week`), 그리고 "판정과 비율은 GenRank.com 데이터를 이 서비스가 분석한 결과입니다"를 표기한다.
- 비율 옆에는 원본 횟수(`mentions/trials`)를 함께 보여 준다.
- 운영자 이름과 이메일은 `src/site.config.ts`의 `OPERATOR_NAME`, `OPERATOR_EMAIL` 상수로 둔다. 비어 있으면 `npm run check:release`가 실패해야 한다.
- 클라이언트 JS 없이 모든 내용이 HTML에 렌더링되어야 한다. 쿠키와 분석 스크립트는 넣지 않는다(쿠키 배너 불필요). 입력값은 URL에만 담는다.
- 접근성: 이미지에 alt, 본문 명도 대비 4.5:1 이상, 모든 인터랙션은 `<a>`/`<button>`이라 키보드로 이동 가능해야 한다.

## Review Focus

1. 한 AI의 trials가 0인 품목 → 분모가 5가 되고, 화면에 "5개 중 N개"로 표기되어야 한다. (Task 3 테스트)
2. 브랜드 slug에 한글·공백·특수문자가 있는 경우 → 링크와 파일 경로가 깨지지 않아야 한다. (Task 3 `genrankEntityUrl`, Task 6 경로 테스트)
3. 질문이 retired이거나 `status: failed/empty`인 응답 → 질문 보기에서 "응답 없음"으로 표시하고 집계에서 빼야 한다. (Task 4 테스트)
4. 수집 중 429나 네트워크 오류로 중단된 경우 → 다시 실행하면 이미 받은 파일은 건너뛰고 이어서 받아야 한다. (Task 1 테스트)
5. matrix 행이 10개 미만인 품목 → 빌드가 실패하지 않고 홈 목록에서 "데이터 부족"으로 표시되어야 한다. (Task 3 테스트)

---

## File Structure

```
/home/user/genrank/            (git 저장소 루트)
├── data/cats.json             카테고리 트리(이미 있음)
├── data/raw/<key>/matrix.json, questions.json, results.json   수집 원본(커밋함)
├── data/sample/               README 재현용 품목 2개 사본
├── scripts/fetch.ts           수집 CLI
├── src/lib/api.ts             요청·한도·재시도
├── src/lib/targets.ts         대상 품목 선택
├── src/lib/consensus.ts       합의 계산(순수 함수)
├── src/lib/questions.ts       질문 보기 계산(순수 함수)
├── src/lib/links.ts           GenRank 링크 생성
├── src/lib/load.ts            data/raw → 화면용 데이터 로드
├── src/site.config.ts         사이트 이름, URL, 운영자
├── src/layouts/Base.astro     head(메타·JSON-LD)·하단 출처
├── src/pages/index.astro, c/[key].astro, c/[key]/b/[slug].astro
├── src/pages/og/[key]/[slug].png.ts   OG 이미지
├── src/pages/about.astro, terms.astro, privacy.astro, llms.txt.ts
├── public/robots.txt, public/fonts/
└── tests/*.test.ts
```

---

### Task 1: 저장소 골격과 API 클라이언트

**Files:**
- Create: `package.json`, `tsconfig.json`, `astro.config.mjs`, `.gitignore`, `src/lib/api.ts`
- Test: `tests/api.test.ts`

**Interfaces:**
- Produces:
  - `fetchJson(path: string, params: Record<string,string|number>, opts?: {fetchImpl?: typeof fetch; sleep?: (ms:number)=>Promise<void>; now?: ()=>number}): Promise<unknown>`: `language=ko`를 붙이고, 요청 간 최소 2,200ms를 지키며, 429면 Reset까지 기다려 최대 3회 재시도한다. 그 밖의 비 2xx는 `ApiError{status, path}`를 던진다.
  - `fetchToFile(path, params, outFile, opts): Promise<'skipped'|'written'>`: outFile이 있고 비어 있지 않으면 요청 없이 `'skipped'`.

- [ ] **Step 1:** `git init`, Astro 5 + TypeScript + Vitest + undici를 설치하고 `npm test` 스크립트를 만든다. `.gitignore`에는 `node_modules`, `dist`, `.astro`.
- [ ] **Step 2: 실패하는 테스트 작성** (`fetchImpl`, `sleep`은 가짜를 주입)
  - `adds language=ko`: 호출 URL에 `language=ko`가 포함된다.
  - `retries after 429 until reset`: 첫 응답이 429이고 `X-Ratelimit-Reset`이 now+5초면, `sleep`이 5000ms 이상으로 호출되고 두 번째 응답의 JSON을 반환한다.
  - `throws ApiError on 404`.
  - `spaces requests`: 연속 2회 호출 시 두 번째 전에 `sleep(>=2200 - 경과)`.
  - `fetchToFile skips existing non-empty file`: fetchImpl이 호출되지 않는다.
- [ ] **Step 3:** `npx vitest run tests/api.test.ts` → FAIL
- [ ] **Step 4:** 구현. 기본 fetchImpl은 `undici.fetch` + `new EnvHttpProxyAgent()`.
- [ ] **Step 5:** 같은 명령 → PASS
- [ ] **Step 6:** Commit `chore: scaffold and API client`

### Task 2: 대상 품목 선택과 수집 실행

**Files:**
- Create: `src/lib/targets.ts`, `scripts/fetch.ts`
- Test: `tests/targets.test.ts`

**Interfaces:**
- Consumes: Task 1 `fetchToFile`
- Produces: `selectTargets(cats: Category[]): Category[]`: Global Constraints의 L2 4개 아래 L3를 `questions` 내림차순으로 반환. `Category`는 cats.json 원소 타입(`key,name_ko,level,parent_key,questions,brands`).
- `scripts/fetch.ts`: 품목마다 `data/raw/<key>/`에 `matrix.json`(`/categories/{key}/matrix?limit=50`), `questions.json`(`/categories/{key}/questions?limit=200`), `results.json`(`/questions/results?slugs=<status=active인 질문 slug, 50개씩 나눔>`)을 저장한다. 다 끝나면 `data/raw/_manifest.json`에 `{fetched_at, week, keys[]}`를 쓴다.

- [ ] **Step 1: 테스트** `selectTargets(data/cats.json)`의 길이가 60이고, 모든 원소의 level이 3이며, 첫 원소의 questions가 최댓값이다.
- [ ] **Step 2:** FAIL 확인 → 구현 → PASS 확인
- [ ] **Step 3: 실제 수집 실행**
  Run: `NODE_EXTRA_CA_CERTS=/root/.ccr/ca-bundle.crt npx tsx scripts/fetch.ts`
  Expected: `data/raw/`에 품목 디렉터리 60개, 각각 파일 3개. 약 460단위. 중단되면 같은 명령을 다시 실행한다.
- [ ] **Step 4:** `data/sample/`에 질문 수 상위 품목 2개를 복사한다.
- [ ] **Step 5:** Commit `feat: fetch GenRank data for 60 product categories` (data 포함)

### Task 3: 합의 계산과 링크

**Files:**
- Create: `src/lib/consensus.ts`, `src/lib/links.ts`
- Test: `tests/consensus.test.ts`, `tests/links.test.ts`

**Interfaces:**
- Produces:
  - `type Pick = { modelId: string; name: string; mentions: number; trials: number; rate: number; rankInModel: number | null; picked: boolean }`
  - `type BrandVerdict = { id; slug; name; categoryRank: number; picks: Pick[]; pickedCount: number; activeModels: number; bucket: 'all'|'most'|'few'|'none' }`
  - `type CategoryConsensus = { key; name; window: {from_week; to_week}; models: {modelId; name}[]; brands: BrandVerdict[]; agreement: number | null; insufficient: boolean }`
  - `computeConsensus(matrix: MatrixResponse, opts?: {topK?: number; minMentions?: number}): CategoryConsensus`
  - `genrankEntityUrl(slug: string): string`, `GENRANK_HOME`, `GENRANK_API_PAGE`
- 규칙(공개용 About 페이지에 같은 문구로 싣는다):
  - 상수 `TOP_K = 10`, `MIN_MENTIONS = 3`.
  - AI m이 브랜드 b를 "꼽았다" = m 기준 품목 내 언급 순위(mentions 내림차순, 동점은 같은 순위)가 TOP_K 이내이고 mentions ≥ MIN_MENTIONS.
  - `activeModels` = trials > 0인 scored AI 수.
  - bucket: pickedCount === activeModels → `all`, ≥ ceil(activeModels/2) → `most`, ≥ 1 → `few`, 0 → `none`.
  - `agreement` = scored AI 쌍별 rate 벡터의 스피어만 상관 평균(동순위는 평균 순위). 행이 10개 미만이면 `null`이고 `insufficient: true`.

- [ ] **Step 1: 실패하는 테스트** (작은 fixture를 테스트 파일 안에 만든다)
  - `all six pick → bucket all`
  - `one model with 0 trials → activeModels 5 and bucket computed over 5`
  - `mentions below 3 is not a pick even in top 10`
  - `ties share rank` (같은 mentions 2개가 10위와 11위에 걸치면 둘 다 rank 10)
  - `agreement is 1 for identical columns, null when rows < 10`
  - `genrankEntityUrl('울트라-마린-jeju') === 'https://www.genrank.com/ko-kr/e/%EC%9A%B8%ED%8A%B8%EB%9D%BC-%EB%A7%88%EB%A6%B0-jeju'`
- [ ] **Step 2:** FAIL → 구현 → PASS (`npx vitest run tests/consensus.test.ts tests/links.test.ts`)
- [ ] **Step 3: 실데이터 점검.** `npx tsx -e`로 60개 품목의 bucket 분포를 출력한다. `all`이 하나도 없거나 `few`가 90%를 넘는 품목이 절반 이상이면 TOP_K/MIN_MENTIONS를 조정하고, 조정한 값과 이유를 커밋 메시지에 적는다.
- [ ] **Step 4:** Commit `feat: consensus computation`

### Task 4: 질문 보기 계산

**Files:**
- Create: `src/lib/questions.ts`, `src/lib/load.ts`
- Test: `tests/questions.test.ts`

**Interfaces:**
- Consumes: Task 3 타입
- Produces:
  - `type QuestionView = { slug; text; intent; answers: { modelId; name; status: 'ok'|'empty'|'failed'; brands: {slug; name; rank}[] }[] }`
  - `buildQuestionViews(questions: CategoryQuestionsResponse, results: BulkResultsResponse): QuestionView[]`: active 질문만 대상으로, `rank.score` 내림차순 정렬. 응답의 `entities`를 rank 오름차순으로 정렬한다.
  - `loadCategory(key: string, dir = 'data/raw'): { consensus: CategoryConsensus; questions: QuestionView[] }`, `loadAll(dir?): ...[]`. `dir`이 없으면 `data/sample`로 대체한다(README 재현용).
- [ ] **Step 1: 테스트**
  - `failed/empty response shows status and no brands`
  - `retired questions excluded`
  - `loadAll falls back to data/sample when data/raw missing`
- [ ] **Step 2:** FAIL → 구현 → PASS
- [ ] **Step 3:** Commit `feat: question views and data loader`

### Task 5: 레이아웃, 홈, 품목 페이지

**Files:**
- Create: `src/site.config.ts`, `src/layouts/Base.astro`, `src/components/{Footer,BrandRow,Bucket,QuestionTable}.astro`, `src/pages/index.astro`, `src/pages/c/[key].astro`, `src/styles/global.css`, `public/fonts/Pretendard*.woff2` (+ `public/fonts/LICENSE.txt`)
- Test: `tests/build.test.ts`

**Interfaces:**
- Consumes: Task 3 `genrankEntityUrl`, Task 4 `loadAll`, `loadCategory`
- `site.config.ts`: `SITE_NAME = 'AI 합의판'`, `SITE_URL`(배포 후 확정, 기본 `https://example.invalid`), `OPERATOR_NAME = ''`, `OPERATOR_EMAIL = ''`.
- 홈: 품목 카드 목록을 agreement 오름차순(가장 엇갈리는 품목 먼저)으로, `insufficient`는 맨 뒤에 "데이터 부족"으로. 각 카드에는 합의도와 `all` 브랜드 수.
- 품목 페이지: 세 칸(`all` / `most` / `few`, few 중 pickedCount 1은 "한 AI만" 배지). BrandRow에는 AI별 rate%와 `mentions/trials`, GenRank 링크, 판정 페이지 링크. 그 아래 QuestionTable.
- Footer: Global Constraints의 출처 문구 3개, API 안내 링크, 운영자, 약관·개인정보 링크.
- [ ] **Step 1: 테스트** (`astro build` 후 `dist/` 검사)
  - `index.html contains 출처: GenRank.com link to https://www.genrank.com/ko-kr`
  - `every c/<key>/index.html exists for 60 keys` (sample 모드에선 2개)
  - `category page contains no <script> tags except JSON-LD`
  - `brand link href equals genrankEntityUrl(slug)`
- [ ] **Step 2:** FAIL → 구현 → `npm run build && npx vitest run tests/build.test.ts` PASS
- [ ] **Step 3:** Commit `feat: home and category pages`

### Task 6: 판정 페이지와 OG 이미지

**Files:**
- Create: `src/pages/c/[key]/b/[slug].astro`, `src/pages/og/[key]/[slug].png.ts`, `src/lib/og.ts`
- Test: `tests/og.test.ts`, `tests/build.test.ts`(추가)

**Interfaces:**
- Consumes: Task 3 `BrandVerdict`, Task 4 `loadAll`
- Produces: `renderVerdictPng(v: BrandVerdict, categoryName: string): Promise<Uint8Array>` (1200×630, Pretendard, "출처: GenRank.com" 포함)
- 판정 페이지 문구: `"{브랜드}: AI {activeModels}개 중 {pickedCount}개가 꼽았어요"` + AI별 O/X + 측정 기간 + "이 판정은 GenRank.com 데이터를 이 서비스가 분석한 결과이며 구매 권유가 아닙니다". 공유 버튼은 링크 복사(`<button>` + 최소 JS)와 X/카카오 공유 URL 링크.
- 판정 페이지는 bucket이 `none`이 아닌 브랜드만 생성한다. 품목 페이지 하단에 "목록에 없는 브랜드는 측정 범위 밖" 안내.
- [ ] **Step 1: 테스트**
  - `renderVerdictPng returns PNG signature and 1200x630`
  - `verdict page has og:image absolute URL and alt text`
  - `slug with spaces/hangul builds to a valid file path` (`encodeURIComponent` 기반 경로)
- [ ] **Step 2:** FAIL → 구현 → PASS. 빌드 시간을 기록한다(판정 페이지 수 × OG). 5분을 넘으면 OG를 `all`/`most` 브랜드로 제한한다.
- [ ] **Step 3:** Commit `feat: verdict pages and OG images`

### Task 7: 검색 노출, 법적 페이지, 출시 점검

**Files:**
- Create: `public/robots.txt`, `src/pages/llms.txt.ts`, `src/pages/about.astro`, `src/pages/terms.astro`, `src/pages/privacy.astro`, `scripts/check-release.ts`
- Modify: `astro.config.mjs`(sitemap), `src/layouts/Base.astro`(JSON-LD: 홈 `WebSite`, 품목 `ItemList`, 판정 `Article`; canonical; description)
- Test: `tests/build.test.ts`(추가)

- robots.txt: 전체 허용 + `Sitemap: ${SITE_URL}/sitemap-index.xml`.
- llms.txt: 사이트 설명, 판정 규칙 요약, 품목 페이지 URL 목록, 출처 표기.
- About: 판정 규칙(Task 3 문구 그대로), 데이터 출처·기간, 한계("AI 답변 측정이며 품질 평가가 아님").
- 약관/개인정보: 개인정보를 수집하지 않음, 쿠키 없음, 외부 SDK 없음(공유 링크는 사용자가 누를 때만 이동), 문의처 = 운영자 이메일, 삭제 요청 절차(수집 정보가 없음을 명시하고 문의 메일로 접수). 유료 기능과 환불은 없음을 명시한다.
- `check:release`: OPERATOR_NAME/EMAIL이 비어 있거나 SITE_URL이 example.invalid면 exit 1.
- [ ] **Step 1: 테스트**: `dist/robots.txt`, `dist/sitemap-index.xml`, `dist/llms.txt`가 있음 / 모든 HTML에 `<link rel="canonical">`와 `application/ld+json`이 있음 / 모든 `<img>`에 alt가 있음.
- [ ] **Step 2:** FAIL → 구현 → PASS
- [ ] **Step 3:** Commit `feat: SEO files, legal pages, release check`

### Task 8: 시각 검토 루프와 README

**Files:**
- Create: `README.md`, `scripts/screens.ts`
- 사용자 선호에 따라 만들기와 검토를 분리한다. `scripts/screens.ts`(Playwright)가 홈, 품목 2개, 판정 2개를 데스크톱(1280)과 모바일(iPhone 13)로 캡처한다. 새 리뷰 에이전트가 캡처를 보고 "AI로 대충 만든 티", 대비, 정보 위계에 대한 피드백 목록을 낸다. 고치고 다시 캡처하는 과정을 최대 2회 반복한다.
- README: 무엇을 하는지, 판정 규칙, `npm ci && npm run build`(키 없이 sample로), 실데이터 수집 방법(`GENRANK_API_KEY` 필요, https://www.genrank.com/data/api), 데이터 출처·라이선스 표기, 폴더 구조.
- [ ] **Step 1:** 새 클론에서 `rm -rf data/raw && npm ci && npm run build`가 sample로 성공하는지 확인한다(이후 data/raw 복원).
- [ ] **Step 2:** 검토 루프를 실행하고 수정 사항을 커밋한다.
- [ ] **Step 3:** Commit `docs: README and visual review fixes`

### Task 9: 배포 (사용자 작업 포함)

- [ ] 사용자: 공개 GitHub 저장소를 만든다(`offer_new_repository`), Vercel(또는 Cloudflare Pages) 계정을 연결한다.
- [ ] `SITE_URL`, `OPERATOR_NAME`, `OPERATOR_EMAIL`을 채우고 `npm run check:release` → exit 0.
- [ ] 배포 후 확인: 배포 주소의 `/`, `/robots.txt`, `/sitemap-index.xml`, `/llms.txt`가 200, 판정 페이지 OG 미리보기(카카오 공유 디버거).
- [ ] 공모전에 제출하고 AI 심사평을 받아 고치는 루프를 돈다(마감 2027-01-11 23:59 전까지 재제출 가능).

PR 단위: Task 1~2 / 3~4 / 5~6 / 7~8 / 9 (사용자 선호: 작업을 쪼개서 PR).
