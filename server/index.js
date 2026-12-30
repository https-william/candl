const express = require('express');
const cors = require('cors');
const axios = require('axios');
const { NlpManager } = require('node-nlp');

const app = express();
const PORT = process.env.PORT || 5000;
const ALPHA_VANTAGE_API_KEY = process.env.ALPHA_VANTAGE_API_KEY || '';

app.use(cors());
app.use(express.json());

const manager = new NlpManager({ languages: ['en'] });

const fetchRedditSentiment = async (symbol) => {
  try {
    const response = await axios.get(
      `https://www.reddit.com/search.json?q=${encodeURIComponent(symbol)}&sort=new&limit=10`,
      { headers: { 'User-Agent': 'candl-stock-sentiment/1.0.0' }, timeout: 8000 }
    );

    let sentimentScore = 0;
    let postCount = 0;

    for (const post of response.data?.data?.children || []) {
      const text = `${post.data?.title || ''} ${post.data?.selftext || ''}`.trim();
      if (text.length > 0) {
        const result = await manager.process('en', text);
        sentimentScore += result.sentiment?.score || 0;
        postCount++;
      }
    }

    return {
      averageSentiment: postCount > 0 ? Number((sentimentScore / postCount).toFixed(3)) : 0,
      postCount,
    };
  } catch (error) {
    console.error('Error fetching Reddit data:', error.message);
    return { averageSentiment: 0, postCount: 0 };
  }
};

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', hasAlphaVantageKey: Boolean(ALPHA_VANTAGE_API_KEY) });
});

app.get('/api/stock-data/:symbol', async (req, res) => {
  const symbol = String(req.params.symbol || '').trim().toUpperCase();
  if (!symbol) {
    return res.status(400).json({ error: 'Missing stock symbol' });
  }

  try {
    let stockData = null;
    if (ALPHA_VANTAGE_API_KEY) {
      const stockResponse = await axios.get(
        `https://www.alphavantage.co/query?function=GLOBAL_QUOTE&symbol=${encodeURIComponent(symbol)}&apikey=${encodeURIComponent(ALPHA_VANTAGE_API_KEY)}`,
        { timeout: 8000 }
      );
      stockData = stockResponse.data;
    }

    const sentimentData = await fetchRedditSentiment(symbol);
    res.json({ symbol, stockData, sentimentData });
  } catch (error) {
    console.error('Error fetching stock data:', error.message);
    res.status(500).json({ error: 'Failed to fetch stock data' });
  }
});

app.listen(PORT, () => {
  console.log(`CandL server running on port ${PORT}`);
});
