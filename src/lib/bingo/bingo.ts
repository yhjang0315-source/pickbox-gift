import type { CategoryConsensus } from '../genrank/consensus';

// 부모님 세대와 20대가 모두 알 만한 생활 품목 24개. 순서가 곧 빙고판 배치(가운데 칸 제외).
export const BINGO_KEYS = [
  'products-food-coffee', 'products-food-water', 'products-food-instant', 'products-food-dairy', 'products-food-snacks',
  'products-food-beer', 'products-health-vitamins', 'products-food-kimchi', 'products-food-condiments', 'products-electronics-phones',
  'products-food-tea', 'products-health-otc', /* 가운데 */ 'products-health-hangover', 'products-food-frozen',
  'products-electronics-audio', 'products-food-chocolate', 'products-food-softdrinks', 'products-health-massage', 'products-food-makgeolli',
  'products-pets-dog-food', 'products-electronics-tvs', 'products-food-spirits', 'products-health-sleep', 'products-electronics-phone-accessories',
];

// 화면에 보일 이름만 다듬는다(데이터 속 이름은 그대로 둔다).
const DISPLAY: Record<string, string> = {
  '서울우유 브랜드': '서울우유', 'Osulloc': '오설록', 'Häagen-Dazs': '하겐다즈',
  '정관장 (KGC인삼공사 브랜드)': '정관장', 'Apple AirPods Pro 3': '에어팟 프로 3',
  '삼성 갤럭시 S26 울트라': '갤럭시 S26', '조니워커 블랙 라벨': '조니워커 블랙', '제임슨 스탠다드': '제임슨', '복순도가 손막걸리': '복순도가',
  '나랑드 사이다 제로': '나랑드 사이다', 'Godiva': '고디바', 'LG 스탠바이미 2': 'LG 스탠바이미',
};
const SHORT_CAT: Record<string, string> = {
  'products-food-instant': '라면', 'products-food-dairy': '우유', 'products-food-snacks': '과자',
  'products-health-vitamins': '영양제', 'products-food-condiments': '조미료', 'products-electronics-phones': '스마트폰',
  'products-food-tea': '차', 'products-health-otc': '상비약', 'products-health-hangover': '숙취해소제',
  'products-food-frozen': '아이스크림', 'products-electronics-audio': '이어폰', 'products-food-chocolate': '초콜릿',
  'products-food-softdrinks': '탄산음료', 'products-health-massage': '안마기', 'products-food-makgeolli': '막걸리',
  'products-pets-dog-food': '강아지 사료', 'products-electronics-tvs': 'TV', 'products-food-spirits': '위스키',
  'products-health-sleep': '침구', 'products-electronics-phone-accessories': '폰 케이스',
  'products-food-coffee': '커피', 'products-food-water': '생수', 'products-food-beer': '맥주', 'products-food-kimchi': '김치',
};

export interface BingoCell { key: string; cat: string; brand: string; slug: string; picked: number; models: number }

export function buildBingo(cats: CategoryConsensus[]): BingoCell[] {
  return BINGO_KEYS.map((key) => {
    const c = cats.find((x) => x.key === key);
    if (!c) throw new Error(`bingo category missing: ${key}`);
    const top = [...c.brands].sort((a, b) => b.pickedCount - a.pickedCount || a.categoryRank - b.categoryRank)[0];
    return { key, cat: SHORT_CAT[key] ?? c.name, brand: DISPLAY[top.name] ?? top.name, slug: top.slug, picked: top.pickedCount, models: c.models.length };
  });
}

export const LINES: number[][] = (() => {
  const l: number[][] = [];
  for (let i = 0; i < 5; i++) { l.push([0, 1, 2, 3, 4].map((j) => i * 5 + j)); l.push([0, 1, 2, 3, 4].map((j) => j * 5 + i)); }
  l.push([0, 6, 12, 18, 24], [4, 8, 12, 16, 20]);
  return l;
})();
