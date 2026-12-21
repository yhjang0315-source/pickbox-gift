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
  most: '절반 넘는 AI가 꼽은 브랜드',
  few: '일부 AI만 꼽은 브랜드',
};
export const weekRange = (c: CategoryConsensus) => `${c.window.from_week}부터 ${c.window.to_week} 주까지`;
