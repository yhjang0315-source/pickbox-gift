import { commonBrands } from './questions';
import type { LoadedCategory } from './load';

// "부모님에게서 눈치챈 것" 하나가 GenRank가 AI에게 물은 질문 하나로 이어진다.
// 병이나 진단처럼 민감한 단서는 넣지 않는다. 가격대는 pickbox가 정한 대략값이며 GenRank 데이터가 아니다.
export type ClueGroup = '몸과 잠' | '입맛' | '집안일' | '나들이와 취향';
export interface ClueDef { key: string; group: ClueGroup; text: string; label: string; cat: string; q: string; min: number; max: number }
export interface ClueView extends ClueDef { question: string; answered: number; brands: { name: string; slug: string; n: number }[] }

export const CLUES: ClueDef[] = [
  { key: 'c-neck', group: '몸과 잠', text: '목·어깨를 자주 주무르신다', label: '목·어깨 마사지기', cat: 'products-health-massage', q: 'health-massage-best-neck-shoulder', min: 50000, max: 200000 },
  { key: 'c-calf', group: '몸과 잠', text: '저녁이면 종아리를 두드리신다', label: '종아리 마사지기', cat: 'products-health-massage', q: 'health-massage-best-leg-massager', min: 50000, max: 300000 },
  { key: 'c-sleep', group: '몸과 잠', text: '아침마다 잘 못 잤다고 하신다', label: '수면용품', cat: 'products-health-sleep', q: 'sleep-product-brands-better-sleep', min: 30000, max: 200000 },
  { key: 'c-light', group: '몸과 잠', text: '작은 불빛에도 잠을 깨신다', label: '수면 안대', cat: 'products-health-sleep', q: 'health-sleep-best-eye-mask', min: 10000, max: 40000 },
  { key: 'c-pillow', group: '몸과 잠', text: '베개를 자꾸 고쳐 베신다', label: '경추 베개', cat: 'products-health-sleep', q: 'health-sleep-best-pillow', min: 30000, max: 150000 },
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
  { key: 'c-garbage', group: '집안일', text: '음식물 쓰레기 버리러 나가기 싫어하신다', label: '음식물처리기', cat: 'products-home-appliances-small', q: 'home-appliances-small-best-food-disposer', min: 200000, max: 800000 },
  { key: 'c-damp', group: '집안일', text: '장마철 빨래 냄새를 신경 쓰신다', label: '제습기', cat: 'products-home-air', q: 'home-air-best-humidity', min: 200000, max: 600000 },
  { key: 'c-dust', group: '집안일', text: '닦아도 먼지가 또 보인다고 하신다', label: '공기청정기', cat: 'products-home-air', q: 'home-air-best-large-space', min: 200000, max: 800000 },
  { key: 'c-hike', group: '나들이와 취향', text: '주말이면 산에 가신다', label: '등산화', cat: 'products-sports-camping', q: 'sports-camping-best-general-4', min: 100000, max: 300000 },
  { key: 'c-bag', group: '나들이와 취향', text: '가벼운 가방만 들고 다니신다', label: '미니 크로스백', cat: 'products-fashion-bags', q: 'fashion-bags-best-cross-bags', min: 30000, max: 150000 },
  { key: 'c-skin', group: '나들이와 취향', text: '거울 보며 주름 얘기를 하신다', label: '주름 관리 화장품', cat: 'products-beauty-skincare', q: 'beauty-skincare-best-general-6', min: 30000, max: 200000 },
  { key: 'c-scent', group: '나들이와 취향', text: '은은한 비누 향을 좋아하신다', label: '비누 향 향수', cat: 'products-beauty-fragrance', q: 'beauty-fragrance-best-scent-family', min: 50000, max: 300000 },
];
export const CLUE_GROUPS: ClueGroup[] = ['몸과 잠', '입맛', '집안일', '나들이와 취향'];

/** 단서마다 연결된 질문과, 그 질문에 AI 두 곳 이상이 함께 답한 것(최대 4개)을 붙인다. */
export function buildClues(cats: LoadedCategory[]): ClueView[] {
  return CLUES.map((c) => {
    const q = cats.find((x) => x.consensus.key === c.cat)?.questions.find((x) => x.slug === c.q);
    if (!q) throw new Error(`clue question missing: ${c.key} ${c.q}`);
    const brands = commonBrands(q).slice(0, 4).map((b) => ({ ...b, name: b.name.replace(/\s*\([^)]*\)\s*/g, ' ').trim() || b.name }));
    return { ...c, question: q.text, answered: q.answers.filter((a) => a.status === 'ok').length, brands };
  });
}
/** 나누기에서 단서가 모자랄 때 쓰는 "AI 답이 모이는 정도": 위 3개를 답한 AI 수의 합 */
export const clueStrength = (c: ClueView) => c.brands.slice(0, 3).reduce((s, b) => s + b.n, 0);
export const clueForQuestion = (cat: string, slug: string) => CLUES.find((c) => c.cat === cat && c.q === slug);
