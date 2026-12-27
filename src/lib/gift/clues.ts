import { existsSync, readFileSync } from 'node:fs';
import { ALIAS, KO_NAME } from './gifts';
import { genrankEntityUrl } from '../genrank/links';
import { shortModelName } from '../genrank/models';
import type { LoadedCategory } from '../genrank/load';
import { FRIEND_CLUES, KID_CLUES, MORE_COMMON, MORE_MIXES, MORE_SAME, MORE_SHOP, NOT_GOODS } from './clues-more';
export { OCC_FIT } from './clues-more';

// 받는 사람에게서 눈치챈 것 하나가 GenRank가 AI에게 물은 질문 하나로 이어진다.
// 병이나 진단처럼 민감한 단서는 넣지 않는다. 가격대는 pickbox가 정한 대략값이며 GenRank 데이터가 아니다.
/** 누구 선물인지에 따라 단서표가 다르다. 열쇠 첫 글자로 안다: c-, m- 부모님 / f- 친구·부부·동료 / k- 아이 */
export type Aud = 'parents' | 'friend' | 'kid';
export const audOf = (key: string): Aud => (key[0] === 'f' ? 'friend' : key[0] === 'k' ? 'kid' : 'parents');
export const GROUPS = {
  parents: ['몸과 잠', '입맛', '집안일', '나들이와 취향'],
  friend: ['새로 꾸린 집', '식탁과 주방', '먹고 마실 때', '하루와 취향'],
  kid: ['누워 지내는 아기', '걷기 시작한 아이', '말이 늘어난 아이', '학교 다니는 아이'],
} as const;
export const AUDS: { key: Aud; name: string; short: string; who: string[]; one: string }[] = [
  {
    key: 'parents',
    name: '부모님께',
    short: '부모님',
    who: ['엄마', '아빠', '부모님', '할머니', '할아버지', '시부모님', '장인·장모님'],
    one: '부모님이',
  },
  {
    key: 'friend',
    name: '친구, 부부, 동료에게',
    short: '그 사람',
    who: ['친구', '신혼부부', '연인', '남편·아내', '형제자매', '직장 동료', '선생님'],
    one: '그 사람이',
  },
  { key: 'kid', name: '아이에게', short: '아이', who: ['조카', '우리 아이', '친구네 아기'], one: '아이가' },
];
export const oneOf = (key: string) => AUDS.find((a) => a.key === audOf(key))!.one;
export type ClueGroup = (typeof GROUPS)[Aud][number];
export const ALL_GROUPS: ClueGroup[] = [...GROUPS.parents, ...GROUPS.friend, ...GROUPS.kid];
/** 묶음 색 번호 0~3 */
export const gi = (group: string) => Math.max(0, ALL_GROUPS.indexOf(group as ClueGroup)) % 4;
export interface ClueDef {
  key: string;
  group: ClueGroup;
  text: string;
  label: string;
  cat: string;
  q: string;
  min: number;
  max: number;
}
/** n: 4주 동안 한 번이라도 답에 넣은 AI 수, hits: 전체 물은 횟수(tries) 중 답에 나온 횟수 */
export interface ClueBrand {
  name: string;
  slug: string;
  n: number;
  hits: number;
  /** 이 이름을 가장 자주 답한 AI와 그 횟수 */ most?: [string, number];
}
export interface Duel {
  top: { name: string; slug: string; hits: number };
  steady: number;
  recent: number;
  asked: number;
  ai: number;
  rival?: { name: string; slug: string; hits: number };
  fans: string[];
}
export interface ClueView extends ClueDef {
  duel: Duel;
  question: string;
  tries: number;
  /** AI들이 댄 서로 다른 이름 수(같은 이름은 합쳐서) */ named: number;
  from: string;
  to: string;
  brands: ClueBrand[];
  /** 많이 나온 순으로 다섯까지. '5위까지 보기'에 쓴다 */ five: ClueBrand[];
  /** AI 이름과, 그 AI가 자주 답한 이름들(많이 나온 순) */ perAi: [string, [string, number][]][];
  /** 많이 나왔지만 살 물건이 아니라 뺀 답 */ skipped: string[];
  rare: ClueBrand[];
}

export const PARENT_CLUES: ClueDef[] = [
  {
    key: 'c-neck',
    group: '몸과 잠',
    text: '목·어깨를 자주 주무르신다',
    label: '목·어깨 마사지기',
    cat: 'products-health-massage',
    q: 'health-massage-best-neck-shoulder',
    min: 50000,
    max: 200000,
  },
  {
    key: 'c-calf',
    group: '몸과 잠',
    text: '저녁이면 종아리를 두드리신다',
    label: '종아리 마사지기',
    cat: 'products-health-massage',
    q: 'health-massage-best-leg-massager',
    min: 50000,
    max: 300000,
  },
  {
    key: 'c-sleep',
    group: '몸과 잠',
    text: '아침마다 잘 못 잤다고 하신다',
    label: '토퍼·기능성 베개',
    cat: 'products-health-sleep',
    q: 'sleep-product-brands-better-sleep',
    min: 50000,
    max: 300000,
  },
  {
    key: 'c-light',
    group: '몸과 잠',
    text: '작은 불빛에도 잠을 깨신다',
    label: '수면 안대',
    cat: 'products-health-sleep',
    q: 'health-sleep-best-eye-mask',
    min: 10000,
    max: 40000,
  },
  {
    key: 'c-pillow',
    group: '몸과 잠',
    text: '베개를 자꾸 고쳐 베신다',
    label: '베개',
    cat: 'products-home-bedding',
    q: 'home-bedding-best-pillow',
    min: 30000,
    max: 150000,
  },
  {
    key: 'c-warm',
    group: '몸과 잠',
    text: '겨울이면 이불 속부터 찾으신다',
    label: '온수매트',
    cat: 'products-home-air',
    q: 'home-air-best-heating',
    min: 100000,
    max: 400000,
  },
  {
    key: 'c-hot',
    group: '몸과 잠',
    text: '여름밤에 더워서 뒤척이신다',
    label: '시원한 침구',
    cat: 'products-home-bedding',
    q: 'bedding-brands-hot-sleepers-ko',
    min: 50000,
    max: 200000,
  },
  {
    key: 'c-tea',
    group: '입맛',
    text: '손님이 오면 차부터 내신다',
    label: '차 선물세트',
    cat: 'products-food-tea',
    q: 'food-tea-best-gift-set',
    min: 20000,
    max: 80000,
  },
  {
    key: 'c-herb',
    group: '입맛',
    text: '밥 먹고 나면 따뜻한 차를 찾으신다',
    label: '허브티',
    cat: 'products-food-tea',
    q: 'food-tea-best-herbal-tea',
    min: 10000,
    max: 40000,
  },
  {
    key: 'c-coffee',
    group: '입맛',
    text: '하루도 커피를 안 거르신다',
    label: '드립백 커피',
    cat: 'products-food-coffee',
    q: 'food-coffee-best-drip-bag',
    min: 20000,
    max: 50000,
  },
  {
    key: 'c-wine',
    group: '입맛',
    text: '기분 좋은 날엔 와인을 따신다',
    label: '와인',
    cat: 'products-food-wine',
    q: 'food-wine-best-wine-gift',
    min: 30000,
    max: 100000,
  },
  {
    key: 'c-makgeolli',
    group: '입맛',
    text: '비 오는 날엔 막걸리를 찾으신다',
    label: '막걸리',
    cat: 'products-food-makgeolli',
    q: 'food-makgeolli-best-general',
    min: 20000,
    max: 50000,
  },
  {
    key: 'c-ginseng',
    group: '입맛',
    text: '홍삼이 떨어지면 서운해하신다',
    label: '홍삼',
    cat: 'products-health-vitamins',
    q: 'health-vitamins-best-red-ginseng',
    min: 50000,
    max: 200000,
  },
  {
    key: 'c-vitamin',
    group: '입맛',
    text: '영양제를 이것저것 챙겨 드신다',
    label: '영양제',
    cat: 'products-health-vitamins',
    q: 'supplement-brands-older-adults-ko',
    min: 30000,
    max: 150000,
  },
  {
    key: 'c-quilt',
    group: '집안일',
    text: '오래된 이불을 아직도 덮으신다',
    label: '구스 이불',
    cat: 'products-home-bedding',
    q: 'home-bedding-best-goose-down',
    min: 100000,
    max: 500000,
  },
  {
    key: 'c-fruit',
    group: '집안일',
    text: '과일을 사 두고 깎기 귀찮아하신다',
    label: '착즙기',
    cat: 'products-home-appliances-small',
    q: 'home-appliances-small-best-juicer',
    min: 100000,
    max: 500000,
  },
  {
    key: 'c-fry',
    group: '집안일',
    text: '튀김은 좋은데 기름이 싫다고 하신다',
    label: '에어프라이어',
    cat: 'products-home-appliances-small',
    q: 'home-appliances-small-best-air-fryer',
    min: 80000,
    max: 300000,
  },
  {
    key: 'c-damp',
    group: '집안일',
    text: '장마철 빨래 냄새를 신경 쓰신다',
    label: '제습기',
    cat: 'products-home-air',
    q: 'home-air-best-humidity',
    min: 200000,
    max: 600000,
  },
  {
    key: 'c-dust',
    group: '집안일',
    text: '닦아도 먼지가 또 보인다고 하신다',
    label: '공기청정기',
    cat: 'products-home-air',
    q: 'home-air-best-large-space',
    min: 200000,
    max: 800000,
  },
  {
    key: 'c-hike',
    group: '나들이와 취향',
    text: '주말이면 산에 가신다',
    label: '등산화',
    cat: 'products-sports-camping',
    q: 'sports-camping-best-general-4',
    min: 100000,
    max: 300000,
  },
  {
    key: 'c-chair',
    group: '나들이와 취향',
    text: '나들이 가면 앉을 자리부터 찾으신다',
    label: '가벼운 접이식 의자',
    cat: 'products-sports-camping',
    q: 'sports-camping-best-general-2',
    min: 50000,
    max: 200000,
  },
  {
    key: 'c-bag',
    group: '나들이와 취향',
    text: '여행 갈 때 작은 가방만 메고 나서신다',
    label: '미니 크로스백',
    cat: 'products-fashion-bags',
    q: 'fashion-bags-best-cross-bags',
    min: 30000,
    max: 150000,
  },
  {
    key: 'c-skin',
    group: '나들이와 취향',
    text: '거울 보며 주름 얘기를 하신다',
    label: '주름 관리 화장품',
    cat: 'products-beauty-skincare',
    q: 'beauty-skincare-best-general-6',
    min: 30000,
    max: 200000,
  },
  {
    key: 'c-scent',
    group: '나들이와 취향',
    text: '은은한 비누 향을 좋아하신다',
    label: '비누 향 향수',
    cat: 'products-beauty-fragrance',
    q: 'beauty-fragrance-best-scent-family',
    min: 50000,
    max: 300000,
  },
];
export const CLUES: ClueDef[] = [...PARENT_CLUES, ...FRIEND_CLUES, ...KID_CLUES];

