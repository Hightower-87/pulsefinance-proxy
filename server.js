const https = require('https');
const http = require('http');

const PORT = process.env.PORT || 3000;

function fetchUrl(url) {
  return new Promise((resolve, reject) => {
    const mod = url.startsWith('https') ? https : http;
    const req = mod.get(url, {
      headers: {
        'User-Agent': 'PulseFinance/4.0 (personal dashboard)',
        'Accept': 'application/json'
      },
      timeout: 10000
    }, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => resolve({ status: res.statusCode, body: data }));
    });
    req.on('error', reject);
    req.on('timeout', () => { req.destroy(); reject(new Error('Request timed out')); });
  });
}

const server = http.createServer(async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Content-Type', 'application/json');

  if (req.method === 'OPTIONS') { res.writeHead(204); res.end(); return; }

  const url = new URL(req.url, `http://localhost:${PORT}`);

  if (url.pathname === '/health') {
    res.writeHead(200);
    res.end(JSON.stringify({ status: 'ok', service: 'PulseFinance Reddit proxy' }));
    return;
  }

  if (url.pathname === '/reddit') {
    const sub = url.searchParams.get('sub');
    const feed = url.searchParams.get('feed') || 'hot';
    const limit = url.searchParams.get('limit') || '50';

    if (!sub) {
      res.writeHead(400);
      res.end(JSON.stringify({ error: 'Missing ?sub= parameter' }));
      return;
    }

    const allowed = ['hot','new','rising','top'];
    if (!allowed.includes(feed)) {
      res.writeHead(400);
      res.end(JSON.stringify({ error: 'Invalid feed type' }));
      return;
    }

    try {
      const redditUrl = `https://www.reddit.com/r/${encodeURIComponent(sub)}/${feed}.json?limit=${limit}&t=day`;
      const result = await fetchUrl(redditUrl);

      if (result.status !== 200) {
        res.writeHead(result.status);
        res.end(JSON.stringify({ error: `Reddit returned ${result.status}` }));
        return;
      }

      res.writeHead(200);
      res.end(result.body);
    } catch (e) {
      res.writeHead(500);
      res.end(JSON.stringify({ error: e.message }));
    }
    return;
  }

  res.writeHead(404);
  res.end(JSON.stringify({ error: 'Not found. Use /reddit?sub=wallstreetbets&feed=hot' }));
});

server.listen(PORT, () => {
  console.log(`PulseFinance proxy running on port ${PORT}`);
});
