export interface Category {
  key: string;
  name_ko: string;
  level: number;
  parent_key: string | null;
  questions: number;
  brands: number;
}

export const TARGET_PARENTS = ['products-electronics', 'products-food', 'products-pets', 'products-health'];

export function selectTargets(cats: Category[]): Category[] {
  return cats
    .filter((c) => c.level === 3 && c.parent_key !== null && TARGET_PARENTS.includes(c.parent_key))
    .sort((a, b) => b.questions - a.questions);
}