/** 언제 드리는 선물인지. md는 해마다 같은 날(월-일), 해마다 바뀌는 날(음력 명절, 5월 셋째 월요일)은 dates 표, 둘 다 없으면 직접 고르는 날. aud는 누구에게 고를 수 있는지. */
/** who: 친구 쪽에서 이 사람들에게만 보이는 날. 없으면 그 묶음 모두 */
export interface Occasion {
  key: string;
  name: string;
  aud: Aud[];
  who?: string[];
  tag?: VariantTag;
  md?: string;
  dates?: string[];
}
export const OCCASIONS: Occasion[] = [
  {
    key: 'seollal',
    name: '설날',
    aud: ['parents', 'friend', 'kid'],
    tag: 'holiday',
    dates: ['2027-02-07', '2028-01-27', '2029-02-13', '2030-02-03'],
  },
  { key: 'valentine', name: '밸런타인데이', aud: ['friend'], who: ['연인', '남편·아내', '친구'], md: '02-14' },
  { key: 'white', name: '화이트데이', aud: ['friend'], who: ['연인', '남편·아내', '친구'], md: '03-14' },
  { key: 'child', name: '어린이날', aud: ['kid'], md: '05-05' },
  { key: 'parents', name: '어버이날', aud: ['parents'], md: '05-08' },
  { key: 'teacher', name: '스승의날', aud: ['friend'], who: ['선생님'], md: '05-15' },
  {
    key: 'adult',
    name: '성년의날',
    aud: ['friend'],
    who: ['친구', '연인', '형제자매'],
    dates: ['2027-05-17', '2028-05-15', '2029-05-21', '2030-05-20'],
  },
  { key: 'couple', name: '부부의날', aud: ['parents', 'friend'], who: ['신혼부부', '남편·아내'], md: '05-21' },
  {
    key: 'chuseok',
    name: '추석',
    aud: ['parents', 'friend', 'kid'],
    tag: 'holiday',
    dates: ['2027-09-15', '2028-10-03', '2029-09-22', '2030-09-12'],
  },
  {
    key: 'pepero',
    name: '빼빼로데이',
    aud: ['friend'],
    who: ['친구', '연인', '남편·아내', '직장 동료', '신혼부부', '형제자매'],
    md: '11-11',
  },
  { key: 'xmas', name: '크리스마스', aud: ['parents', 'friend', 'kid'], tag: 'party', md: '12-25' },
  { key: 'newyear', name: '새해', aud: ['parents', 'friend', 'kid'], md: '01-01' },
  { key: 'birthday', name: '생신', aud: ['parents'] },
  { key: 'jubilee', name: '환갑·칠순', aud: ['parents'], tag: 'party' },
  { key: 'retire', name: '은퇴·정년', aud: ['parents'] },
  { key: 'house', name: '집들이·이사', aud: ['friend', 'parents'] },
  { key: 'wedding', name: '결혼', aud: ['friend'], who: ['친구', '신혼부부', '형제자매', '직장 동료', '선생님'] },
  { key: 'bday', name: '생일', aud: ['friend', 'kid'] },
  { key: 'anniv', name: '결혼기념일', aud: ['parents', 'friend'], who: ['신혼부부', '남편·아내', '형제자매'], tag: 'party' },
  { key: 'love', name: '연인 기념일', aud: ['friend'], who: ['연인'] },
  { key: 'job', name: '취업·승진', aud: ['friend'] },
  { key: 'open', name: '개업', aud: ['friend'] },
  { key: 'leave', name: '퇴사·이직', aud: ['friend'] },
  { key: 'exam', name: '시험·수능', aud: ['friend'], who: ['친구', '연인', '형제자매'] },
  { key: 'birth', name: '출산', aud: ['kid'] },
  { key: 'd100', name: '백일', aud: ['kid'] },
  { key: 'dol', name: '돌', aud: ['kid'] },
  { key: 'school', name: '입학', aud: ['kid'] },
  { key: 'grad', name: '졸업', aud: ['friend', 'kid'] },
];
/** 쓰기 좋은 달(on)과 철이 지난 달(off). pickbox가 정한 것이며 GenRank 데이터가 아니다. 적지 않은 단서는 철을 안 탄다. */
export const SEASON: Record<string, { on: number[]; off: number[] }> = {
  'c-warm': { on: [10, 11, 12, 1, 2], off: [4, 5, 6, 7, 8] },
  'c-quilt': { on: [10, 11, 12, 1, 2], off: [5, 6, 7, 8] },
  'c-herb': { on: [10, 11, 12, 1, 2], off: [] },
  'c-hot': { on: [5, 6, 7, 8], off: [10, 11, 12, 1, 2, 3] },
  'c-damp': { on: [5, 6, 7, 8], off: [10, 11, 12, 1, 2] },
  'c-dust': { on: [2, 3, 4, 5], off: [] },
  'c-hike': { on: [3, 4, 9, 10], off: [] },
  'c-chair': { on: [3, 4, 5, 9, 10], off: [12, 1, 2] },
  'f-hand': { on: [10, 11, 12, 1, 2], off: [6, 7, 8] },
  'f-scarf': { on: [10, 11, 12, 1, 2], off: [4, 5, 6, 7, 8] },
};
/** 겹친 답의 철. 선물방 나누기에는 겹친 답이 없어 서버에는 두지 않는다. 초콜릿은 더운 달에 오는 길에서 녹기 쉽다 */
export const MIX_SEASON: typeof SEASON = {
  'm-choco': { on: [], off: [7, 8] },
  'm-dchoco': { on: [], off: [7, 8] },
  'fm-choco': { on: [], off: [7, 8] },
};
/** 같은 단서라도 때가 맞으면 GenRank의 다른 질문으로 바꿔 답을 보여 준다. */
export type VariantTag = 'holiday' | 'party';
export const VARIANTS: {
  key: string;
  tag: VariantTag;
  label: string;
  cat: string;
  q: string;
  min: number;
  max: number;
  shop: string;
}[] = [
  {
    key: 'c-makgeolli',
    tag: 'holiday',
    label: '전통주 선물세트',
    cat: 'products-food-makgeolli',
    q: 'food-makgeolli-best-general-4',
    min: 30000,
    max: 100000,
    shop: '전통주 선물세트',
  },
  {
    key: 'c-wine',
    tag: 'party',
    label: '스파클링 와인',
    cat: 'products-food-wine',
    q: 'food-wine-best-sparkling-wine',
    min: 30000,
    max: 100000,
    shop: '와인',
  },
];

