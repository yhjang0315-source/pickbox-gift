import type { CategoryConsensus } from '../genrank/consensus';

// pickbox가 다루는 부모님 선물 품목. 가격대는 pickbox가 정한 대략적인 선물용 가격대(원)이며
// GenRank 데이터가 아니다. 참고용으로만 쓰고 화면에 "대략"이라고 밝힌다.
export interface GiftDef {
  key: string;
  label: string;
  min: number;
  max: number;
}
export const GIFTS: GiftDef[] = [
  { key: 'products-health-vitamins', label: '영양제', min: 30000, max: 150000 },
  { key: 'products-food-tea', label: '차 선물세트', min: 20000, max: 80000 },
  { key: 'products-food-coffee', label: '커피 원두·선물세트', min: 20000, max: 60000 },
  { key: 'products-health-massage', label: '안마기·마사지기', min: 50000, max: 500000 },
  { key: 'products-health-monitors', label: '혈압계·체온계 등 건강 측정기', min: 40000, max: 200000 },
  { key: 'products-health-sleep', label: '수면용품', min: 30000, max: 200000 },
  { key: 'products-home-bedding', label: '침구·타월', min: 30000, max: 300000 },
  { key: 'products-food-wine', label: '와인', min: 20000, max: 150000 },
  { key: 'products-food-makgeolli', label: '전통주', min: 20000, max: 100000 },
  { key: 'products-beauty-skincare', label: '스킨케어', min: 30000, max: 200000 },
  { key: 'products-beauty-fragrance', label: '향수', min: 50000, max: 300000 },
  { key: 'products-fashion-bags', label: '가방·지갑', min: 50000, max: 1000000 },
  { key: 'products-fashion-watches', label: '시계', min: 100000, max: 1000000 },
  { key: 'products-sports-camping', label: '등산·캠핑용품', min: 50000, max: 400000 },
  { key: 'products-home-appliances-small', label: '소형 주방가전', min: 50000, max: 400000 },
  { key: 'products-home-air', label: '공기청정기·온수매트', min: 100000, max: 600000 },
];

/** 친구·부부·동료, 아이 쪽 품목. 브랜드마다 따로 페이지를 만들지는 않고 이름은 GenRank로 바로 잇는다 */
export const MORE_GIFTS: (GiftDef & { aud: 'friend' | 'kid' })[] = [
  ...(
    [
      ['home-paper', '휴지·미용티슈', 10000, 50000],
      ['home-lighting', '조명', 20000, 800000],
      ['home-decor', '집 꾸미는 소품', 20000, 400000],
      ['home-garden', '식물 키우기', 20000, 300000],
      ['home-vacuums', '청소기', 100000, 1500000],
      ['home-tableware', '그릇·잔·텀블러', 20000, 300000],
      ['home-cookware', '냄비·프라이팬·칼', 30000, 500000],
      ['home-coffee-machines', '커피머신', 80000, 1200000],
      ['food-spirits', '위스키', 30000, 400000],
      ['food-chocolate', '초콜릿', 10000, 80000],
      ['beauty-bath', '핸드크림·바디용품', 10000, 80000],
      ['electronics-audio', '이어폰·헤드폰', 50000, 400000],
      ['electronics-speakers', '턴테이블·스피커', 50000, 500000],
      ['electronics-ereaders', '전자책 리더기', 100000, 300000],
      ['electronics-printers', '포토 프린터·프린터', 80000, 250000],
      ['office-pens', '펜·만년필', 10000, 200000],
      ['fashion-jewelry', '주얼리', 50000, 1000000],
      ['fashion-accessories', '머플러·스카프', 30000, 700000],
    ] as const
  ).map(([k, label, min, max]) => ({ key: `products-${k}`, label, min, max, aud: 'friend' as const })),
  ...(
    [
      ['baby-clothing', '아기 옷·아동복', 15000, 200000],
      ['baby-care', '아기 로션·목욕용품', 10000, 60000],
      ['baby-toys', '장난감', 10000, 250000],
      ['baby-dolls', '인형·피규어', 15000, 90000],
      ['baby-educational-toys', '자석 블록·코딩 완구', 30000, 300000],
      ['baby-boardgames', '보드게임', 10000, 70000],
      ['electronics-gaming', '게임기', 200000, 800000],
      ['office-desk', '책상 용품', 10000, 60000],
    ] as const
  ).map(([k, label, min, max]) => ({ key: `products-${k}`, label, min, max, aud: 'kid' as const })),
];

// 브랜드가 아닌 잡음 행
// 브랜드가 아닌 인증마크·기관·가게 이름과, 같은 브랜드의 다른 표기는 화면에서 뺀다(GenRank 원본에는 그대로 있음)
export const NOT_BRANDS = new Set([
  'USP Verified Mark',
  'NSF 인증',
  'NSF Certified for Sport',
  'NSF International',
  '식품안전나라',
  '식품의약품안전처',
  'KGC인삼공사 정관장',
  'NSF (인증 기관)',
  'ConsumerLab',
  '당근',
  '카카오톡 선물하기',
  'CU',
]);

