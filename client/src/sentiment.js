// Lightweight financial headline sentiment scorer (VADER-style lexicon tuned for market news)

const BULLISH = {
  beat: 2.2, beats: 2.2, surge: 2.4, surges: 2.4, rally: 2.2, rallies: 2.2,
  record: 1.8, growth: 1.7, upgrade: 2.3, upgraded: 2.3, outperform: 2.1,
  buy: 1.5, bullish: 2.5, profit: 1.6, profits: 1.6, strong: 1.5,
  exceeds: 2.0, exceeded: 2.0, gain: 1.6, gains: 1.6, jump: 1.9, jumps: 1.9,
  soar: 2.4, soars: 2.4, breakthrough: 2.0, expansion: 1.5, partnership: 1.4,
  dividend: 1.3, buyback: 1.7, optimistic: 1.8, rebound: 1.7, momentum: 1.5,
  raise: 1.4, raised: 1.4, guidance: 0.9, ai: 0.6, innovation: 1.2,
};

const BEARISH = {
  miss: -2.2, misses: -2.2, missed: -2.2, drop: -1.8, drops: -1.8, fall: -1.7,
  falls: -1.7, plunge: -2.5, plunges: -2.5, downgrade: -2.4, downgraded: -2.4,
  sell: -1.5, bearish: -2.5, loss: -1.9, losses: -1.9, weak: -1.6,
  lawsuit: -2.1, probe: -1.8, investigation: -1.9, layoff: -2.0, layoffs: -2.0,
  cut: -1.5, cuts: -1.5, slump: -2.1, decline: -1.7, declines: -1.7,
  warning: -1.9, risk: -1.1, recall: -2.0, debt: -1.2, slowdown: -1.8,
  antitrust: -1.9, fine: -1.6, tariff: -1.4, tariffs: -1.4, crash: -2.6,
  underperform: -2.1, disappoints: -2.1, lower: -1.1, concern: -1.3, concerns: -1.3,
};

const NEGATIONS = new Set(["not", "no", "never", "without", "unlikely", "fails", "failed"]);

export function scoreHeadline(text) {
  const words = String(text || "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter(Boolean);

  let raw = 0;
  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    let weight = BULLISH[w] ?? BEARISH[w] ?? 0;
    if (weight !== 0 && i > 0 && NEGATIONS.has(words[i - 1])) {
      weight = -weight * 0.7;
    }
    raw += weight;
  }

  // Normalize to [-1, 1]
  const compound = raw / Math.sqrt(raw * raw + 15);
  const label = compound >= 0.08 ? "positive" : compound <= -0.08 ? "negative" : "neutral";
  return { compound: Number(compound.toFixed(3)), label };
}

export function analyzeHeadlines(items) {
  const scored = (items || []).map((item) => {
    const text = [item.headline, item.summary].filter(Boolean).join(" ");
    const { compound, label } = scoreHeadline(text);
    return { ...item, sentiment: { compound, label } };
  });

  let positive = 0;
  let neutral = 0;
  let negative = 0;
  let sum = 0;

  for (const s of scored) {
    sum += s.sentiment.compound;
    if (s.sentiment.label === "positive") positive++;
    else if (s.sentiment.label === "negative") negative++;
    else neutral++;
  }

  const total = Math.max(1, scored.length);
  const avg = scored.length ? Number((sum / scored.length).toFixed(3)) : 0;
  const overall = avg >= 0.08 ? "Bullish" : avg <= -0.08 ? "Bearish" : "Neutral";

  return {
    items: scored,
    summary: {
      total: scored.length,
      positive,
      neutral,
      negative,
      positivePct: Math.round((positive / total) * 100),
      neutralPct: Math.round((neutral / total) * 100),
      negativePct: Math.round((negative / total) * 100),
      averageScore: avg,
      overall,
    },
  };
}
