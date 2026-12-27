import { expect, it } from 'vitest';
import { failText } from '../../src/scripts/net.js';
it('실패한 까닭에 맞는 말을 보여 준다', () => {
  expect(failText(new DOMException('', 'TimeoutError'), true)[0]).toBe('응답이 너무 늦어요');
  expect(failText(new TypeError('Failed to fetch'), true)[0]).toBe('인터넷에 연결하지 못했어요');
  expect(failText(new Error('500'), false)[0]).toBe('인터넷에 연결하지 못했어요');
  expect(failText(new Error('500'), true)[0]).toBe('방을 불러오지 못했어요');
});
