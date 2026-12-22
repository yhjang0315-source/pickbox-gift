import { existsSync, readFileSync } from 'node:fs';
import { ALIAS, KO_NAME } from './gifts';
import type { LoadedCategory } from './load';

// "부모님에게서 눈치챈 것" 하나가 GenRank가 AI에게 물은 질문 하나로 이어진다.
// 병이나 진단처럼 민감한 단서는 넣지 않는다. 가격대는 pickbox가 정한 대략값이며 GenRank 데이터가 아니다.
export type ClueGroup = '몸과 잠' | '입맛' | '집안일' | '나들이와 취향';
export interface ClueDef { key: string; group: ClueGroup; text: string; label: string; cat: string; q: string; min: number; max: number }
/** n: 4주 동안 한 번이라도 답에 넣은 AI 수, hits: 전체 물은 횟수(tries) 중 답에 나온 횟수 */
export interface ClueBrand { name: string; slug: string; n: number; hits: number }
export interface ClueView extends ClueDef { question: string; tries: number; from: string; to: string; brands: ClueBrand[] }

export const CLUES: ClueDef[] = [
  { key: 'c-neck', group: '몸과 잠', text: '목·어깨를 자주 주무르신다', label: '목·어깨 마사지기', cat: 'products-health-massage', q: 'health-massage-best-neck-shoulder', min: 50000, max: 200000 },
  { key: 'c-calf', group: '몸과 잠', text: '저녁이면 종아리를 두드리신다', label: '종아리 마사지기', cat: 'products-health-massage', q: 'health-massage-best-leg-massager', min: 50000, max: 300000 },
  { key: 'c-sleep', group: '몸과 잠', text: '아침마다 잘 못 잤다고 하신다', label: '토퍼·기능성 베개', cat: 'products-health-sleep', q: 'sleep-product-brands-better-sleep', min: 50000, max: 300000 },
  { key: 'c-light', group: '몸과 잠', text: '작은 불빛에도 잠을 깨신다', label: '수면 안대', cat: 'products-health-sleep', q: 'health-sleep-best-eye-mask', min: 10000, max: 40000 },
  { key: 'c-pillow', group: '몸과 잠', text: '베개를 자꾸 고쳐 베신다', label: '베개', cat: 'products-home-bedding', q: 'home-bedding-best-pillow', min: 30000, max: 150000 },
  { key: 'c-warm', group: '몸과 잠', text: '겨울이면 이불 속부터 찾으신다', label: '온수매트', cat: 'products-home-air', q: 'home-air-best-heating', min: 100000, max: 400000 },
  { key: 'c-hot', group: '몸과 잠', text: '여름밤에 더워서 뒤척이신다', label: '시원한 침구', cat: 'products-home-bedding', q: 'bedding-brands-hot-sleepers-ko', min: 50000, max: 200000 },
  { key: 'c-tea', group: '입맛', text: '손님이 오면 차부터 내신다', label: '차 선물세트', cat: 'products-food-tea', q: 'food-tea-best-gift-set', min: 20000, max: 80000 },
  { key: 'c-herb', group: '입맛', text: '밥 먹고 나면 따뜻한 차를 찾으신다', label: '허브티', cat: 'products-food-tea', q: 'food-tea-best-herbal-tea', min: 10000, max: 40000 },
  { key: 'c-coffee', group: '입맛', text: '하루도 커피를 안 거르신다', label: '드립백 커피', cat: 'products-food-coffee', q: 'food-coffee-best-drip-bag', min: 20000, max: 50000 },
  { key: 'c-wine', group: '입맛', text: '기분 좋은 날엔 와인을 따신다', label: '와인', cat: 'products-food-wine', q: 'food-wine-best-wine-gift', min: 30000, max: 100000 },
  { key: 'c-makgeolli', group: '입맛', text: '비 오는 날엔 막걸리를 찾으신다', label: '막걸리', cat: 'products-food-makgeolli', q: 'food-makgeolli-best-general', min: 20000, max: 50000 },
  { key: 'c-ginseng', group: '입맛', text: '홍삼이 떨어지면 서운해하신다', label: '홍삼', cat: 'products-health-vitamins', q: 'health-vitamins-best-red-ginseng', min: 50000, max: 200000 },
  { key: 'c-vitamin', group: '입맛', text: '영양제를 이것저것 챙겨 드신다', label: '영양제', cat: 'products-health-vitamins', q: 'supplement-brands-older-adults-ko', min: 30000, max: 150000 },
  { key: 'c-quilt', group: '집안일', text: '오래된 이불을 아직도 덮으신다', label: '구스 이불', cat: 'products-home-bedding', q: 'home-bedding-best-goose-down', min: 100000, max: 500000 },
  { key: 'c-fruit', group: '집안일', text: '과일을 사 두고 깎기 귀찮아하신다', label: '착즙기', cat: 'products-home-appliances-small', q: 'home-appliances-small-best-juicer', min: 100000, max: 500000 },
  { key: 'c-fry', group: '집안일', text: '튀김은 좋은데 기름이 싫다고 하신다', label: '에어프라이어', cat: 'products-home-appliances-small', q: 'home-appliances-small-best-air-fryer', min: 80000, max: 300000 },
  { key: 'c-damp', group: '집안일', text: '장마철 빨래 냄새를 신경 쓰신다', label: '제습기', cat: 'products-home-air', q: 'home-air-best-humidity', min: 200000, max: 600000 },
  { key: 'c-dust', group: '집안일', text: '닦아도 먼지가 또 보인다고 하신다', label: '공기청정기', cat: 'products-home-air', q: 'home-air-best-large-space', min: 200000, max: 800000 },
  { key: 'c-hike', group: '나들이와 취향', text: '주말이면 산에 가신다', label: '등산화', cat: 'products-sports-camping', q: 'sports-camping-best-general-4', min: 100000, max: 300000 },
  { key: 'c-chair', group: '나들이와 취향', text: '나들이 가면 앉을 자리부터 찾으신다', label: '가벼운 접이식 의자', cat: 'products-sports-camping', q: 'sports-camping-best-general-2', min: 50000, max: 200000 },
  { key: 'c-bag', group: '나들이와 취향', text: '여행 갈 때 작은 가방만 메고 나서신다', label: '미니 크로스백', cat: 'products-fashion-bags', q: 'fashion-bags-best-cross-bags', min: 30000, max: 150000 },
  { key: 'c-skin', group: '나들이와 취향', text: '거울 보며 주름 얘기를 하신다', label: '주름 관리 화장품', cat: 'products-beauty-skincare', q: 'beauty-skincare-best-general-6', min: 30000, max: 200000 },
  { key: 'c-scent', group: '나들이와 취향', text: '은은한 비누 향을 좋아하신다', label: '비누 향 향수', cat: 'products-beauty-fragrance', q: 'beauty-fragrance-best-scent-family', min: 50000, max: 300000 },
];
export const CLUE_GROUPS: ClueGroup[] = ['몸과 잠', '입맛', '집안일', '나들이와 취향'];

