#!/usr/bin/env node
'use strict';

// Demo server that implements the QUERY method (RFC 10008).
// Useful for testing client.js locally since most public APIs don't support QUERY yet.

const http = require('http');

const PORT = process.env.PORT ?? 3000;

const ITEMS = [
  { id: 1, name: 'apple',  category: 'fruit',     price: 0.99 },
  { id: 2, name: 'banana', category: 'fruit',     price: 0.49 },
  { id: 3, name: 'carrot', category: 'vegetable', price: 0.79 },
  { id: 4, name: 'daikon', category: 'vegetable', price: 1.29 },
  { id: 5, name: 'elderberry', category: 'fruit', price: 3.49 },
];

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on('data', c => chunks.push(c));
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

function parseQuery(raw) {
  try { return JSON.parse(raw); }
  catch { return null; }
}

function filterItems(query) {
  let results = [...ITEMS];
  if (query.category) results = results.filter(i => i.category === query.category);
  if (query.name)     results = results.filter(i => i.name.includes(query.name));
  if (query.maxPrice) results = results.filter(i => i.price <= Number(query.maxPrice));
  if (query.minPrice) results = results.filter(i => i.price >= Number(query.minPrice));
  if (query.limit)    results = results.slice(0, Number(query.limit));
  return results;
}

function json(res, status, body) {
  const payload = JSON.stringify(body, null, 2);
  res.writeHead(status, {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*',
  });
  res.end(payload);
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);
  const method = req.method;

  console.log(`${new Date().toISOString()}  ${method} ${req.url}`);

  // Advertise QUERY support on every response
  res.setHeader('Accept-Query', 'application/json');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, PATCH, QUERY, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (method === 'OPTIONS') { res.writeHead(204); res.end(); return; }

  // GET /items  — list all items
  if (method === 'GET' && url.pathname === '/items') {
    return json(res, 200, { items: ITEMS, total: ITEMS.length });
  }

  // QUERY /search  — RFC 10008 query endpoint
  if (method === 'QUERY' && url.pathname === '/search') {
    const ct = req.headers['content-type'] ?? '';
    if (!ct) {
      return json(res, 400, { error: 'Content-Type required for QUERY requests' });
    }
    if (!ct.includes('application/json')) {
      return json(res, 415, { error: `Unsupported media type: ${ct}. Expected application/json` });
    }

    const raw = await readBody(req);
    if (!raw.trim()) {
      return json(res, 400, { error: 'Request body is required for QUERY' });
    }

    const query = parseQuery(raw);
    if (!query) {
      return json(res, 400, { error: 'Invalid JSON in request body' });
    }

    const results = filterItems(query);

    // RFC 10008: response may include Content-Location pointing to equivalent GET resource
    const qs = new URLSearchParams(
      Object.fromEntries(Object.entries(query).map(([k, v]) => [k, String(v)]))
    ).toString();
    res.setHeader('Content-Location', `/search?${qs}`);

    return json(res, 200, {
      query,
      results,
      total: results.length,
    });
  }

  // GET /search  — equivalent GET endpoint (for Content-Location redirect support)
  if (method === 'GET' && url.pathname === '/search') {
    const query = Object.fromEntries(url.searchParams.entries());
    const results = filterItems(query);
    return json(res, 200, { query, results, total: results.length });
  }

  // 404
  json(res, 404, { error: `No route: ${method} ${url.pathname}` });
});

server.listen(PORT, () => {
  console.log(`\nDemo server running on http://localhost:${PORT}`);
  console.log('Endpoints:');
  console.log('  GET    /items         — list all items');
  console.log('  QUERY  /search        — RFC 10008 query (body: JSON)');
  console.log('  GET    /search?...    — equivalent GET (via Content-Location)');
  console.log('\nSupported query fields: name, category, minPrice, maxPrice, limit\n');
});
