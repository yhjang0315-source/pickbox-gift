import type { Bucket, CategoryConsensus } from './consensus';
export const pct = (r: number) => `${(r * 100).toFixed(1)}%`;
export function agreementLabel(a: number | null): string {
  if (a === null) return '데이터 부족';
  if (a < 0.2) return 'AI끼리 거의 안 맞아요';
  if (a < 0.5) return 'AI끼리 조금 맞아요';
  return 'AI끼리 대체로 맞아요';
}
export const BUCKET_TITLE: Record<Exclude<Bucket, 'none'>, string> = {
  all: '모든 AI가 꼽은 브랜드',
  most: '절반 이상의 AI가 꼽은 브랜드',
  few: '일부 AI만 꼽은 브랜드',
};
export const weekRange = (c: CategoryConsensus) => `${c.window.from_week}부터 ${c.window.to_week} 주까지`;

export function categoryLead(c: CategoryConsensus): string {
  const n = c.models.length;
  const all = c.brands.filter((b) => b.bucket === 'all').map((b) => b.name);
  const most = c.brands.filter((b) => b.bucket === 'all' || b.bucket === 'most').map((b) => b.name);
  return `${all.length ? `AI ${n}곳이 모두 꼽은 브랜드는 ${all.join(', ')}이고, ` : ''}절반 이상이 꼽은 브랜드는 ${most.length}개예요.`;
}
export function categoryDescription(c: CategoryConsensus): string {
  const n = c.models.length;
  const all = c.brands.filter((b) => b.bucket === 'all').map((b) => b.name);
  return all.length
    ? `${c.name}: AI ${n}곳이 모두 꼽은 브랜드는 ${all.join(', ')}입니다. AI별 언급률과 원본 횟수를 함께 보여 드려요.`
    : `${c.name}, 여러 AI가 함께 꼽은 이름은 ${[...c.brands].sort((x, y) => y.pickedCount - x.pickedCount).slice(0, 3).map((b) => `${b.name}(AI ${b.pickedCount}곳)`).join(', ')}입니다. 어떤 모습일 때 어울리는지도 함께 보세요.`;
}
