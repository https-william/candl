# candl

Stock snapshot and news sentiment web app built with React, Finnhub market data, and an Express/Reddit sentiment backend.

## What it does

- Looks up live stock quotes, company profiles, analyst buy/hold/sell consensus, recent quarterly earnings (EPS actual vs estimate), and company headlines via Finnhub.
- Scores company headlines with a financial sentiment lexicon (`client/src/sentiment.js`) and shows positive/neutral/negative counts plus per-headline polarity.
- Works out of the box in demo mode if no Finnhub API key is configured, or you can paste a free Finnhub key directly in the header modal.
- Includes a TradingView ticker tape, dark/light theme toggle, and an optional Node/Express backend (`server/`) for Reddit post sentiment.

## Setup

### Frontend

```bash
cd client
npm install
npm start
```

Open `http://localhost:3000`. Click **Add Finnhub Key** in the top bar (or set `REACT_APP_FINNHUB_KEY` in `client/.env`) to switch from demo mode to live market data.

### Optional Express server

```bash
cd server
npm install
node index.js
```

Set `ALPHA_VANTAGE_API_KEY` in your environment if you want `/api/stock-data/:symbol` to return Alpha Vantage quotes alongside Reddit sentiment.

---

William Ariseoluwa Popoola · [MIT License](LICENSE)
