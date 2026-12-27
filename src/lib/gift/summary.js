// 이름 없는 요약: 예산 평균과 중간값, 고른 선물과 고른 사람 수. 방 화면과 첫 화면 예시가 함께 쓴다
const won = (v) => `${(v / 10000).toLocaleString('ko-KR')}만원`;
/** @param {{avg:number|null,mid:number|null,unset?:number,picks:{key:string,n:number}[]|null}} sum @param {(k:string)=>{label:string,img:string}|undefined} item */
export function sumHtml(sum, item) {
  const li = (p) => {
    const x = item(p.key);
    return x ? `<li><i aria-hidden="true">${x.img}</i><span>${x.label}</span><b>${p.n}명</b></li>` : '';
  };
  const picks = sum.picks ?? [],
    both = picks.filter((p) => p.n > 1),
    one = picks.filter((p) => p.n === 1);
  const money =
    sum.avg === null
      ? '<p>예산을 정한 사람이 적어서 평균과 중간값은 안 나와요.</p>'
      : `<dl class="sum-n"><div><dt>예산 평균</dt><dd>${won(sum.avg)}</dd></div><div><dt>예산 중간값</dt><dd>${won(sum.mid)}</dd></div></dl>${sum.unset ? `<p class="small muted">예산을 안 정한 ${sum.unset}명은 빼고 계산했어요.</p>` : ''}`;
  if (!picks.length) return `${money}<p>모두 단서 없이 참여했어요.</p>`;
  return `${money}
    ${both.length ? `<h4>여럿이 고른 선물</h4><ul class="sum-l">${both.map(li).join('')}</ul>` : '<p>겹친 선물이 없어요.</p>'}
    ${one.length ? `<details class="fd"><summary>한 명이 고른 선물 ${one.length}가지</summary><ul class="sum-l">${one.map(li).join('')}</ul></details>` : ''}`;
}
