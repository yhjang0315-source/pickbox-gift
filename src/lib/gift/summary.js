// 이름 없는 요약: 예산 평균과 중간값, 고른 선물과 고른 사람 수. 방 화면과 첫 화면 예시가 함께 쓴다
const won = (v) => `${(v / 10000).toLocaleString('ko-KR')}만원`;
/** @param {{avg:number,mid:number,picks:{key:string,n:number}[]}} sum @param {(k:string)=>{label:string,img:string}|undefined} item */
export function sumHtml(sum, item) {
  const li = (p) => {
    const x = item(p.key);
    return x ? `<li><i aria-hidden="true">${x.img}</i><span>${x.label}</span><b>${p.n}명</b></li>` : '';
  };
  const both = sum.picks.filter((p) => p.n > 1),
    one = sum.picks.filter((p) => p.n === 1);
  return `<dl class="sum-n"><div><dt>예산 평균</dt><dd>${won(sum.avg)}</dd></div><div><dt>예산 중간값</dt><dd>${won(sum.mid)}</dd></div></dl>
    ${both.length ? `<h4>여럿이 고른 선물</h4><ul class="sum-l">${both.map(li).join('')}</ul>` : '<p>겹친 선물이 없어요.</p>'}
    ${one.length ? `<h4>한 명이 고른 선물</h4><ul class="sum-l">${one.map(li).join('')}</ul>` : ''}`;
}
