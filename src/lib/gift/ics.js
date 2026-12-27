// 달력 파일(.ics) 만들기. 선물방과 혼자 고르기가 함께 쓴다. 모두 이 기기 안에서 만들어진다.
const esc = (s) => s.replace(/[\\;,]/g, '\\$&').replace(/\n/g, '\\n');
/** 날짜(YYYY-MM-DD)에서 며칠을 더한 날 */
export function addDays(day, n) {
  const t = new Date(`${day}T00:00:00Z`);
  t.setUTCDate(t.getUTCDate() + n);
  return t.toISOString().slice(0, 10);
}
/** 선물할 날보다 며칠 먼저 알릴지: 넉넉하면 2주 전, 가까우면 3일 전, 닷새도 안 남았으면 알리지 않는다 */
export const leadDays = (left) => (left > 16 ? 14 : left >= 5 ? 3 : 0);
/** @param {{uid:string,day:string,title:string,text:string,alarm:string}[]} list @param {Date} [now] */
export function icsText(list, now = new Date()) {
  const stamp = `${now.toISOString().replace(/[-:]/g, '').slice(0, 15)}Z`,
    ymd = (d) => d.replace(/-/g, '');
  const ev = list.map((e) =>
    [
      'BEGIN:VEVENT',
      `UID:${e.uid}@pickbox`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${ymd(e.day)}`,
      `DTEND;VALUE=DATE:${ymd(addDays(e.day, 1))}`,
      `SUMMARY:${esc(e.title)}`,
      `DESCRIPTION:${esc(e.text)}`,
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      `DESCRIPTION:${esc(e.alarm)}`,
      'TRIGGER:PT9H',
      'END:VALARM',
      'END:VEVENT',
    ].join('\r\n'),
  );
  return `BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//pickbox//KO\r\n${ev.join('\r\n')}\r\nEND:VCALENDAR\r\n`;
}
export function saveIcs(list) {
  const url = URL.createObjectURL(new Blob([icsText(list)], { type: 'text/calendar' })),
    a = document.createElement('a');
  a.href = url;
  a.download = 'pickbox.ics';
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
