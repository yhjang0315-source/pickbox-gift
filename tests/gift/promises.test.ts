import { expect, it } from 'vitest';
import { readFileSync } from 'node:fs';

const room = readFileSync('src/scripts/room.js', 'utf8'), privacy = readFileSync('src/pages/privacy.astro', 'utf8');

it('함께 사자는 말은 서버가 아무도 못 맡았다고 알려 준 선물에만 한다', () => {
  expect(room.match(/class="pool"/g)).toHaveLength(1);
  expect(room.slice(0, room.indexOf('class="pool"')).split('if (').at(-1)).toMatch(/^o\.pool && /);
});
it('아이 나이대를 고를 수 있다는 것과 어디에 담는지를 처리방침에 적고, 서버로는 보내지 않는다', () => {
  expect(room).toContain('pb_age_');
  expect(privacy).toMatch(/네 가지 나이대[^<]*서버로 보내지 않고[^<]*초대 링크/);
  expect(room + readFileSync('src/pages/index.astro', 'utf8')).not.toMatch(/p_age/);
});
