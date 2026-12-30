import React, { useEffect, useMemo, useRef, useState } from "react";
import "./App.css";
import { analyzeHeadlines } from "./sentiment";

const ENV_FINN = process.env.REACT_APP_FINNHUB_KEY || "";
const API = process.env.REACT_APP_CANDL_API || "";
const DEFAULT_TICKERS = ["AAPL", "MSFT", "NVDA", "AMZN", "META", "GOOGL", "TSLA"];

const today = () => new Date().toISOString().slice(0, 10);
const daysAgo = (n) => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10);

function buildDemoData(sym) {
  const now = Math.floor(Date.now() / 1000);
  return {
    quote: { c: 224.85, d: 3.12, dp: 1.41, h: 226.1, l: 221.4, pc: 221.73 },
    profile: {
      name: `${sym} Corp (Demo Mode)`,
      exchange: "NASDAQ",
      currency: "USD",
      marketCapitalization: 3420000,
      ipo: "1980-12-12",
      country: "US",
    },
    news: [
      {
        id: 1,
        source: "MarketWatch",
        datetime: now - 3600,
        headline: `${sym} beats quarterly revenue estimates on strong services growth`,
        url: "https://finnhub.io",
      },
      {
        id: 2,
        source: "Reuters",
        datetime: now - 9400,
        headline: `Analysts upgrade ${sym} target price ahead of product cycle expansion`,
        url: "https://finnhub.io",
      },
      {
        id: 3,
        source: "Bloomberg",
        datetime: now - 18200,
        headline: `Supply chain tariff concerns weigh slightly on hardware margins for ${sym}`,
        url: "https://finnhub.io",
      },
      {
        id: 4,
        source: "CNBC",
        datetime: now - 28000,
        headline: `${sym} announces expanded share buyback and steady dividend outlook`,
        url: "https://finnhub.io",
      },
    ],
    consensus: {
      summary: { strongBuy: 16, buy: 19, hold: 8, sell: 2, strongSell: 0 },
      latest: { period: today().slice(0, 7) },
    },
    earnings: [
      { period: "Q3", actual: 1.64, estimate: 1.58, surprisePercent: 3.8 },
      { period: "Q2", actual: 1.40, estimate: 1.35, surprisePercent: 3.7 },
      { period: "Q1", actual: 1.53, estimate: 1.50, surprisePercent: 2.0 },
    ],
  };
}

function useTheme() {
  const [theme, setTheme] = useState(() => localStorage.getItem("candl_theme") || "dark");
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem("candl_theme", theme);
  }, [theme]);
  return { theme, setTheme };
}

function Pill({ type, children }) {
  const cls =
    type === "pos" ? "pill pill-pos" : type === "neg" ? "pill pill-neg" : "pill pill-mid";
  return <span className={cls}>{children}</span>;
}