/** 혼자 쓸 때: 단서 둘이 만나면 열리는 질문. 짝과 문장(why, card)은 pickbox가 골랐고, 답은 GenRank.com 기록이다. icon은 색 묶음과 그림을 빌리는 단서, pic은 따로 그린 그림. */
export interface MixDef {
  key: string;
  /** 질문이 이 날 것이면, 날을 안 정했거나 이 날일 때만 연다 */ occ?: string;
  icon: string;
  pic?: string;
  pairs: [string, string][];
  label: string;
  cat: string;
  q: string;
  min: number;
  max: number;
  shop: string;
  on?: number[];
  why: string;
  ask: string;
  add: string;
  card: string;
}
export const MIXES: MixDef[] = [
  {
    key: 'm-fruitwine',
    icon: 'c-wine',
    pairs: [
      ['c-wine', 'c-makgeolli'],
      ['c-wine', 'c-fruit'],
      ['c-makgeolli', 'c-fruit'],
    ],
    label: '우리 과실주',
    cat: 'products-food-makgeolli',
    q: 'food-makgeolli-best-general-5',
    min: 20000,
    max: 80000,
    shop: '과실주',
    why: '와인을 좋아하시니, 우리 과일로 빚은 술도 잘 맞아요.',
    ask: '달달한 술이 좋으세요, 새콤한 술이 좋으세요?',
    add: '작은 술잔 두 개',
    card: '우리 과일로 빚은 술이래요. 첫 잔은 같이해요.',
  },
  {
    key: 'm-spark',
    icon: 'c-makgeolli',
    pairs: [
      ['c-makgeolli', 'c-hike'],
      ['c-makgeolli', 'c-fry'],
    ],
    label: '탄산 막걸리',
    cat: 'products-food-makgeolli',
    q: 'food-makgeolli-best-general-3',
    min: 10000,
    max: 60000,
    shop: '스파클링 막걸리',
    why: '산에 다녀온 날에도, 튀김 있는 저녁에도 톡 쏘는 막걸리가 잘 어울려요.',
    ask: '막걸리는 톡 쏘는 것도 드세요?',
    add: '흔들지 말고 차갑게 두라는 쪽지',
    card: '시원하게 두었다가, 첫 잔은 같이해요.',
  },
  {
    key: 'm-hotel',
    icon: 'c-quilt',
    pairs: [
      ['c-quilt', 'c-bag'],
      ['c-pillow', 'c-bag'],
      ['c-quilt', 'c-pillow'],
    ],
    label: '호텔식 침구',
    cat: 'products-home-bedding',
    q: 'home-bedding-best-hotel-bedding',
    min: 100000,
    max: 500000,
    shop: '호텔 침구',
    why: '좋은 숙소에서 덮던 바스락한 이불을 집에서도 쓰실 수 있어요.',
    ask: '숙소 이불 중에 제일 좋았던 데가 어디예요?',
    add: '같은 천의 베갯잇 한 쌍',
    card: '오늘 밤은 여행 온 것처럼 주무세요.',
  },
  {
    key: 'm-choco',
    pic: 'm-choco',
    icon: 'c-tea',
    pairs: [
      ['c-tea', 'c-wine'],
      ['c-coffee', 'c-wine'],
      ['c-tea', 'c-coffee'],
      ['c-herb', 'c-coffee'],
    ],
    label: '수제 초콜릿',
    cat: 'products-food-chocolate',
    q: 'food-chocolate-best-handmade-chocolate',
    min: 20000,
    max: 80000,
    shop: '초콜릿',
    why: '마실 것은 이미 많으시니, 같이 드실 간식이 좋아요.',
    ask: '초콜릿은 쌉싸름한 게 좋으세요?',
    add: '늘 드시는 차나 커피 한 봉지',
    card: '드시던 잔 옆에 이거 하나 놓아 두세요.',
  },
  {
    key: 'm-gear',
    icon: 'c-hike',
    pairs: [
      ['c-hike', 'c-chair'],
      ['c-hike', 'c-bag'],
      ['c-chair', 'c-bag'],
    ],
    label: '등산·나들이 장비',
    cat: 'products-sports-camping',
    q: 'camping-hiking-gear-brands-trusted-ko',
    min: 50000,
    max: 300000,
    shop: '등산',
    why: '밖에 나가는 걸 좋아하시면, 신발이나 의자 말고 오래 쓸 장비 브랜드에서 작은 것 하나를 고르는 것도 좋아요.',
    ask: '배낭에 늘 넣고 다니시는 게 뭐예요?',
    add: '다음에 같이 갈 곳을 적은 쪽지',
    card: '다음엔 저도 데려가세요. 짐은 제가 들게요.',
  },
  {
    key: 'm-solid',
    pic: 'm-solid',
    icon: 'c-scent',
    pairs: [
      ['c-scent', 'c-bag'],
      ['c-scent', 'c-skin'],
    ],
    label: '고체 향수',
    cat: 'products-beauty-fragrance',
    q: 'beauty-fragrance-best-solid-perfume',
    min: 15000,
    max: 80000,
    shop: '고체 향수',
    why: '향은 좋아하시는데 병을 들고 다니기는 번거로우니, 가방에 들어가는 작은 걸로 골라요.',
    ask: '향수는 뿌리는 거랑 바르는 거 중에 뭐가 편하세요?',
    add: '작은 손거울',
    card: '나가실 때 가방에 넣어 두세요. 향이 잘 어울리실 것 같아서요.',
  },
  {
    key: 'm-summer',
    icon: 'c-scent',
    pairs: [['c-scent', 'c-hot']],
    on: [5, 6, 7, 8],
    label: '여름 향수',
    cat: 'products-beauty-fragrance',
    q: 'beauty-fragrance-best-seasonal-fragrance',
    min: 50000,
    max: 250000,
    shop: '향수',
    why: '더위를 타시고 향을 좋아하시면, 가볍고 시원한 향이 어울려요.',
    ask: '여름에 쓰시는 향, 따로 있어요?',
    add: '작은 부채 하나',
    card: '여름엔 이 향이 어울리실 것 같았어요.',
  },
  {
    key: 'm-winter',
    icon: 'c-scent',
    pairs: [
      ['c-scent', 'c-warm'],
      ['c-scent', 'c-quilt'],
    ],
    on: [10, 11, 12, 1, 2],
    label: '겨울 향수',
    cat: 'products-beauty-fragrance',
    q: 'beauty-fragrance-best-seasonal-fragrance-2',
    min: 50000,
    max: 250000,
    shop: '향수',
    why: '포근한 걸 좋아하시고 향도 좋아하시면, 겨울에 어울리는 따뜻한 향이 있어요.',
    ask: '겨울에 쓰시는 향, 따로 있어요?',
    add: '도톰한 손수건',
    card: '포근한 걸 좋아하셔서, 향도 그런 걸로 골랐어요.',
  },
  {
    key: 'm-rest',
    icon: 'c-herb',
    pairs: [
      ['c-herb', 'c-warm'],
      ['c-herb', 'c-quilt'],
      ['c-tea', 'c-warm'],
      ['c-tea', 'c-herb'],
    ],
    label: '쉴 때 마시는 차',
    cat: 'products-food-tea',
    q: 'tea-brands-relaxation-winding-down-ko',
    min: 15000,
    max: 80000,
    shop: '차',
    why: '하루가 끝나고 따뜻하게 드실 차로 골라요.',
    ask: '주무시기 전에 뭐 드시는 거 있어요?',
    add: '뚜껑 있는 머그컵',
    card: '하루 끝에 천천히 드세요.',
  },
  {
    key: 'm-stick',
    pic: 'm-stick',
    icon: 'c-coffee',
    pairs: [
      ['c-coffee', 'c-bag'],
      ['c-coffee', 'c-hike'],
      ['c-coffee', 'c-chair'],
    ],
    label: '들고 다니는 커피',
    cat: 'products-food-coffee',
    q: 'food-coffee-best-instant-coffee',
    min: 10000,
    max: 50000,
    shop: '스틱 커피',
    why: '커피는 못 거르시는데 자주 나가시니, 밖에서도 드실 수 있게요.',
    ask: '밖에 나가시면 커피는 어떻게 하세요?',
    add: '작은 보온병',
    card: '나가서도 커피는 드셔야죠.',
  },
  {
    key: 'm-fan',
    pic: 'm-fan',
    icon: 'c-hot',
    pairs: [
      ['c-hot', 'c-damp'],
      ['c-hot', 'c-dust'],
    ],
    on: [5, 6, 7, 8],
    label: '서큘레이터',
    cat: 'products-home-air',
    q: 'home-air-best-fan',
    min: 50000,
    max: 250000,
    shop: '서큘레이터',
    why: '더위와 눅눅함을 같이 신경 쓰시면, 방 안 공기를 돌려 주는 선풍기가 좋아요.',
    ask: '선풍기 몇 년 쓰셨더라?',
    add: '덮어 둘 선풍기 커버',
    card: '올여름은 좀 더 시원하게 보내세요.',
  },
  {
    key: 'm-gun',
    pic: 'm-gun',
    icon: 'c-neck',
    pairs: [
      ['c-neck', 'c-calf'],
      ['c-calf', 'c-hike'],
      ['c-neck', 'c-hike'],
    ],
    label: '마사지건',
    cat: 'products-health-massage',
    q: 'massage-guns-offer-value-money-ko',
    min: 40000,
    max: 200000,
    shop: '마사지건',
    why: '한 군데만 되는 마사지기보다, 여기저기 옮겨 쓰실 수 있는 게 좋아요.',
    ask: '요즘은 어디가 제일 뻐근하세요?',
    add: '세기를 어디에 맞출지 적은 쪽지',
    card: '손이 안 닿는 데는 저 부르세요.',
  },
  {
    key: 'm-dark',
    pic: 'm-dark',
    icon: 'c-light',
    pairs: [
      ['c-light', 'c-sleep'],
      ['c-light', 'c-pillow'],
    ],
    label: '수면 귀마개·소음기',
    cat: 'products-health-sleep',
    q: 'sleep-products-light-sleepers-ko',
    min: 10000,
    max: 150000,
    shop: '수면 귀마개',
    why: '작은 빛에도 깨시면 소리에도 깨실 수 있어요.',
    ask: '밤에 뭐 때문에 제일 자주 깨세요?',
    add: '침대 옆에 둘 작은 바구니',
    card: '오늘은 아침까지 푹 주무세요.',
  },
  {
    key: 'm-neckpillow',
    pic: 'm-neckpillow',
    icon: 'c-pillow',
    pairs: [
      ['c-neck', 'c-pillow'],
      ['c-neck', 'c-sleep'],
    ],
    label: '경추 베개',
    cat: 'products-health-sleep',
    q: 'health-sleep-best-pillow',
    min: 30000,
    max: 200000,
    shop: '경추 베개',
    why: '낮에는 목을 주무르시고 밤에는 잠자리가 불편하시니, 목을 받쳐 주는 베개를 골라요.',
    ask: '베개는 낮은 게 편하세요, 높은 게 편하세요?',
    add: '갈아 끼울 베갯잇 하나',
    card: '밤에라도 목이 편하셨으면 해서요.',
  },
  {
    key: 'm-allergy',
    icon: 'c-quilt',
    pairs: [
      ['c-dust', 'c-quilt'],
      ['c-dust', 'c-pillow'],
      ['c-dust', 'c-sleep'],
    ],
    label: '먼지 덜 나는 침구',
    cat: 'products-home-bedding',
    q: 'home-bedding-best-allergy-care',
    min: 60000,
    max: 400000,
    shop: '알러지케어 이불',
    why: '바닥은 늘 닦으시니, 이번에는 먼지가 덜 나는 이불로 골라요.',
    ask: '이불 털 때 먼지 많이 나요?',
    add: '이불 세탁망 하나',
    card: '이제 이불은 덜 터셔도 돼요.',
  },
  {
    key: 'm-towel',
    pic: 'm-towel',
    icon: 'c-damp',
    pairs: [
      ['c-damp', 'c-scent'],
      ['c-damp', 'c-skin'],
      ['c-damp', 'c-dust'],
    ],
    label: '수건 세트',
    cat: 'products-home-bedding',
    q: 'home-bedding-transactional-towel',
    min: 20000,
    max: 100000,
    shop: '수건 세트',
    why: '빨래 냄새까지 챙기시는 분께는, 매일 쓰는 수건을 새것으로 바꿔 드리는 것도 좋아요.',
    ask: '수건은 도톰한 게 좋으세요, 얇은 게 좋으세요?',
    add: '같이 쓰실 비누 하나',
    card: '헌 수건은 걸레로 쓰시고, 이건 꼭 직접 쓰세요.',
  },
  {
    key: 'm-dchoco',
    pic: 'm-choco',
    icon: 'c-coffee',
    pairs: [
      ['c-ginseng', 'c-coffee'],
      ['c-ginseng', 'c-tea'],
      ['c-ginseng', 'c-wine'],
    ],
    label: '다크 초콜릿',
    cat: 'products-food-chocolate',
    q: 'food-chocolate-best-dark-chocolate',
    min: 10000,
    max: 60000,
    shop: '다크 초콜릿',
    why: '쌉싸름한 홍삼을 챙겨 드시는 분이라, 단맛이 덜한 초콜릿을 골라요.',
    ask: '단 거랑 쌉싸름한 거 중에 뭐가 좋으세요?',
    add: '하나씩 꺼내 드실 작은 통',
    card: '하루에 한 조각씩, 천천히 드세요.',
  },
  {
    key: 'm-grain',
    pic: 'm-grain',
    icon: 'c-herb',
    pairs: [
      ['c-vitamin', 'c-ginseng'],
      ['c-vitamin', 'c-herb'],
      ['c-vitamin', 'c-tea'],
    ],
    label: '보리차·옥수수차',
    cat: 'products-food-tea',
    q: 'food-tea-best-grain-tea-2',
    min: 10000,
    max: 40000,
    shop: '보리차 티백',
    why: '이것저것 챙겨 드시는 분이라 하나를 더 얹기보다, 곁에 두고 편하게 드실 차를 골라요.',
    ask: '집에서 물은 끓여 드세요, 사 드세요?',
    add: '큼직한 유리 물병',
    card: '물 드실 때마다 제 생각 한 번씩이요.',
  },
  {
    key: 'm-blender',
    pic: 'm-blender',
    icon: 'c-fruit',
    pairs: [['c-vitamin', 'c-fruit']],
    label: '믹서기',
    cat: 'products-home-appliances-small',
    q: 'home-appliances-small-best-blender',
    min: 80000,
    max: 500000,
    shop: '초고속 믹서기',
    why: '챙겨 드시는 건 좋아하시는데 과일 깎기는 귀찮아하시니, 갈아서 드실 수 있게요.',
    ask: '아침에 갈아 드시는 거 있어요?',
    add: '냉동 과일 한 봉지',
    card: '깎지 말고 갈아 드세요. 씻는 건 제가 할게요.',
  },
  ...MORE_MIXES,
];
/** 2023년 롯데멤버스 어버이날 설문에서 용돈 다음으로 많이 꼽힌 건강기능식품. 혼자 쓰기에서 흔한 선물을 뒤로 미룰 때 쓴다. */
export const COMMON = ['c-ginseng', 'c-vitamin', ...MORE_COMMON];

