export const GENRANK_HOME = 'https://www.genrank.com/ko-kr';
export const GENRANK_API_PAGE = 'https://www.genrank.com/data/api';
export const genrankCategoryUrl = (key: string) => `https://www.genrank.com/ko-kr/c/${encodeURIComponent(key)}`;
export const genrankEntityUrl = (slug: string) => `https://www.genrank.com/ko-kr/e/${encodeURIComponent(slug)}`;
export const genrankQuestionUrl = (id: string) => `https://www.genrank.com/ko-kr/q/${encodeURIComponent(id)}`;
