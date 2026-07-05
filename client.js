#!/usr/bin/env node
'use strict';

const https = require('https');
const http = require('http');
const { URL } = require('url');

const c = {
  reset:  '\x1b[0m',
  bold:   '\x1b[1m',
  dim:    '\x1b[2m',
  green:  '\x1b[32m',
  yellow: '\x1b[33m',
  red:    '\x1b[31m',
  cyan:   '\x1b[36m',
  blue:   '\x1b[34m',
};

function statusColor(code) {
  if (code >= 200 && code < 300) return c.green;
  if (code >= 300 && code < 400) return c.yellow;
  return c.red;
}

function printHelp() {
  console.log(`
${c.bold}http-query — HTTP testing tool with QUERY method support${c.reset}
${c.dim}Based on RFC 10008${c.reset}

${c.bold}Usage:${c.reset}
  node client.js <url> [options]

${c.bold}Options:${c.reset}
  -X, --method <method>       HTTP method (default: QUERY)
  -H, --header <key: value>   Add a request header (repeatable)
  -d, --data <body>           Request body
  -t, --type <content-type>   Content-Type shorthand (default: application/json)
  -h, --help                  Show this help

${c.bold}Examples:${c.reset}
  # QUERY request (default)
  node client.js http://localhost:3000/search -d '{"q":"test","limit":5}'

  # GET request
  node client.js http://localhost:3000/items -X GET

  # POST with custom header
  node client.js http://localhost:3000/items -X POST -d '{"name":"foo"}' -H 'Authorization: Bearer token'

  # QUERY with SQL body
  node client.js http://localhost:3000/search -d 'SELECT * FROM items WHERE name = ?' -t application/sql
`);
}

function parseArgs(argv) {
  const args = { url: null, method: 'QUERY', headers: {}, body: null, type: 'application/json' };
  const raw = argv.slice(2);

  for (let i = 0; i < raw.length; i++) {
    const a = raw[i];
    if (a === '-h' || a === '--help')    { printHelp(); process.exit(0); }
    if (a === '-X' || a === '--method')  { args.method = raw[++i]?.toUpperCase() ?? args.method; continue; }
    if (a === '-d' || a === '--data')    { args.body = raw[++i]; continue; }
    if (a === '-t' || a === '--type')    { args.type = raw[++i]; continue; }
    if (a === '-H' || a === '--header')  {
      const h = raw[++i] ?? '';
      const sep = h.indexOf(':');
      if (sep > 0) args.headers[h.slice(0, sep).trim()] = h.slice(sep + 1).trim();
      continue;
    }
    if (!a.startsWith('-') && !args.url) { args.url = a; }
  }
  return args;
}

async function run() {
  const args = parseArgs(process.argv);

  if (!args.url) { printHelp(); process.exit(1); }

  let parsed;
  try { parsed = new URL(args.url); }
  catch { console.error(`${c.red}Invalid URL: ${args.url}${c.reset}`); process.exit(1); }

  const bodyBuf = args.body ? Buffer.from(args.body) : null;

  const reqHeaders = { ...args.headers };
  if (bodyBuf) {
    reqHeaders['Content-Type'] ??= args.type;
    reqHeaders['Content-Length'] = bodyBuf.length;
  }

  const transport = parsed.protocol === 'https:' ? https : http;
  const options = {
    hostname: parsed.hostname,
    port: parsed.port || (parsed.protocol === 'https:' ? 443 : 80),
    path: parsed.pathname + parsed.search,
    method: args.method,
    headers: reqHeaders,
  };

  console.log(`\n${c.bold}${c.cyan}→ ${args.method} ${args.url}${c.reset}`);
  if (bodyBuf) {
    const preview = args.body.length > 120 ? args.body.slice(0, 120) + '…' : args.body;
    console.log(`${c.dim}  body: ${preview}${c.reset}`);
  }
  if (Object.keys(reqHeaders).length) {
    for (const [k, v] of Object.entries(reqHeaders)) {
      console.log(`${c.dim}  ${k}: ${v}${c.reset}`);
    }
  }
  console.log();

  const startMs = Date.now();

  await new Promise((resolve, reject) => {
    const req = transport.request(options, (res) => {
      const sc = statusColor(res.statusCode);
      const elapsed = Date.now() - startMs;
      console.log(`${c.bold}${sc}HTTP ${res.statusCode} ${res.statusMessage}${c.reset}  ${c.dim}(${elapsed}ms)${c.reset}`);

      if (res.headers['accept-query']) {
        console.log(`${c.blue}  Accept-Query: ${res.headers['accept-query']}${c.reset}`);
      }

      console.log(`\n${c.bold}Response headers:${c.reset}`);
      for (const [k, v] of Object.entries(res.headers)) {
        console.log(`  ${c.cyan}${k}:${c.reset} ${v}`);
      }

      const chunks = [];
      res.on('data', chunk => chunks.push(chunk));
      res.on('end', () => {
        const raw = Buffer.concat(chunks).toString('utf8');
        if (!raw.trim()) { console.log(`\n${c.dim}(empty body)${c.reset}`); resolve(); return; }

        console.log(`\n${c.bold}Body:${c.reset}`);
        const ct = res.headers['content-type'] ?? '';
        if (ct.includes('json')) {
          try { console.log(JSON.stringify(JSON.parse(raw), null, 2)); }
          catch { console.log(raw); }
        } else {
          console.log(raw);
        }
        resolve();
      });
      res.on('error', reject);
    });

    req.on('error', (err) => {
      console.error(`${c.red}Request failed: ${err.message}${c.reset}`);
      reject(err);
    });

    if (bodyBuf) req.write(bodyBuf);
    req.end();
  });

  console.log();
}

run().catch(err => { console.error(err.message); process.exit(1); });