interface Cells {
  from: string;
  to: string;
  named: number;
  trials: Record<string, number>;
  brands: { slug: string; name: string; by: Record<string, number> }[];
}
/** 덜 흔한 답에서 빼는 이름: 유통사와, 드물게 나왔어도 누구나 아는 이름(pickbox가 정함) */
/** 덜 흔한 답도 24번 중 이만큼은 나와야 보여 준다 */
export const RARE_MIN = 4;
const NOT_NAMES = new Set([
  '존슨즈 베드타임 오일',
  '맥심 모카골드 마일드',
  '이디야 비니스트 오리지널 아메리카노',
  '아이허브',
  '쿠팡 곰곰',
  'Lipton',
  '스타벅스',
  '스타벅스 스틱커피',
  '카누 마일드 로스트 아메리카노',
  '센트룸',
  '정관장',
  '종근당건강',
  '시몬스',
  '이브자리',
  '신일',
  '삼성',
  '콜맨',
  '생탁',
  '제트스트림',
  '맥널티',
  '코렐',
  '카누 다크 로스트',
  '프렌치카페',
  '홈플래닛 NDX2015RAH',
  '우노',
  '루미큐브',
  '자라 키즈',
  '유니클로 베이비',
  '유니클로 키즈',
]);
/** 같은 제품이나 같은 회사가 띄어쓰기, 영문, 모델 번호, 방수·세트 표기만 다르게 적힌 것(GenRank 원래 이름의 괄호를 뺀 뒤 견준다) */
const SAME: Record<string, string> = {
  '머렐 모압3 GTX': '머렐 모압 3',
  '머렐 모압 3 미드 고어텍스': '머렐 모압 3',
  '휴플러스 2세대 Cordzero-750': '휴플러스 코드제로 750',
  '스파알 포터블 목 어깨 마사지기': '스파알 포터블 목어깨 마사지기',
  '쿠쿠 18L 오븐형 에어프라이어 CAFO-C1810EDG': '쿠쿠 18L 오븐형 에어프라이어',
  '쿠쿠 18L 오븐형': '쿠쿠 18L 오븐형 에어프라이어',
  '필립스 3000 시리즈 NA342/00 7.2L 에어프라이어': '필립스 NA342/00',
  '필립스 7.2L': '필립스 NA342/00',
  'LG 퓨리케어 360˚ 공기청정기 Hit AS186HWWA': 'LG 퓨리케어 360° Hit',
  'LG 휘센': 'LG전자',
  '위닉스 뽀송 제습기 제품군': '위닉스',
  '위닉스 뽀송 제습기': '위닉스',
  송월타올: '송월타월',
  '트리에 수면안대 프리미엄, 트리에 3D 수면 안대': '트리에 수면안대',
  '풀리오 목 어깨 마사지기 V3': '풀리오 목 어깨 두드림 마사지기 V3',
  '풀리오 목 어깨 두드림 마사지기 V3 선물세트 쇼핑백 M': '풀리오 목 어깨 두드림 마사지기 V3',
  뽀송: '위닉스',
  '문배술 40도 특1호 세트': '문배술',
  '문배술 40도': '문배술',
  '문배술 세트': '문배술',
  문배주: '문배술',
  '복순도가 손막걸리 3병 세트': '복순도가 손막걸리 선물 세트',
  '한산소곡주 선물세트': '한산소곡주',
  '멜킨스포츠 어썸 미니 마사지건': '멜킨 어썸 미니',
  오희: '오희 스파클링 막걸리',
  '롯데호텔 해온': '해온',
  '농협홍삼 한삼인': '한삼인',
  '린트 엑설런스 85% ~ 90%': '린트 엑설런스 85%',
  '비바니 유기농 카카오 99% 다크 초콜릿': '비바니 99%',
  '플레르 드 뽀': '딥티크 플레르 드 뽀',
  '제니퍼로페즈 글로우 바이 제이로 오 드 뚜왈렛': '글로우 바이 제이로',
  '조 말론 우드 세이지 & 씨 솔트': '조 말론 우드 세이지 앤 씨 솔트',
  '조말론 – 라임 바질 앤 맨다린': '조 말론 라임 바질 앤 만다린',
  '조 말론 런던 - 라임 바질 앤 만다린': '조 말론 라임 바질 앤 만다린',
  '맥심 모카골드': '맥심 모카골드 마일드',
  '동서식품 - 맥심 카누 다크': '카누 다크 로스트',
  '이디야 비니스트 아메리카노': '이디야 비니스트 오리지널 아메리카노',
  ...MORE_SAME,
};
export const clean = (name: string) => {
  const n = KO_NAME[name] ?? name,
    t = n.replace(/\s*\([^)]*\)\s*/g, ' ').trim() || n,
    u = ALIAS[t] ?? t,
    v = (SAME[u] ?? u).replace(/\s+[-–]\s+/g, ' ');
  return SAME[v] ?? v;
};
/** 이름 앞 두 글자로 같은 회사인지 어림한다 */
const maker = (n: string) =>
  /^(산리오|시나모롤|마이멜로디|쿠로미|폼폼푸린|헬로키티|포차코)/.test(n)
    ? '산리'
    : /^(포켓몬|피카츄|이브이|잠만보|꼬부기|파이리|메타몽)/.test(n)
      ? '포켓'
      : /^아토오겔/.test(n)
        ? '아토오겔'
        : n.replace(/[\s-]/g, '').slice(0, 2).toLowerCase();

