export interface Category {
  key: string;
  name_ko: string;
  level: number;
  parent_key: string | null;
  questions: number;
  brands: number;
}

export const TARGET_PARENTS = ['products-electronics', 'products-food', 'products-pets', 'products-health'];

// pickbox 선물 품목 중 위 분류 밖에 있는 것
export const EXTRA_KEYS = [
  'products-home-bedding', 'products-beauty-skincare', 'products-beauty-fragrance', 'products-fashion-bags',
  'products-fashion-watches', 'products-sports-camping', 'products-home-appliances-small', 'products-home-air',
  // 친구·부부 선물과 아이 선물
  'products-home-tableware', 'products-home-decor', 'products-home-lighting', 'products-home-cookware', 'products-home-coffee-machines', 'products-home-paper', 'products-home-vacuums', 'products-home-garden',
  'products-beauty-bath', 'products-fashion-jewelry', 'products-fashion-accessories', 'products-office-pens', 'products-office-desk',
  'products-baby-toys', 'products-baby-care', 'products-baby-dolls', 'products-baby-clothing', 'products-baby-boardgames', 'products-baby-educational-toys',
];

export function selectTargets(cats: Category[]): Category[] {
  return cats
    .filter((c) => c.level === 3 && ((c.parent_key !== null && TARGET_PARENTS.includes(c.parent_key)) || EXTRA_KEYS.includes(c.key)))
    .sort((a, b) => b.questions - a.questions);
}
