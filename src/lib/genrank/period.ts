/** GenRank의 week 값은 그 주가 시작하는 일요일이다. 끝나는 날처럼 보이지 않게 '주'를 붙인다. */
export const weekRange = (from: string, to: string) => `${from} 주부터 ${to} 주까지`;
/** 숫자 바로 옆에 적는 짧은 측정 기간. 측정은 그 주가 시작하는 일요일에 한다: 11월 29일~12월 20일 측정 */
export function measured(from: string, to: string) {
  const day = (d: string) => `${Number(d.slice(5, 7))}월 ${Number(d.slice(8))}일`;
  return `${day(from)}~${day(to)} 측정`;
}