/** 단서마다 질문 하나를 AI 6곳에 4주 동안 되풀이해 물은 결과에서, 두 곳 이상이 답한 것을 많이 나온 순으로 4개까지 붙인다. */
export function buildClues(cats: LoadedCategory[], file = 'data/clue_cells.json'): ClueView[] {
  if (!existsSync(file)) throw new Error(`${file} 없음: npm run fetch:clues`);
  const all = JSON.parse(readFileSync(file, 'utf8')) as Record<string, Cells>;
  return CLUES.map((c) => attach(c, cats, all));
}
/** 시기에 맞춰 바꿔 끼울 질문의 답 */
export function buildMixes(cats: LoadedCategory[], file = 'data/clue_cells.json') {
  const all = JSON.parse(readFileSync(file, 'utf8')) as Record<string, Cells>;
  return MIXES.map((m) => {
    const a = CLUES.find((c) => c.key === m.icon)!;
    return { ...m, ...attach({ ...a, ...m } as unknown as ClueDef, cats, all), group: a.group };
  });
}
export function buildVariants(cats: LoadedCategory[], file = 'data/clue_cells.json') {
  const all = JSON.parse(readFileSync(file, 'utf8')) as Record<string, Cells>;
  return VARIANTS.map((v) => ({
    ...attach({ ...CLUES.find((c) => c.key === v.key)!, ...v }, cats, all),
    tag: v.tag,
    shop: v.shop,
  }));
}
function attach(c: ClueDef, cats: LoadedCategory[], all: Record<string, Cells>): ClueView {
  const q = cats.find((x) => x.consensus.key === c.cat)?.questions.find((x) => x.slug === c.q),
    d = all[c.q];
  if (!q || !d) throw new Error(`clue question missing: ${c.key} ${c.q}`);
  const by = new Map<string, { slug: string; top: number; per: Record<string, number> }>();
  // 이름만 다른 같은 브랜드는 합친다. 한 답에 둘 다 나왔을 수 있어 AI마다 큰 쪽만 센다(부풀리지 않기).
  for (const b of d.brands) {
    if (NOT_GOODS.has(clean(b.name))) continue;
    const sum = Object.values(b.by).reduce((a, v) => a + v, 0);
    const name = clean(b.name),
      x = by.get(name) ?? { slug: b.slug, top: 0, per: {} };
    if (sum > x.top) {
      x.top = sum;
      x.slug = b.slug;
    } // 링크는 가장 많이 나온 쪽으로
    for (const [m, v] of Object.entries(b.by)) x.per[m] = Math.max(x.per[m] ?? 0, v);
    by.set(name, x);
  }
  const list = [...by]
    .map(([name, x]) => ({
      name,
      slug: x.slug,
      n: Object.keys(x.per).length,
      hits: Object.values(x.per).reduce((a, v) => a + v, 0),
      most: Object.entries(x.per)
        .sort((a, b) => b[1] - a[1])
        .map(([m, v]) => [shortModelName(m, m), v] as [string, number])[0],
    }))
    .sort((a, b) => b.hits - a.hits || b.n - a.n || a.name.localeCompare(b.name, 'ko'));
  // 공동 1위면 더 많은 AI가 앞세운 이름을 먼저 둔다
  const tied = list.filter((b) => b.hits === list[0]?.hits),
    per = (n: string, m: string) => by.get(n)!.per[m] ?? 0;
  const lead = (n: string) =>
    Object.keys(d.trials).filter((m) => tied.every((o) => o.name === n || per(n, m) > per(o.name, m))).length;
  if (tied.length > 1)
    list.splice(
      0,
      tied.length,
      ...tied
        .map((b) => ({ b, k: lead(b.name) }))
        .sort((x, y) => y.k - x.k)
        .map((x) => x.b),
    );
  const tries = Object.values(d.trials).reduce((a, v) => a + v, 0),
    brands = list.filter((b, i) => i < 4 || b.hits === list[3].hits).slice(0, 8), // 넷째와 횟수가 같으면 함께 둔다
    skipped = [
      ...new Set(
        d.brands
          .filter((b) => NOT_GOODS.has(clean(b.name)) && Object.values(b.by).reduce((a, v) => a + v, 0) >= brands.at(-1)!.hits)
          .map((b) => clean(b.name)),
      ),
    ];
  // 덜 흔한 답: 두 곳 이상이 꼽았지만 세 번 중 한 번 이하, 1위의 절반 이하로 나온 이름. 더 자주 나온 이름과 같은 회사, 회사마다 두 번째 것은 뺀다.
  const few = Math.min(tries / 3, brands[0].hits / 2),
    seen = new Set(list.filter((b) => b.hits > few).map((b) => maker(b.name)));
  // 자주 나온 제품의 브랜드 이름만 따로 적힌 것도 뺀다(네스카페 돌체구스토 지니오S와 돌체구스토)
  const flat = (n: string) => n.replace(/[\s-]/g, '').toLowerCase(),
    often = list.filter((b) => b.hits > few).map((b) => flat(b.name)),
    partOf = (n: string) => flat(n).length > 2 && often.some((o) => o.includes(flat(n)));
  const rare = list
    .slice(1)
    .filter(
      (b) =>
        b.n >= 2 &&
        b.hits >= RARE_MIN &&
        b.hits <= few &&
        !/^(신일|LG|삼성)/.test(b.name) &&
        !NOT_NAMES.has(b.name) &&
        !partOf(b.name) &&
        !seen.has(maker(b.name)) &&
        !!seen.add(maker(b.name)),
    )
    .slice(0, 3);
  // 견줘 볼 둘: 1위보다 다른 이름을 두 번 이상 더, 그리고 가장 많이 답한 AI가 있으면, 그런 AI가 가장 많은 이름 하나를 고른다
  const topPer = by.get(brands[0].name)!.per,
    models = Object.keys(d.trials);
  const fansOf = (n: string) =>
    models
      .filter((m) => per(n, m) >= (topPer[m] ?? 0) + 2 && list.every((o) => per(o.name, m) <= per(n, m)))
      .map((m) => shortModelName(m, m));
  const r = list
    .slice(1)
    .map((b) => ({ b, fans: fansOf(b.name) }))
    .filter((x) => x.fans.length) // 다른 회사 이름을 먼저 견준다
    .sort(
      (x, y) =>
        Number(y.b.hits === brands[0].hits) - Number(x.b.hits === brands[0].hits) || // 공동 1위가 있으면 그 이름부터 견준다
        Number(maker(x.b.name) === maker(brands[0].name)) - Number(maker(y.b.name) === maker(brands[0].name)) ||
        y.fans.length - x.fans.length ||
        y.b.hits - x.b.hits,
    )[0];
  // 가장 최근 주에도 같은 이름을 답한 AI 수
  const ok = q.answers.filter((a) => a.status !== 'failed'),
    recent = ok.filter((a) => a.brands.some((x) => clean(x.name) === brands[0].name)).length;
  const duel: Duel = {
    recent,
    asked: ok.length,
    top: brands[0],
    steady: models.filter((m) => topPer[m] === d.trials[m]).length,
    ai: models.length,
    rival: r?.b,
    fans: r?.fans ?? [],
  };
  return {
    five: list.slice(0, 5),
    ...c,
    question: q.text,
    tries,
    named: d.named,
    from: d.from,
    to: d.to,
    brands,
    skipped,
    rare,
    duel,
    perAi: models.map((m) => [
      shortModelName(m, m),
      list
        .filter((b) => per(b.name, m) >= 2)
        .map((b) => [b.name, per(b.name, m)] as [string, number])
        .sort((a, b) => b[1] - a[1]),
    ]),
  };
}
const escHtml = (s: string) => s.replace(/[&<>"]/g, (x) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[x]!);
/** AI마다 자주 답한 이름이 다를 때 견줘 볼 둘. 방, 혼자 고르기, 질문 페이지가 같은 글을 쓴다 */
export function duelHtml({ duel: x, tries }: ClueView): string {
  const link = (b: { name: string; slug: string }) => `<a href="${genrankEntityUrl(b.slug)}">${escHtml(b.name)}</a>`;
  const weekly = x.steady ? `AI ${x.ai}곳 중 ${x.steady}곳이 4주 내내 답했어요` : '4주 내내 답한 AI는 없어요';
  if (!x.rival)
    return `<div class="duel one"><p><b>AI별로 봐도 ${link(x.top)} 답이 가장 많거나, 가장 많은 이름과 한 번 차이예요.</b> ${weekly}.</p></div>`;
  return `<div class="duel"><p><b>AI마다 자주 답한 이름이 달라요. 둘을 비교해 보세요</b></p><ul><li><strong>${link(x.top)}</strong><span>${tries}번 중 ${x.top.hits}번. ${weekly}.</span></li><li><strong>${link(x.rival)}</strong><span>${tries}번 중 ${x.rival.hits}번. ${x.fans.join(', ')}에서는 더 자주 나왔어요.</span></li></ul></div>`;
}
/** Do Hyeon 글꼴에는 한글 2,350자만 있다. 없는 글자(프릳츠의 "릳" 등)가 섞이면 이름 전체를 본문 글꼴로 */
const KS = new Set(
  [...Array(25)].flatMap((_, r) => [
    ...new TextDecoder('euc-kr').decode(Uint8Array.from({ length: 188 }, (_, i) => (i % 2 ? 0xa1 + (i >> 1) : 0xb0 + r))),
  ]),
);
export const rareGlyph = (t: string) => ([...t].some((ch) => ch >= '가' && ch <= '힣' && !KS.has(ch)) ? ' class="pf"' : '');
const nameLink = (b: { name: string; slug: string }) => `<a href="${genrankEntityUrl(b.slug)}">${escHtml(b.name)}</a>`;
/** 1위보다 다른 이름을 더 자주 답한 AI가 있을 때 한 줄 */
export const rivalLine = (c: ClueView, { duel: x } = c) =>
  x.rival && [...pickList(c), ...ties(c)].some((b) => b.name === x.rival!.name)
    ? ''
    : x.rival
      ? `${x.fans.join(', ')}에서는 ${maker(x.rival.name) === maker(x.top.name) ? '같은 회사의 ' : ''}${nameLink(x.rival)}도 자주 나왔어요.`
      : c.perAi.filter(([, names]) => names[0]?.[0] === x.top.name).length >= c.perAi.length - 1
        ? 'AI마다 답이 거의 같았어요.'
        : '';
/** 결과에서 권하는 이름. 답이 갈리면(1위가 3분의 1 이하) 회사가 다른 셋, 공동 1위면 그 이름들, 아니면 하나 */
export function pickList(c: ClueView) {
  const top = ties(c),
    each = c.brands.filter((b, i, a) => a.findIndex((o) => maker(o.name) === maker(b.name)) === i);
  if (top.length > 1 && top[0].hits >= c.tries / 3) return top.slice(0, 3);
  // 1위와 한 번 차이면 우열을 가리지 않고 셋까지 나란히 둔다
  const near = c.brands.filter((b) => b.hits >= top[0].hits - 1);
  if (near.length > 1 && top[0].hits >= c.tries / 3) return near.slice(0, 3);
  // 8~9번뿐이면 하나로 밀지 않고, 그 절반 넘게 나온 이름을 나란히 둔다
  if (top[0].hits < c.tries * 0.4 && top[0].hits >= c.tries / 3) return each.filter((b) => b.hits * 2 > top[0].hits).slice(0, 3);
  return c.brands[0].hits < c.tries / 3 ? (each.length > 1 ? each : c.brands).slice(0, 3) : c.brands.slice(0, 1);
}
/** 공동 1위면 셋까지, 아니면 하나 */
export const topFew = (c: ClueView) => ties(c).slice(0, 3);
/** 덜 흔한 답이 4~5번뿐이면 근거가 얇으니 가장 많이 나온 답을 위에 둔다(solo.ts의 가격 단추 순서도 같다) */
const rareOrder = (b: ClueBrand, rare: string, top: string) => (b.hits < 6 ? top + rare : rare + top);
/** 두 이름을 놓은 순서대로 부르고, 덜 흔한 답이 아래면 까닭을 붙인다 */
const rareLead = (b: ClueBrand, top: string) => (b.hits < 6 ? `${top}과 덜 흔한 이름이에요` : `덜 흔한 이름과 ${top}이에요`);
/** 살 이름 하나와 그 까닭. 배정이 AI 답 없이도 같을 때, AI 답이 실제로 정해 주는 것 */
export function pickHtml(c: ClueView, rare = false): string {
  if (rare) {
    const li = (b: ClueBrand, t: string) =>
      `<li><small>${t}</small><strong${rareGlyph(b.name)}>${nameLink(b)}</strong> ${c.tries}번 중 ${b.hits}번, AI ${b.n}곳</li>`;
    return `<div class="pickone many"><span>${rareLead(c.rare[0], '가장 많이 나온 이름')}</span><ul>${rareOrder(
      c.rare[0],
      li(c.rare[0], '덜 흔한 이름'),
      topFew(c)
        .map((b, i, a) => li(b, a.length > 1 ? '공동 1위' : '가장 많이 나온 이름'))
        .join(''),
    )}</ul></div>`;
  }
  const x = c.duel,
    why = `${c.tries}번 중 ${x.top.hits}번 나왔어요.`;
  // 1위가 24번 중 3분의 1도 안 되면 하나를 밀지 않고 셋을 나란히 둔다
  const three = pickList(c),
    top = ties(c);
  // 공동 1위도 하나를 밀지 않는다
  if (three.length > 1)
    return `<div class="pickone many"><span>${x.top.hits >= c.tries / 3 ? (top.length > 1 ? `공동 1위가 ${top.length}개예요. 하나를 골라 주세요` : three.at(-1)!.hits >= x.top.hits - 1 ? '횟수가 한 번 차이예요. 하나를 골라 주세요' : 'AI마다 답이 조금 달라요. 비교해 보세요') : 'AI마다 답이 달라요. 이 중에서 골라 주세요'}</span><ul>${three.map((b) => `<li><strong${rareGlyph(b.name)}>${nameLink(b)}</strong> ${c.tries}번 중 ${b.hits}번, ${x.top.hits < c.tries / 3 && b.most && b.most[1] > b.hits / 2 ? `그중 ${b.most[1]}번이 ${b.most[0]}` : `AI ${b.n}곳`}</li>`).join('')}</ul></div>`;
  return `<div class="pickone"><span>${x.top.hits < c.tries / 2 ? 'AI마다 답이 조금 다르지만, 가장 많이 나온 이름' : 'AI가 가장 많이 답한 이름'}</span><strong${rareGlyph(x.top.name)}>${nameLink(x.top)}</strong><p>${why} ${rivalLine(c)}</p></div>`;
}
/** pickbox가 값이 높은 명품으로 본 이름. 예산 상한이 20만원 이하면 살 것으로 권하지 않는다(가격 자료가 아니라 우리 판단이라 판정 방법 페이지에 적는다) */
export const LUXE = new Set([
  '티파니',
  '까르띠에',
  'Cartier',
  '반클리프아펠',
  '불가리',
  '구찌',
  'Gucci',
  '에르메스',
  'Hermès',
  '루이비통',
  '루이 비통',
  '샤넬',
  '버버리',
  '디올',
  '프라다',
  '아크네 스튜디오',
  '조니 워커 블루 라벨',
  '로얄 살루트 21년',
  '발렌타인 21년',
  '발렌타인 17년',
  '애플 에어팟 프로 3',
  '삼성 갤럭시 버즈4 프로',
  '소니 WF-1000XM6',
  'Sony WF-1000XM5',
  '보스 QC 울트라 이어버드',
  '바이레도 블랑쉬',
  '톰 포드 토바코 바닐',
  '프레떼',
  '아르테미데',
  '루이스폴센',
  'Flos',
  '레고 에듀케이션 SPIKE 에센셜 세트',
  'Dash',
  '페라가모',
  '브레빌 밤비노 플러스',
  '브레빌 바리스타 익스프레스',
  'Breville Barista Express Impress',
]);
/** 향초, 핸드크림, 인형에서 값이 높은 편으로 본 이름. 예산 상한이 5만원 이하일 때만 뺀다 */
export const DEAR = new Set(['딥티크', '조말론', '바이레도', 'Byredo', '르 라보', '르라보', '커들앤카인드']);
const DEAR_UNDER = 50000;
/** 장난감, 와인잔, 냄비, 의자, 향수에서 값이 더 높은 편으로 본 이름. 예산 상한이 10만원 이하일 때 뺀다 */
export const HIGH = new Set([
  '그림스',
  '그림스 빅레인보우',
  '잘토',
  '템퍼',
  '스타우브 꼬꼬떼',
  '스타우브',
  '르크루제',
  '버미큘라',
  '슌',
  '헬리녹스 체어원',
  '헬리녹스 체어제로',
  '발베니 더블우드 12년',
  '케이머스',
  'LG 틔운 미니',
  '산타마리아노벨라 프리지아',
  '딥티크 플레르 드 뽀',
  '딥티크 탐 다오',
  '조 말론 우드 세이지 앤 씨 솔트',
  '조 말론 라임 바질 앤 만다린',
  '조 말론 미르 앤 통카',
]);
const HIGH_UNDER = 100000;
export const LUXE_UNDER = 200000;
/** AI마다 가장 자주 답한 이름이 무엇이었는지 한 줄로. 한 번씩만 답한 AI는 세지 않고, 횟수가 같으면 전체에서 더 많이 나온 쪽으로 센다 */
export function splitLine(c: ClueView, out: string[] = []): string {
  const by = new Map<string, string[]>();
  for (const [ai, names] of c.perAi) {
    // 한 AI 안에서 횟수가 같으면, 위에서 견준 두 이름 가운데 있는 쪽으로 센다(한 화면의 두 문장이 어긋나지 않게)
    const left = names.filter(([n]) => !out.includes(n)),
      top = left.find(([n, h]) => h === left[0][1] && (n === c.duel.top.name || n === c.duel.rival?.name)) ?? left[0];
    if (top) by.set(top[0], [...(by.get(top[0]) ?? []), ai]);
  }
  const rows = [...by].sort((a, b) => b[1].length - a[1].length),
    all = c.perAi.length,
    rest = all - rows.slice(0, 3).reduce((s, r) => s + r[1].length, 0);
  if (!rows.length) return '';
  const lead = out.length ? '예산에 맞는 이름 중 AI별 1위:' : 'AI별 1위:';
  if (rows[0][1].length === all) return `${lead} ${all}곳 모두 <b>${escHtml(rows[0][0])}</b>.`;
  return `${lead} ${rows
    .slice(0, 3)
    .map(([n, ai]) => `<b>${escHtml(n)}</b> ${ai.length}곳${ai.length === 1 ? `(${ai[0]})` : ''}`)
    .join(', ')}.${rest > 0 ? ` 나머지 ${rest}곳은 다른 이름이에요.` : ''}`;
}
/** AI 한 곳에만 물었다면 권한 이름과 다른 답을 먼저 들었을 AI 수. 그 AI에서 권한 이름이 가장 잦은 답과 같은 횟수면 같은 답으로 본다 */
export function soloAsk(c: ClueView, picks: string[], out: string[] = []): { ai: number; other: number; who: string[] } {
  const rows = c.perAi.map(([ai, names]) => [ai, names.filter(([n]) => !out.includes(n))] as const).filter(([, n]) => n.length),
    others = rows.filter(([, n]) => !n.some(([x, h]) => h === n[0][1] && picks.includes(x)));
  return { ai: rows.length, other: others.length, who: others.map(([ai, n]) => `${ai}: ${n[0][0]}`) };
}
/** 예산 상한이 낮은 순서대로, 그 상한에서 권하지 않을 이름과 대신 권할 이름. 상한이 낮을수록 더 많이 뺀다 */
export function lowPick(c: ClueView) {
  // 많이 나온 이름을 다 빼고 나면 덜 흔한 이름에서 채운다
  const pool = [...c.brands, ...c.rare.filter((r) => !c.brands.some((b) => b.name === r.name))],
    shown = [...pickList(c), ...c.rare, ...c.brands.slice(0, 3)],
    li = (b: ClueBrand) =>
      `<li><strong${rareGlyph(b.name)}>${nameLink(b)}</strong> ${c.tries}번 중 ${b.hits}번, AI ${b.n}곳</li>`;
  const tiers = [
    { under: DEAR_UNDER, sets: [DEAR, HIGH, LUXE] },
    { under: HIGH_UNDER, sets: [HIGH, LUXE] },
    { under: LUXE_UNDER, sets: [LUXE] },
  ].flatMap(({ under, sets }) => {
    const dear = (b: ClueBrand) => sets.some((s) => s.has(b.name)),
      out = pool.filter(dear),
      // AI별 목록에는 위 두 목록에 없는 이름도 있어 따로 거른다
      outAll = c.perAi.flatMap(([, names]) => names.map(([n]) => n)).filter((n) => sets.some((s) => s.has(n))),
      rest = pool.filter((b) => !dear(b)).filter((b, i, all) => all.findIndex((o) => maker(o.name) === maker(b.name)) === i),
      three = rest.filter((b) => b.hits * 2 >= rest[0].hits).slice(0, 3); // 첫 이름의 절반도 안 나온 이름은 나란히 권하지 않는다
    if (!three.length || !shown.some(dear)) return [];
    // 비싼 이름을 빼도 예산 안에 덜 흔한 답이 남아 있으면 그대로 보인다
    // 맥켈란 12년은 10만원 안에서 사기 어려워 보여 덜 흔한 답으로 앞세우지 않는다
    const rare = c.rare.filter(
        (b) =>
          !dear(b) &&
          !(under <= HIGH_UNDER && b.name.startsWith('맥켈란')) &&
          b.hits * 2 <= three[0].hits &&
          maker(b.name) !== maker(three[0].name),
      ),
      cut = out
        .slice(0, 3)
        .map((b) => escHtml(b.name))
        .join(', ');
    return [
      {
        under,
        out: out.map((b) => b.name),
        picks: three.map((b) => b.name),
        next: rest.filter((b) => !three.includes(b) && b.hits * 3 >= rest[0].hits).slice(0, 2),
        hits: three[0].hits,
        clear: clearOf(three[0].hits / c.tries, three[0].n), // 예산에 맞는 이름만 놓고 본 또렷함
        least: three.at(-1)!.hits,
        rare,
        rareHtml: rare.length
          ? `<div class="pickone many"><span>${cut}처럼 비싼 이름은 뺐어요. ${rareLead(rare[0], '가장 많이 나온 이름')}</span><ul>${rareOrder(rare[0], li(rare[0]).replace('<li>', '<li><small>덜 흔한 이름</small>'), li(three[0]).replace('<li>', '<li><small>예산 안에서 가장 많이 나온 이름</small>'))}</ul></div>`
          : '',
        solo: soloAsk(
          c,
          three.map((b) => b.name),
          outAll,
        ),
        ai:
          Math.round(
            pool
              .filter((b) => !dear(b))
              .slice(0, 3)
              .reduce((s, b) => s + b.hits, 0) / 4,
          ) - splitCut(three[0].hits, c.tries),
        split: splitLine(c, outAll),
        html: `<div class="pickone many"><span>${cut}처럼 비싼 이름은 뺐어요${three[0].hits * 2 < c.tries ? `. 남은 이름은 ${clearOf(three[0].hits / c.tries, three[0].n)}` : ''}</span><ul>${three.map(li).join('')}</ul></div>`,
      },
    ];
  });
  // 위 단계와 빼는 이름이 같으면 하나로 합친다
  const low = tiers.filter((t, i) => tiers[i + 1]?.out.join() !== t.out.join());
  return low.length ? low : undefined;
}
/** 이 브랜드가 답으로 나온 단서들(품목 안에서) */
export function cluesWith(slug: string, views: ClueView[], file = 'data/clue_cells.json') {
  const all = JSON.parse(readFileSync(file, 'utf8')) as Record<string, Cells>;
  return views
    .map((c) => {
      const raw = all[c.q].brands.find((b) => b.slug === slug);
      // 표기가 다른 이름을 합쳐 센 단서 화면과 같은 횟수를 쓴다
      const same = raw && [...c.brands, ...c.rare].find((b) => b.slug === slug || b.name === clean(raw.name));
      return { c, hits: same?.hits ?? Object.values(raw?.by ?? {}).reduce((a, v) => a + v, 0) };
    })
    .filter((x) => x.hits)
    .sort((a, b) => b.hits - a.hits);
}
/** 나누기에 쓰는 "AI 답이 모이는 정도"(0~18): 위 3개가 답에 나온 횟수의 합 ÷ 4 */
/** 브랜드 이름만으로 검색하면 다른 물건이 섞이므로(경동나비엔 → 보일러) 품목 말을 붙인다. */
const SHOP: Record<string, string> = {
  'c-neck': '마사지기',
  'c-calf': '마사지기',
  'c-sleep': '토퍼',
  'c-light': '안대',
  'c-hot': '여름 이불',
  'c-tea': '선물세트',
  'c-herb': '허브차',
  'c-coffee': '드립백',
  'c-quilt': '구스 이불',
  'c-chair': '의자',
  'c-bag': '크로스백',
  'c-skin': '크림',
  'c-scent': '향수',
  ...MORE_SHOP,
};
export const shopWord = (c: ClueDef) => SHOP[c.key] ?? c.label;

/** AI 답이 얼마나 모였는지: 1위가 24번 중 절반 이상이면 또렷, 3분의 1 미만이면 갈림 */
export const clearOf = (h: number, ais = 6) => {
  // 여섯 곳 가운데 절반만 꼽은 이름은 횟수가 많아도 또렷하다고 하지 않는다
  if (ais <= 3 && h >= 1 / 2) return 'AI 답이 조금 비슷해요';
  return h >= 3 / 4
    ? 'AI 답이 거의 같아요'
    : h >= 1 / 2
      ? 'AI 답이 비슷한 편이에요'
      : h < 1 / 3
        ? 'AI마다 답이 달라요'
        : 'AI 답이 조금 비슷해요';
};
export const clarity = (c: ClueView) => clearOf(c.brands[0].hits / c.tries, c.brands[0].n);
/** 가장 많이 나온 이름. 횟수가 같으면 1위라고 하지 않고 모두 함께 적는다 */
export const ties = (c: ClueView) => c.brands.filter((b) => b.hits === c.brands[0].hits);
export const topLine = (c: ClueView) => {
  const t = ties(c);
  return t.length > 1 ? `공동 1위 ${t.map((b) => b.name).join(', ')}` : `1위 ${t[0].name}`;
};
export const clueStrength = (c: ClueView) => Math.round(c.brands.slice(0, 3).reduce((s, b) => s + b.hits, 0) / 4);
/** 1위가 세 번 중 한 번도 안 나온 선물("갈려요")은 무엇을 살지 또렷하지 않아, 나눌 때 누른 순서 두 칸만큼 뒤로 미룬다(0035) */
export const SPLIT_STEP = 8;
export const splitCut = (hits: number, tries: number) => (hits < tries / 3 ? SPLIT_STEP : 0);
export const clueScore = (c: ClueView) => clueStrength(c) - splitCut(c.brands[0].hits, c.tries);
