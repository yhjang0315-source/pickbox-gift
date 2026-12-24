export const SITE_NAME = 'pickbox';
export const SITE_TAGLINE = '여럿이 준비하는 선물을 겹치지 않게 나눠요. 받는 분에게 맞는 단서를 각자 고르면 한 사람에 하나씩 정해 주고, AI 6곳이 많이 답한 제품도 알려 줘요.';
export const SITE_URL = 'https://ai-hapui-l3sk.vercel.app';
export const OPERATOR_NAME = '장예현';
export const OPERATOR_EMAIL = 'shirueck0315@naver.com';
export const HERO_CATEGORY = 'products-food-coffee'; // 홈 예시로 쓸 품목(친숙한 품목)

// .env가 비어 있으면 운영 배포(vercel.json의 PUBLIC_PICKBOX_LIVE=1)가 아닌 한 주소를 비워 둔다: 시험 방이 운영 DB에 생기지 않는다.
// Supabase 공개용(publishable) 키: 브라우저에 노출돼도 되는 키. 표는 직접 못 읽고 pb_* 함수만 부를 수 있다.
export const SUPABASE_URL: string = import.meta.env?.PUBLIC_SUPABASE_URL || (import.meta.env?.PUBLIC_PICKBOX_LIVE ? 'https://tmbiawljzulckgbhotnh.supabase.co' : '');
// 브라우저에 공개되는 publishable 키(권한은 pb_ 함수 실행뿐). service_role 키는 절대 넣지 않는다.
export const SUPABASE_KEY: string = import.meta.env?.PUBLIC_SUPABASE_KEY || 'sb_publishable_0bfJM9TiNTD49n5QK0p0SQ_kI0ZUOvS';
