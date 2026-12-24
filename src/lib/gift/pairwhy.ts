/** 짝 하나만을 위한 문장이 있으면 그것을, 없으면 두 모습 가운데 하나에 붙은 문장을 쓴다. 안 누른 모습을 까닭으로 대지 않게 한다 */
export function pairWhy(whys: Record<string, string> | undefined, pair: string[]): string | undefined {
  return whys?.[[...pair].sort().join('+')] ?? pair.map((k) => whys?.[k]).find(Boolean);
}
