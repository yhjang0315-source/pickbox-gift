/** 단서 없이 넓게 찾은 사람에게 보여 줄 카테고리. 어느 선물이 어디에 드는지는 pickbox가 정하고, 그 안의 순서는 AI 답이 모인 정도로 정한다. */
export type Way = 'most' | 'memo' | 'daily' | 'rare' | 'light';
export const WAYS: { key: Way; name: string; text: string }[] = [
  { key: 'most', name: '가장 많이 나온 것', text: '이맘때 선물 가운데 AI가 같은 답을 가장 많이 한 거예요. 팔린 양을 센 건 아니에요.' },
  { key: 'memo', name: '기억에 남는 것', text: '함께 보내는 시간이나 오래 간직할 물건으로 이어지는 선물이에요.' },
  { key: 'daily', name: '매일 쓰는 것', text: '집에서 날마다 손이 가는 선물이에요.' },
  { key: 'rare', name: '흔하지 않은 것', text: '덜 흔한 이름까지 볼 수 있는 선물이에요.' },
  { key: 'light', name: '부담 없는 것', text: '보통 1만~2만원대부터 있어서 주고받기 편한 선물이에요.' },
];
export const MEMO = ['c-hike', 'c-chair', 'c-bag', 'c-wine', 'c-makgeolli', 'c-tea', 'f-ring', 'f-pen', 'f-wine', 'f-plant', 'f-decor', 'f-music', 'k-board', 'k-first', 'k-cuddle', 'k-doll', 'k-ride', 'k-game'];
export const DAILY_USE = ['c-pillow', 'c-warm', 'c-coffee', 'c-fry', 'c-quilt', 'c-sleep', 'c-skin', 'c-dust', 'f-paper', 'f-towel', 'f-tumbler', 'f-coffee', 'f-hand', 'f-spoon', 'f-pan', 'f-bowl', 'f-capsule', 'f-light', 'k-clothes', 'k-wear', 'k-lotion', 'k-style', 'k-lamp'];
/** 부담 없는 것: 2만원 안에서 시작하고 비싸도 8만원 */
export const LIGHT = { from: 20000, to: 80000 };