export default function App() {
  const { theme, setTheme } = useTheme();
  const [tab, setTab] = useState("snapshot");
  const [symbol, setSymbol] = useState("");
  const [activeSymbol, setActiveSymbol] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [isDemo, setIsDemo] = useState(false);

  const [apiKey, setApiKey] = useState(
    () => localStorage.getItem("candl_finnhub_key") || ENV_FINN
  );
  const [showKeyModal, setShowKeyModal] = useState(false);
  const [draftKey, setDraftKey] = useState("");

  const [quote, setQuote] = useState(null);
  const [profile, setProfile] = useState(null);
  const [companyNews, setCompanyNews] = useState([]);
  const [marketNews, setMarketNews] = useState([]);
  const [consensus, setConsensus] = useState(null);
  const [earnings, setEarnings] = useState([]);

  const [showAbout, setShowAbout] = useState(false);
  const [showContact, setShowContact] = useState(false);

  const sentimentReport = useMemo(() => analyzeHeadlines(companyNews), [companyNews]);

  const tvRef = useRef(null);
  useEffect(() => {
    if (!tvRef.current) return;
    tvRef.current.innerHTML = "";
    const s = document.createElement("script");
    s.src = "https://s3.tradingview.com/external-embedding/embed-widget-ticker-tape.js";
    s.async = true;
    s.innerHTML = JSON.stringify({
      symbols: DEFAULT_TICKERS.map((t) => ({ proName: `NASDAQ:${t}`, title: t })),
      showSymbolLogo: true,
      colorTheme: theme === "dark" ? "dark" : "light",
      isTransparent: false,
      displayMode: "adaptive",
      locale: "en",
    });
    tvRef.current.appendChild(s);
  }, [theme]);

  useEffect(() => {
    if (!apiKey) return;
    (async () => {
      try {
        const r = await fetch(
          `https://finnhub.io/api/v1/news?category=general&token=${encodeURIComponent(apiKey)}`
        );
        const j = await r.json();
        setMarketNews(Array.isArray(j) ? j.slice(0, 10) : []);
      } catch (e) {
        console.error(e);
      }
    })();
  }, [apiKey]);

  async function handleAnalyze(overrideSymbol) {
    const sym = (overrideSymbol ?? symbol).trim().toUpperCase();
    if (!sym) return;
    setSymbol(sym);
    setActiveSymbol(sym);
    setError("");
    setLoading(true);
    setTab("snapshot");

    if (!apiKey) {
      const demo = buildDemoData(sym);
      setIsDemo(true);
      setQuote(demo.quote);
      setProfile(demo.profile);
      setCompanyNews(demo.news);
      setConsensus(demo.consensus);
      setEarnings(demo.earnings);
      setLoading(false);
      return;
    }

    setIsDemo(false);
    try {
      const token = encodeURIComponent(apiKey);
      const from = daysAgo(14);
      const to = today();

      const [q, p, news, recs, earn] = await Promise.all([
        fetch(`https://finnhub.io/api/v1/quote?symbol=${sym}&token=${token}`).then((r) => r.json()),
        fetch(`https://finnhub.io/api/v1/stock/profile2?symbol=${sym}&token=${token}`).then((r) => r.json()),
        fetch(`https://finnhub.io/api/v1/company-news?symbol=${sym}&from=${from}&to=${to}&token=${token}`).then((r) => r.json()),
        fetch(`https://finnhub.io/api/v1/stock/recommendation?symbol=${sym}&token=${token}`).then((r) => r.json()),
        fetch(`https://finnhub.io/api/v1/stock/earnings?symbol=${sym}&limit=4&token=${token}`).then((r) => r.json()),
      ]);

      if (!q || (!q.c && !p?.name)) {
        setError(`No market data found for "${sym}". Check the ticker symbol or your Finnhub key.`);
      }

      setQuote(q && q.c ? q : null);
      setProfile(p && p.name ? p : null);
      setCompanyNews(Array.isArray(news) ? news.slice(0, 15) : []);
      setEarnings(Array.isArray(earn) ? earn : []);

      if (Array.isArray(recs) && recs.length > 0) {
        const latest = recs[0];
        setConsensus({ summary: latest, latest: { period: latest.period } });
      } else if (API) {
        const cons = await fetch(`${API}/api/consensus`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ symbol: sym }),
        }).then((r) => r.json());
        setConsensus(cons || null);
      } else {
        setConsensus(null);
      }
    } catch (e) {
      console.error(e);
      setError("Could not reach Finnhub right now. Check your network or API key.");
    } finally {
      setLoading(false);
    }
  }

  function clearSnapshot() {
    setQuote(null);
    setProfile(null);
    setCompanyNews([]);
    setConsensus(null);
    setEarnings([]);
    setSymbol("");
    setActiveSymbol("");
    setError("");
    setIsDemo(false);
  }

  function saveApiKey() {
    const cleaned = draftKey.trim();
    if (cleaned) {
      localStorage.setItem("candl_finnhub_key", cleaned);
    } else {
      localStorage.removeItem("candl_finnhub_key");
    }
    setApiKey(cleaned || ENV_FINN);
    setShowKeyModal(false);
  }

  function consensusLabel(s) {
    if (!s) return "-";
    const { strongBuy = 0, buy = 0, hold = 0, sell = 0, strongSell = 0 } = s;
    if (strongBuy + buy > sell + strongSell + hold) return strongBuy > 0 ? "Strong Buy" : "Buy";
    if (sell + strongSell > strongBuy + buy + hold) return strongSell > 0 ? "Strong Sell" : "Sell";
    return "Hold";
  }

  return (
    <div className="app-wrap">
      <header className="header">
        <div className="header-row container">
          <div className="brand">
            <div className="logo">C</div>
            CandL <span style={{ opacity: 0.55, fontWeight: 700 }}>Stock Sentiment</span>
          </div>
          <div className="header-spacer" />
          <div className="header-actions">
            <button
              className="btn pill ghost"
              onClick={() => {
                setDraftKey(apiKey);
                setShowKeyModal(true);
              }}
            >
              {apiKey ? "API Key: Set" : "Add Finnhub Key"}
            </button>
            <button
              className="btn pill ghost"
              onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
            >
              {theme === "dark" ? "Light" : "Dark"}
            </button>
            <button className="btn pill ghost" onClick={() => setShowAbout(true)}>
              About
            </button>
            <button className="btn pill" onClick={() => setShowContact(true)}>
              Contact
            </button>
          </div>
        </div>
      </header>

      <div className="ticker-wrap">
        <div className="ticker-inner" style={{ padding: "4px 8px" }}>
          <div className="tradingview-widget-container" ref={tvRef} />
        </div>
      </div>

      <main className="container stack">
        <section className="panel hero">
          <h1 className="hero-title">Stock Sentiment &amp; Snapshot</h1>
          <div className="hero-sub">
            Live Finnhub quotes, headline sentiment scoring, analyst ratings, and recent earnings.
          </div>

          <div className="stack" style={{ gap: 12 }}>
            <div className="search-row">
              <input
                className="input"
                placeholder="Enter a ticker symbol (e.g., AAPL, NVDA, TSLA)"
                value={symbol}
                onChange={(e) => setSymbol(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleAnalyze()}
              />
              <button className="btn primary" onClick={() => handleAnalyze()} disabled={loading}>
                {loading ? "Analyzing..." : "Analyze"}
              </button>
            </div>

            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
              <span className="muted" style={{ fontSize: 12 }}>Quick try:</span>
              {DEFAULT_TICKERS.slice(0, 5).map((t) => (
                <button
                  key={t}
                  className="btn ghost"
                  style={{ padding: "4px 10px", fontSize: 12 }}
                  onClick={() => handleAnalyze(t)}
                >
                  {t}
                </button>
              ))}
            </div>

            {isDemo && (
              <div className="muted" style={{ fontSize: 12 }}>
                Showing demo data for {activeSymbol}. Click "Add Finnhub Key" in the header for live quotes and news.
              </div>
            )}
            {error && <div style={{ color: "#f87171", fontSize: 13 }}>{error}</div>}

            <div className="tabs">
              {["snapshot", "sentiment", "news", "earnings"].map((t) => (
                <button
                  key={t}
                  className={`tab ${tab === t ? "active" : ""}`}
                  onClick={() => setTab(t)}
                >
                  {t[0].toUpperCase() + t.slice(1)}
                </button>
              ))}
              <div style={{ flex: 1 }} />
              <button className="btn ghost" onClick={clearSnapshot}>
                Clear
              </button>
            </div>
          </div>
        </section>

        {tab === "snapshot" && (
          <section className="grid">
            <div className="panel" style={{ gridColumn: "span 7" }}>
              <div className="card-title">Company Overview</div>
              {!profile ? (
                <div className="muted">Search a ticker above (or click a quick-try chip) to load a snapshot.</div>
              ) : (
                <div className="stack">
                  <div style={{ fontWeight: 800, fontSize: 20 }}>{profile.name}</div>
                  <div className="muted">
                    {profile.exchange} • {profile.currency}
                  </div>
                  {quote && (
                    <div style={{ display: "flex", gap: 12, alignItems: "baseline" }}>
                      <div style={{ fontSize: 32, fontWeight: 900 }}>${quote.c?.toFixed(2)}</div>
                      <div className={quote.d >= 0 ? "pill pill-pos" : "pill pill-neg"}>
                        {quote.d >= 0 ? "+" : ""}
                        {quote.dp?.toFixed(2)}%
                      </div>
                    </div>
                  )}
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                    <Pill type="mid">
                      Market Cap:{" "}
                      {profile.marketCapitalization
                        ? `$${Math.round(profile.marketCapitalization).toLocaleString()}M`
                        : "-"}
                    </Pill>
                    <Pill type="mid">IPO: {profile.ipo || "-"}</Pill>
                    <Pill type="mid">Country: {profile.country || "-"}</Pill>
                  </div>
                </div>
              )}
            </div>

            <div className="panel" style={{ gridColumn: "span 5" }}>
              <div className="card-title">Headline Sentiment &amp; Consensus</div>
              {!activeSymbol ? (
                <div className="muted">Analyze a ticker to see headline polarity and analyst ratings.</div>
              ) : (
                <div className="stack">
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <span className="muted">News mood ({sentimentReport.summary.total} headlines)</span>
                    <Pill
                      type={
                        sentimentReport.summary.overall === "Bullish"
                          ? "pos"
                          : sentimentReport.summary.overall === "Bearish"
                          ? "neg"
                          : "mid"
                      }
                    >
                      {sentimentReport.summary.overall} ({sentimentReport.summary.averageScore})
                    </Pill>
                  </div>
                  {consensus?.summary && (
                    <>
                      <div style={{ fontSize: 20, fontWeight: 800 }}>
                        Analyst Rating: {consensusLabel(consensus.summary)}
                      </div>
                      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                        <Pill type="pos">Strong Buy {consensus.summary.strongBuy || 0}</Pill>
                        <Pill type="pos">Buy {consensus.summary.buy || 0}</Pill>
                        <Pill type="mid">Hold {consensus.summary.hold || 0}</Pill>
                        <Pill type="neg">Sell {consensus.summary.sell || 0}</Pill>
                        <Pill type="neg">Strong Sell {consensus.summary.strongSell || 0}</Pill>
                      </div>
                    </>
                  )}
                </div>
              )}
            </div>

            {marketNews.length > 0 && (
              <div className="panel" style={{ gridColumn: "span 12" }}>
                <div className="card-title">Top Market News</div>
                <div className="newslist">
                  {marketNews.map((n) => (
                    <div key={`${n.id || n.datetime}-${n.headline}`} className="news-item">
                      <div className="news-head">
                        <span>{n.source}</span>
                        <span>•</span>
                        <span>{new Date((n.datetime || 0) * 1000).toLocaleString()}</span>
                      </div>
                      <div className="news-title">{n.headline}</div>
                      <a className="news-link" href={n.url} target="_blank" rel="noreferrer">
                        Read article
                      </a>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>
        )}

        {tab === "sentiment" && (
          <section className="panel stack">
            <div className="card-title">Headline Sentiment Breakdown</div>
            {sentimentReport.summary.total === 0 ? (
              <div className="muted">Analyze a ticker first to score its recent headlines.</div>
            ) : (
              <>
                <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
                  <Pill
                    type={
                      sentimentReport.summary.overall === "Bullish"
                        ? "pos"
                        : sentimentReport.summary.overall === "Bearish"
                        ? "neg"
                        : "mid"
                    }
                  >
                    Overall: {sentimentReport.summary.overall} ({sentimentReport.summary.averageScore})
                  </Pill>
                  <Pill type="pos">
                    Positive {sentimentReport.summary.positive} ({sentimentReport.summary.positivePct}%)
                  </Pill>
                  <Pill type="mid">
                    Neutral {sentimentReport.summary.neutral} ({sentimentReport.summary.neutralPct}%)
                  </Pill>
                  <Pill type="neg">
                    Negative {sentimentReport.summary.negative} ({sentimentReport.summary.negativePct}%)
                  </Pill>
                </div>

                <div className="newslist">
                  {sentimentReport.items.map((n) => (
                    <div key={`${n.id || n.datetime}-${n.headline}`} className="news-item">
                      <div className="news-head" style={{ justifyContent: "space-between" }}>
                        <span>{n.source}</span>
                        <Pill
                          type={
                            n.sentiment.label === "positive"
                              ? "pos"
                              : n.sentiment.label === "negative"
                              ? "neg"
                              : "mid"
                          }
                        >
                          {n.sentiment.label} ({n.sentiment.compound})
                        </Pill>
                      </div>
                      <div className="news-title">{n.headline}</div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </section>
        )}

        {tab === "news" && (
          <section className="panel">
            <div className="card-title">Company News</div>
            {companyNews.length === 0 ? (
              <div className="muted">Search a symbol first to load company headlines.</div>
            ) : (
              <div className="newslist">
                {companyNews.map((n) => (
                  <div key={`${n.id || n.datetime}-${n.headline}`} className="news-item">
                    <div className="news-head">
                      <span>{n.source}</span>
                      <span>•</span>
                      <span>{new Date((n.datetime || 0) * 1000).toLocaleString()}</span>
                    </div>
                    <div className="news-title">{n.headline}</div>
                    <a className="news-link" href={n.url} target="_blank" rel="noreferrer">
                      Open article
                    </a>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {tab === "earnings" && (
          <section className="panel stack">
            <div className="card-title">Recent Quarterly Earnings (EPS)</div>
            {earnings.length === 0 ? (
              <div className="muted">Analyze a ticker to inspect recent EPS actual vs estimate.</div>
            ) : (
              <div className="newslist">
                {earnings.map((e, idx) => {
                  const beat = (e.actual ?? 0) >= (e.estimate ?? 0);
                  return (
                    <div key={`${e.period}-${idx}`} className="news-item">
                      <div className="news-head" style={{ justifyContent: "space-between" }}>
                        <strong>Period: {e.period || "-"}</strong>
                        <Pill type={beat ? "pos" : "neg"}>
                          {beat ? "Beat" : "Miss"} ({e.surprisePercent != null ? `${e.surprisePercent.toFixed(1)}%` : "n/a"})
                        </Pill>
                      </div>
                      <div className="muted">
                        Actual EPS: {e.actual ?? "-"} • Consensus Estimate: {e.estimate ?? "-"}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}

        <footer className="footer">
          CandL • William Popoola • {new Date().getFullYear()}
        </footer>
      </main>

      {showKeyModal && (
        <div className="modal-backdrop" onClick={() => setShowKeyModal(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <div style={{ fontWeight: 900, fontSize: 18 }}>Finnhub API Key</div>
              <button className="close" onClick={() => setShowKeyModal(false)}>Close</button>
            </div>
            <div className="stack">
              <p className="muted">
                Paste a free Finnhub API key to load live quotes, news, analyst ratings, and earnings.
                Stored only in your browser's localStorage.
              </p>
              <input
                className="input"
                type="password"
                placeholder="Your Finnhub API key"
                value={draftKey}
                onChange={(e) => setDraftKey(e.target.value)}
              />
              <button className="btn primary" onClick={saveApiKey}>
                Save Key
              </button>
            </div>
          </div>
        </div>
      )}

      {showAbout && (
        <div className="modal-backdrop" onClick={() => setShowAbout(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <div style={{ fontWeight: 900, fontSize: 18 }}>About CandL</div>
              <button className="close" onClick={() => setShowAbout(false)}>Close</button>
            </div>
            <div className="stack">
              <p>
                CandL is a stock snapshot and news sentiment dashboard built with React, Finnhub market
                data, and client-side financial headline scoring.
              </p>
              <p>Built by William Popoola.</p>
            </div>
          </div>
        </div>
      )}

      {showContact && (
        <div className="modal-backdrop" onClick={() => setShowContact(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <div style={{ fontWeight: 900, fontSize: 18 }}>Contact</div>
              <button className="close" onClick={() => setShowContact(false)}>Close</button>
            </div>
            <div className="stack">
              <div className="card">
                <div>Email: <a className="news-link" href="mailto:itzarishe@gmail.com">itzarishe@gmail.com</a></div>
                <div>X: <a className="news-link" target="_blank" rel="noreferrer" href="https://x.com/arisheoluwa">@arisheoluwa</a></div>
                <div>LinkedIn: <a className="news-link" target="_blank" rel="noreferrer" href="https://www.linkedin.com/in/william-popoola/">/in/william-popoola/</a></div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
