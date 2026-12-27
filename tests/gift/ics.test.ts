import { expect, it } from 'vitest';
import { addDays, icsText, leadDays } from '../../src/lib/gift/ics.js';
it('달력 파일은 하루짜리 일정과 오전 9시 알림을 담고, 쉼표와 줄바꿈을 규칙대로 적는다', () => {
  const s = icsText([{ uid: 'a', day: '2026-12-31', title: '설날 2주 전, 선물', text: '가\n나', alarm: '알림' }], new Date('2026-12-27T00:00:00Z'));
  expect(s).toContain('DTSTART;VALUE=DATE:20261231\r\nDTEND;VALUE=DATE:20270101');
  expect(s).toContain('SUMMARY:설날 2주 전\\, 선물');
  expect(s).toContain('DESCRIPTION:가\\n나');
  expect(s.replace(/\r\n/g, '')).not.toContain('\n');
});
it('남은 날에 맞춰 미리 알릴 날을 고른다', () => {
  expect([40, 17, 16, 5, 4, 0].map(leadDays)).toEqual([14, 14, 3, 3, 0, 0]);
  expect(addDays('2027-03-01', -1)).toBe('2027-02-28');
});