/** 언제 드리는 선물인지. md는 해마다 같은 날(월-일), 설과 추석은 음력이라 해마다 표로 둔다. */
export const OCCASIONS = [
  { key: 'seollal', name: '설날', tag: 'holiday', dates: ['2027-02-07', '2028-01-27', '2029-02-13', '2030-02-03'] },
  { key: 'parents', name: '어버이날', md: '05-08' },
  { key: 'chuseok', name: '추석', tag: 'holiday', dates: ['2027-09-15', '2028-10-03', '2029-09-22', '2030-09-12'] },
  { key: 'xmas', name: '크리스마스', tag: 'party', md: '12-25' },
  { key: 'newyear', name: '새해', md: '01-01' },
  { key: 'birthday', name: '생신' },
  { key: 'jubilee', name: '환갑·칠순', tag: 'party' },
] as const;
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
};
/** 같은 단서라도 때가 맞으면 GenRank의 다른 질문으로 바꿔 답을 보여 준다. */
export type VariantTag = 'holiday' | 'party';
export const VARIANTS: { key: string; tag: VariantTag; label: string; cat: string; q: string; min: number; max: number; shop: string }[] = [
  { key: 'c-makgeolli', tag: 'holiday', label: '전통주 선물세트', cat: 'products-food-makgeolli', q: 'food-makgeolli-best-general-4', min: 30000, max: 100000, shop: '전통주 선물세트' },
  { key: 'c-wine', tag: 'party', label: '스파클링 와인', cat: 'products-food-wine', q: 'food-wine-best-sparkling-wine', min: 30000, max: 100000, shop: '와인' },
];