// GenRank가 영문으로 돌려주는 이름을 화면에서 한국어로 보여 준다(링크는 GenRank 원래 slug 그대로).
export const KO_NAME: Record<string, string> = {
  '포레몽 온수매트 브랜드': '포레몽',
  '더 조선호텔 침구 브랜드': '더 조선호텔',
  '헬리녹스 체어원 (re)': '헬리녹스 체어원 리',
  '위닉스 뽀송 제습기 제품군': '위닉스 뽀송 제습기',
  'illy Classico coffee product': '일리 클라시코',
  'Brazil Cerrado coffee bean': '브라질 세하도 원두',
  '분자 (최자 복분자주)': '최자 복분자주',
  '홍연 (복분자주)': '홍연 복분자주',
  Osulloc: '오설록',
  Twinings: '트와이닝',
  'Fortnum & Mason': '포트넘 앤 메이슨',
  '트래디셔널 메디시널스': 'Traditional Medicinals(허브차)',
  'Dexcom G7': '덱스콤 G7',
  Aestura: '에스트라',
  'Dr.G': '닥터지',
  'Byredo Blanche': '바이레도 블랑쉬',
  'Bleu de Chanel': '블루 드 샤넬',
  'Maison Margiela - By the Fireplace': '메종 마르지엘라 바이 더 파이어플레이스',
  Sauvage: '디올 소바쥬',
  '조 말론 (Jo Malone) Wood Sage & Sea Salt': '조 말론 우드 세이지 앤 씨 솔트',
  Longchamp: '롱샴',
  Gucci: '구찌',
  Longines: '론진',
  'Patek Philippe': '파텍 필립',
  Hilleberg: '힐레베르그',
  'Samsung Electronics': '삼성전자',
  Godiva: '고디바',
  '3M Goodnight Earplugs': '3M 굿나잇 귀마개',
  'Chanel Chance Eau Tendre': '샤넬 샹스 오 땅드르',
  'Lindt Excellence 85%': '린트 엑설런스 85%',
  'Jo Malone Myrrh & Tonka': '조 말론 미르 앤 통카',
  'La Maison du Chocolat': '라 메종 뒤 쇼콜라',
  Neuhaus: '노이하우스',
  Frette: '프레떼',
  "Arc'teryx": '아크테릭스',
  'Black Diamond': '블랙다이아몬드',
  Patagonia: '파타고니아',
  Osprey: '오스프리',
  Salomon: '살로몬',
  'Tom Ford Tobacco Vanille': '톰 포드 토바코 바닐',
  'Jo Malone - Myrrh & Tonka': '조 말론 미르 앤 통카',
  '조 말론 우드 세이지 & 씨 솔트': '조 말론 우드 세이지 앤 씨 솔트',
  '동서식품 (카누/맥심)': '동서식품(카누·맥심)',
};

// 같은 브랜드인데 AI마다 다르게 적은 이름
export const ALIAS: Record<string, string> = {
  삼성: '삼성전자',
  'KGC인삼공사 정관장': '정관장',
  'Tempur-Pedic': '템퍼',
  'Bacha Coffee': '바샤커피',
  Centellian24: '센텔리안24',
};

export interface GiftBrand {
  name: string;
  slug: string;
  picked: number;
}
// 선물로 어울리지 않는 의료용 제품(연속혈당측정기)은 품목 페이지와 선물방에서 뺀다(질문 페이지의 AI 답 원문에는 남는다).
export const GIFT_SKIP: Record<string, Set<string>> = {
  'products-health-monitors': new Set(['Dexcom G7', '프리스타일 리브레 2', '케어센스 에어']),
};

/** 게이밍 품목에서 선물로 볼 게임기만 남긴다(그래픽카드, CPU, 모니터는 뺀다) */
export const ONLY_CONSOLE = /스위치|플레이스테이션|Xbox|Steam Deck|ROG Ally|Legion Go|Claw/;

export interface GiftView extends GiftDef {
  models: number;
  top: GiftBrand[];
  hidden: GiftBrand[];
}

/** AI 절반 이상이 꼽은 브랜드 3개(top), 1~2곳만 꼽은 브랜드 2개(hidden). */
export function buildGifts(cats: CategoryConsensus[], list: GiftDef[] = GIFTS): GiftView[] {
  return list.map((g) => {
    const c = cats.find((x) => x.key === g.key);
    if (!c) throw new Error(`gift category missing: ${g.key}`);
    const n = c.models.length;
    const by = c.brands
      .filter((b) => !NOT_BRANDS.has(b.name))
      .sort((a, b) => b.pickedCount - a.pickedCount || a.categoryRank - b.categoryRank);
    const brand = (b: (typeof by)[number]): GiftBrand => ({
      name: KO_NAME[b.name] ?? (b.name.replace(/\s*\([^)]*\)\s*/g, ' ').trim() || b.name),
      slug: b.slug,
      picked: b.pickedCount,
    });
    const top = by
      .filter((b) => b.pickedCount >= Math.ceil(n / 2))
      .slice(0, 3)
      .map(brand);
    const hidden = by
      .filter((b) => b.pickedCount >= 1 && b.pickedCount <= 2)
      .slice(0, 2)
      .map(brand);
    return { ...g, models: n, top, hidden };
  });
}

/** 예산 [lo, hi]와 품목 가격대가 겹치면 고를 수 있다. hi가 null이면 상한 없음. */
export function fitsBudget(g: GiftDef, lo: number, hi: number | null): boolean {
  return g.max >= lo && (hi === null || g.min <= hi);
}

export function priceLabel(g: GiftDef): string {
  const w = (v: number) => (v >= 10000 ? `${v / 10000}만` : `${v}`);
  return `보통 ${w(g.min)}~${w(g.max)}원`;
}
