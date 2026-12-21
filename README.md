# AI 합의판

살까 말까 고민될 때, AI 여섯 곳(ChatGPT, Claude, Gemini, 구글 AI 개요, 네이버 AI 브리핑, 네이버 AI탭)의 답을 한 번에 맞대 보는 사이트입니다. 품목마다 모든 AI가 꼽은 브랜드와 한 AI만 미는 브랜드를 나눠 보여 주고, 브랜드별 판정 카드를 공유할 수 있습니다.

출처: [GenRank.com](https://www.genrank.com/ko-kr). 판정과 비율은 GenRank.com 데이터를 이 서비스가 분석한 결과입니다.

2027 GenRank.com 개발 공모전 출품작.

## 판정 규칙

- 한 AI가 그 품목에서 가장 자주 언급한 10개 브랜드 안에 들고 3번 이상 언급했다면 "꼽았다"고 봅니다 (`src/lib/consensus.ts`의 `TOP_K`, `MIN_MENTIONS`).
- 모든 AI가 꼽으면 합의, 절반 이상이면 다수, 그보다 적으면 일부로 나눕니다.
- 품목의 AI 간 일치도는 AI 두 개씩 짝지은 언급률 순위 상관(스피어만)의 평균입니다.

## 키 없이 빌드해 보기

API 키가 없어도 저장소에 들어 있는 데이터(`data/raw/`, 없으면 `data/sample/`)로 사이트 전체를 만들 수 있습니다.

```bash
npm ci
npm test        # 단위 테스트 + 빌드 검사
npm run build   # dist/ 에 정적 사이트 생성
npm run preview
```

## 데이터 다시 받기

1. [GenRank.com API](https://www.genrank.com/data/api)에서 키를 발급받습니다.
2. 요청에 `Authorization: Bearer <키>` 헤더가 붙도록 합니다. 이 프로젝트의 수집 스크립트는 HTTPS 프록시가 키를 넣어 주는 환경에서 실행했습니다. 직접 실행할 때는 `src/lib/api.ts`의 `defaultFetch`에 헤더를 추가하세요.
3. `npm run fetch` 를 실행합니다. 품목 60개를 받는 데 약 460단위가 들고, 중단되면 다시 실행해 이어 받을 수 있습니다.

## 폴더 구조

```
data/cats.json         GenRank 카테고리 트리
data/raw/<품목>/       수집한 matrix, questions, results
data/sample/           키 없이 빌드할 때 쓰는 예시 데이터
scripts/fetch.ts       수집 스크립트
scripts/screens.ts     화면 캡처(디자인 검토용)
src/lib/               계산 로직 (consensus, questions, load, links)
src/pages/             홈, 품목, 판정, OG 이미지, robots.txt, llms.txt, 안내 페이지
```

## 라이선스와 글꼴

- 데이터: GenRank.com 이용약관(Data license)에 따라 출처를 표기해 사용합니다.
- 글꼴: [Pretendard](https://github.com/orioncactus/pretendard), SIL Open Font License 1.1 (`public/fonts/LICENSE.txt`).