interface Cells { from: string; to: string; trials: Record<string, number>; brands: { slug: string; name: string; by: Record<string, number> }[] }
const clean = (name: string) => { const n = KO_NAME[name] ?? name, t = n.replace(/\s*\([^)]*\)\s*/g, ' ').trim() || n; return ALIAS[t] ?? t; };

/** 단서마다 질문 하나를 AI 6곳에 4주 동안 되풀이해 물은 결과에서, 두 곳 이상이 답한 것을 많이 나온 순으로 4개까지 붙인다. */
export function buildClues(cats: LoadedCategory[], file = 'data/clue_cells.json'): ClueView[] {
  if (!existsSync(file)) throw new Error(`${file} 없음: npm run fetch:clues`);
  const all = JSON.parse(readFileSync(file, 'utf8')) as Record<string, Cells>;
  return CLUES.map((c) => attach(c, cats, all));
}
/** 시기에 맞춰 바꿔 끼울 질문의 답 */
export function buildVariants(cats: LoadedCategory[], file = 'data/clue_cells.json') {
  const all = JSON.parse(readFileSync(file, 'utf8')) as Record<string, Cells>;
  return VARIANTS.map((v) => ({ ...attach({ ...CLUES.find((c) => c.key === v.key)!, ...v }, cats, all), tag: v.tag, shop: v.shop }));
}
function attach(c: ClueDef, cats: LoadedCategory[], all: Record<string, Cells>): ClueView {
    const q = cats.find((x) => x.consensus.key === c.cat)?.questions.find((x) => x.slug === c.q), d = all[c.q];
    if (!q || !d) throw new Error(`clue question missing: ${c.key} ${c.q}`);
    const by = new Map<string, { slug: string; top: number; per: Record<string, number> }>();
    // 이름만 다른 같은 브랜드는 합친다. 한 답에 둘 다 나왔을 수 있어 AI마다 큰 쪽만 센다(부풀리지 않기).
    for (const b of d.brands) {
      const sum = Object.values(b.by).reduce((a, v) => a + v, 0);
      const name = clean(b.name), x = by.get(name) ?? { slug: b.slug, top: 0, per: {} };
      if (sum > x.top) { x.top = sum; x.slug = b.slug; } // 링크는 가장 많이 나온 쪽으로
      for (const [m, v] of Object.entries(b.by)) x.per[m] = Math.max(x.per[m] ?? 0, v);
      by.set(name, x);
    }
    const brands = [...by].map(([name, x]) => ({ name, slug: x.slug, n: Object.keys(x.per).length, hits: Object.values(x.per).reduce((a, v) => a + v, 0) }))
      .sort((a, b) => b.hits - a.hits || b.n - a.n || a.name.localeCompare(b.name, 'ko')).slice(0, 4);
    return { ...c, question: q.text, tries: Object.values(d.trials).reduce((a, v) => a + v, 0), from: d.from, to: d.to, brands };
}
/** 나누기에 쓰는 "AI 답이 모이는 정도"(0~18): 위 3개가 답에 나온 횟수의 합 ÷ 4 */
/** 브랜드 이름만으로 검색하면 다른 물건이 섞이므로(경동나비엔 → 보일러) 품목 말을 붙인다. */
const SHOP: Record<string, string> = { 'c-neck': '마사지기', 'c-calf': '마사지기', 'c-sleep': '토퍼', 'c-light': '안대', 'c-hot': '여름 이불', 'c-tea': '선물세트', 'c-herb': '허브차', 'c-coffee': '드립백', 'c-quilt': '구스 이불', 'c-chair': '의자', 'c-bag': '크로스백', 'c-skin': '크림', 'c-scent': '향수' };
export const shopWord = (c: ClueDef) => SHOP[c.key] ?? c.label;

/** AI 답이 얼마나 모였는지: 1위가 24번 중 절반 이상이면 또렷, 3분의 1 미만이면 갈림 */
export const clarity = (c: ClueView) => { const h = c.brands[0].hits / c.tries; return h >= 3 / 4 ? 'AI 답이 아주 또렷해요' : h >= 1 / 2 ? 'AI 답이 또렷한 편이에요' : h < 1 / 3 ? 'AI 답이 갈려요' : 'AI 답이 어느 정도 모여요'; };
export const clueStrength = (c: ClueView) => Math.round(c.brands.slice(0, 3).reduce((s, b) => s + b.hits, 0) / 4);
