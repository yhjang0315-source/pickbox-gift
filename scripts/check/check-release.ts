// 제출 전 점검: 운영자 정보와 사이트 주소가 채워졌는지 확인한다.
import * as cfg from '../../src/site.config';
export function releaseProblems(c: { SITE_URL: string; OPERATOR_NAME: string; OPERATOR_EMAIL: string }): string[] {
  const p: string[] = [];
  if (!c.SITE_URL || c.SITE_URL.includes('example.invalid')) p.push('SITE_URL을 실제 배포 주소로 바꾸세요 (src/site.config.ts)');
  if (!c.OPERATOR_NAME.trim()) p.push('OPERATOR_NAME이 비어 있습니다');
  if (!c.OPERATOR_EMAIL.trim()) p.push('OPERATOR_EMAIL이 비어 있습니다');
  return p;
}
if (process.argv[1]?.endsWith('check-release.ts')) {
  const p = releaseProblems(cfg);
  p.forEach((x) => console.error(`✗ ${x}`));
  process.exit(p.length ? 1 : 0);
}
