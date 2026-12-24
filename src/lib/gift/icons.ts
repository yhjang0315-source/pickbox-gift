// 선물 그림: 천을 오려 꿰맨 모양. 부모님 쪽 38개는 ChatGPT로 만들어 scripts/images/cut-icons.py로 잘랐고, 친구·아이 쪽은 scripts/images/sew-icons.mjs로 직접 그렸다.
import { existsSync } from 'node:fs';
/** 같은 물건이면 있는 그림을 함께 쓴다 */
const SAME_PIC: Record<string, string> = { 'f-towel': 'm-towel', 'f-coffee': 'c-coffee', 'f-wine': 'v-spark', 'f-choco': 'm-choco' };
export const picKey = (key: string): string => SAME_PIC[key] ?? key;
export const hasGift = (key: string): boolean => existsSync(`public/gifts/${picKey(key)}.webp`);
/** 겹쳐서 열리는 선물의 그림. 제 그림이 없으면 첫 단서의 그림 */
export const mixPic = (m: { key: string; pic?: string; icon: string }): string => m.pic ?? (hasGift(m.key) ? m.key : m.icon);
/** 장식이라 화면 낭독기는 건너뛴다(이름은 늘 글자로 함께 있다). */
export const giftImg = (key: string, eager = false): string => (hasGift(key) ? `<img class="gi" src="/gifts/${picKey(key)}.webp" width="320" height="320" alt="" decoding="async"${eager ? '' : ' loading="lazy"'}>` : '');
/** 품목 페이지를 대표하는 그림. 맞는 그림이 없으면 보자기로 싼 선물을 쓴다. */
const OF_CAT: Record<string, string> = {
  'products-health-vitamins': 'c-vitamin', 'products-food-tea': 'c-tea', 'products-food-coffee': 'c-coffee', 'products-health-massage': 'c-neck',
  'products-health-sleep': 'c-light', 'products-home-bedding': 'c-quilt', 'products-food-wine': 'c-wine', 'products-food-makgeolli': 'c-makgeolli', 'products-food-chocolate': 'm-choco',
  'products-beauty-skincare': 'c-skin', 'products-beauty-fragrance': 'c-scent', 'products-fashion-bags': 'c-bag', 'products-sports-camping': 'c-hike',
  'products-home-appliances-small': 'c-fry', 'products-home-air': 'c-dust',
  'products-home-paper': 'f-paper', 'products-home-lighting': 'f-light', 'products-home-decor': 'f-decor', 'products-home-garden': 'f-plant', 'products-home-vacuums': 'f-robot', 'products-home-tableware': 'f-bowl', 'products-home-cookware': 'f-pot',
  'products-home-coffee-machines': 'f-capsule', 'products-food-spirits': 'f-whisky', 'products-beauty-bath': 'f-hand', 'products-electronics-audio': 'f-music', 'products-electronics-speakers': 'fm-turntable', 'products-electronics-ereaders': 'f-read',
  'products-electronics-printers': 'fm-photo', 'products-office-pens': 'f-pen', 'products-fashion-jewelry': 'f-ring', 'products-fashion-accessories': 'f-scarf', 'products-baby-clothing': 'k-clothes', 'products-baby-care': 'k-lotion',
  'products-baby-toys': 'k-block', 'products-baby-dolls': 'k-doll', 'products-baby-educational-toys': 'k-magnet', 'products-baby-boardgames': 'k-first', 'products-electronics-gaming': 'k-game', 'products-office-desk': 'km-desk',
  'products-fashion-watches': 'watch', 'products-health-monitors': 'bp',
};
export const catGift = (cat: string): string => OF_CAT[cat] ?? 'gift';
/** 질문에 맞는 그림. 화면과 공유 그림이 같은 것을 쓴다 */
export const askGift = (cat: string, text: string): string => (/텐트|침낭|타프|버너/.test(text) ? 'c-chair' : catGift(cat));
