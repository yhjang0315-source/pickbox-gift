import { expect, it } from 'vitest';
import { readFileSync } from 'node:fs';

const solo = readFileSync('src/scripts/solo.ts', 'utf8'), room = readFileSync('src/scripts/room.js', 'utf8');

it('"얼마까지 보기"라고 적은 링크에는 늘 예산 상한이 걸린다', () => {
  // 글을 만드는 곳이 하나뿐이고, 그 조건이 링크의 상한 조건과 같다
  for (const s of [solo, room]) expect(s.match(/원까지 가격 보기` :/g)).toHaveLength(1);
  expect(solo).toMatch(/budget\(\)\.hi && it\.min < budget\(\)\.hi! \? `\$\{won\(budget\(\)\.hi!\)\}원까지 가격 보기`/);
  expect(solo).toContain("if (hi && it.min < hi) p.set('maxPrice', String(hi));");
  const make = new Function('me', 'name', 'g', `${room.match(/function shopUrl[\s\S]*?\n}\n/)![0]} ${room.match(/function won[\s\S]*?\n}\n/)![0]} ${room.match(/const lowOf = .*;/)![0]} ${room.match(/const priceLink = [\s\S]*?\n};\n/)![0]} return priceLink(name, g);`);
  const g = { shop: '머플러', low: [{ under: 200000, out: ['아크네 스튜디오'] }] };
  for (const [hi, name, text, cap] of [[100000, '유니클로', '10만원까지 가격 보기', true], [100000, '아크네 스튜디오', '예산보다 비싼 편', false], [500000, '아크네 스튜디오', '50만원까지 가격 보기', true], [null, '유니클로', '가격 보기', false]] as const) {
    const a = make({ hi }, name, g); expect(a).toContain(`>${text}</a>`); expect(a.includes('maxPrice')).toBe(cap);
  }
});
