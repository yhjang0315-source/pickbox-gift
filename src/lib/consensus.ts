export const TOP_K = 10;
export const MIN_MENTIONS = 3;
export const MIN_ROWS = 10;

export interface MatrixResponse {
  category: { key: string; name_ko: string; name_en: string; level: number };
  window: { from_week: string; to_week: string };
  surfaces: { model_id: string; name: string; role: 'scored' | 'observed'; weight: number }[];
  rows: {
    id: string; slug: string; name: string; rank: number | null; pinned: boolean;
    cells: { model_id: string; trials: number; mentions: number }[];
    total: { trials: number; mentions: number };
  }[];
}
export interface Pick { modelId: string; name: string; mentions: number; trials: number; rate: number; rankInModel: number | null; picked: boolean }
export type Bucket = 'all' | 'most' | 'few' | 'none';
export interface BrandVerdict { id: string; slug: string; name: string; categoryRank: number; picks: Pick[]; pickedCount: number; activeModels: number; bucket: Bucket }
export interface CategoryConsensus {
  key: string; name: string; window: { from_week: string; to_week: string };
  models: { modelId: string; name: string }[]; brands: BrandVerdict[];
  agreement: number | null; insufficient: boolean;
}

/** 1-based competition rank (desc); ties share the best rank. */
function competitionRanks(v: number[]): number[] {
  return v.map((x) => 1 + v.filter((y) => y > x).length);
}
/** average ranks for Spearman */
function avgRanks(v: number[]): number[] {
  return v.map((x) => {
    const above = v.filter((y) => y > x).length;
    const eq = v.filter((y) => y === x).length;
    return above + (eq + 1) / 2;
  });
}
function spearman(a: number[], b: number[]): number {
  const ra = avgRanks(a), rb = avgRanks(b);
  const mean = (r: number[]) => r.reduce((s, x) => s + x, 0) / r.length;
  const ma = mean(ra), mb = mean(rb);
  let num = 0, da = 0, db = 0;
  for (let i = 0; i < ra.length; i++) {
    num += (ra[i] - ma) * (rb[i] - mb); da += (ra[i] - ma) ** 2; db += (rb[i] - mb) ** 2;
  }
  return da && db ? num / Math.sqrt(da * db) : 0;
}

export function computeConsensus(m: MatrixResponse, opts: { topK?: number; minMentions?: number } = {}): CategoryConsensus {
  const topK = opts.topK ?? TOP_K;
  const minMentions = opts.minMentions ?? MIN_MENTIONS;
  const idx = m.surfaces
    .map((s, i) => ({ s, i }))
    .filter(({ s, i }) => s.role === 'scored' && m.rows.some((r) => (r.cells[i]?.trials ?? 0) > 0));
  const models = idx.map(({ s }) => ({ modelId: s.model_id, name: s.name }));
  const cols = idx.map(({ i }) => m.rows.map((r) => r.cells[i].mentions));
  const ranks = cols.map(competitionRanks);
  const rates = idx.map(({ i }) => m.rows.map((r) => (r.cells[i].trials ? r.cells[i].mentions / r.cells[i].trials : 0)));

  const brands: BrandVerdict[] = m.rows.map((r, ri) => {
    const picks: Pick[] = idx.map(({ s, i }, k) => {
      const c = r.cells[i];
      const rankInModel = c.mentions > 0 ? ranks[k][ri] : null;
      return {
        modelId: s.model_id, name: s.name, mentions: c.mentions, trials: c.trials, rate: rates[k][ri],
        rankInModel, picked: rankInModel !== null && rankInModel <= topK && c.mentions >= minMentions,
      };
    });
    const pickedCount = picks.filter((p) => p.picked).length;
    const n = models.length;
    const bucket: Bucket = pickedCount === 0 ? 'none' : pickedCount === n ? 'all' : pickedCount >= Math.ceil(n / 2) ? 'most' : 'few';
    return { id: r.id, slug: r.slug, name: r.name, categoryRank: r.rank ?? ri + 1, picks, pickedCount, activeModels: n, bucket };
  });

  const insufficient = m.rows.length < MIN_ROWS;
  let agreement: number | null = null;
  if (!insufficient && rates.length > 1) {
    const vals: number[] = [];
    for (let a = 0; a < rates.length; a++) for (let b = a + 1; b < rates.length; b++) vals.push(spearman(rates[a], rates[b]));
    agreement = vals.reduce((s, x) => s + x, 0) / vals.length;
  }
  return { key: m.category.key, name: m.category.name_ko, window: m.window, models, brands, agreement, insufficient };
}
