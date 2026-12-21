import type { CategoryConsensus } from './consensus';

// pickbox가 다루는 부모님 선물 품목. 가격대는 pickbox가 정한 대략적인 선물용 가격대(원)이며
// GenRank 데이터가 아니다. 예산 거르기에만 쓰고 화면에 "대략"이라고 밝힌다.
export interface GiftDef { key: string; label: string; min: number; max: number }
export const GIFTS: GiftDef[] = [
  { key: 'products-health-vitamins', label: '영양제', min: 30000, max: 150000 },
  { key: 'products-food-tea', label: '차 선물세트', min: 20000, max: 80000 },
  { key: 'products-food-coffee', label: '커피 원두·선물세트', min: 20000, max: 60000 },
  { key: 'products-health-massage', label: '안마기·마사지기', min: 50000, max: 500000 },
  { key: 'products-health-monitors', label: '혈압계·건강측정기', min: 40000, max: 200000 },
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
  { key: 'products-home-air', label: '공기청정기', min: 100000, max: 600000 },
];

// 브랜드가 아닌 잡음 행
const NOT_BRANDS = new Set(['USP Verified Mark']);

export interface GiftBrand { name: string; slug: string; picked: number }
export interface GiftView extends GiftDef { models: number; top: GiftBrand[]; hidden: GiftBrand[] }

/** AI 절반 이상이 꼽은 브랜드 3개(top), 1~2곳만 꼽은 브랜드 2개(hidden). */
export function buildGifts(cats: CategoryConsensus[]): GiftView[] {
  return GIFTS.map((g) => {
    const c = cats.find((x) => x.key === g.key);
    if (!c) throw new Error(`gift category missing: ${g.key}`);
    const n = c.models.length;
    const by = c.brands.filter((b) => !NOT_BRANDS.has(b.name)).sort((a, b) => b.pickedCount - a.pickedCount || a.categoryRank - b.categoryRank);
    const brand = (b: (typeof by)[number]): GiftBrand => ({ name: b.name.replace(/\s*\([^)]*\)\s*/g, ' ').trim() || b.name, slug: b.slug, picked: b.pickedCount });
    const top = by.filter((b) => b.pickedCount >= Math.ceil(n / 2)).slice(0, 3).map(brand);
    const hidden = by.filter((b) => b.pickedCount >= 1 && b.pickedCount <= 2).slice(0, 2).map(brand);
    return { ...g, models: n, top, hidden };
  });
}

/** 예산 [lo, hi]와 품목 가격대가 겹치면 고를 수 있다. hi가 null이면 상한 없음. */
export function fitsBudget(g: GiftDef, lo: number, hi: number | null): boolean {
  return g.max >= lo && (hi === null || g.min <= hi);
}

export function priceLabel(g: GiftDef): string {
  const w = (v: number) => (v >= 10000 ? `${v / 10000}만` : `${v}`);
  return `대략 ${w(g.min)}~${w(g.max)}원`;
}
