const SHORT: [string, string][] = [
  ['openai/', 'ChatGPT'],
  ['anthropic/', 'Claude'],
  ['google/gemini', 'Gemini'],
  ['serpapi/google-ai-overview', '구글 AI 개요'],
  ['serpapi/naver-ai-overview', '네이버 AI 브리핑'],
  ['serpapi/naver-ai-mode', '네이버 AI탭'],
];
export const shortModelName = (modelId: string, fallback: string) =>
  SHORT.find(([p]) => modelId.startsWith(p))?.[1] ?? fallback;
