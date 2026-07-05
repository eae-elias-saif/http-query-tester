# HTTP QUERY Tester

A lightweight tool for exploring the new **HTTP QUERY method** ([RFC 10008](https://www.rfc-editor.org/info/rfc10008)), published in Jun 2026.

![HTTP QUERY Tester UI](screenshot.png)

Comes in two flavours: a **CLI client** and a **browser-based UI** — both zero-dependency, pure Node.js and vanilla HTML.

---

## What is the QUERY method?

QUERY fills a long-standing gap in HTTP:

| Method | Body | Safe | Idempotent | Cacheable |
|--------|------|------|------------|-----------|
| GET    | No   | Yes  | Yes        | Yes       |
| POST   | Yes  | No   | No         | No        |
| **QUERY** | **Yes** | **Yes** | **Yes** | **Yes** |

When you need to send complex search parameters (filters, nested criteria, SQL, JSONPath…) that don't fit in a URL, you've historically had to abuse POST — losing safety and idempotency guarantees in the process. QUERY solves that.

RFC 10008 also introduces two new headers:
- **`Accept-Query`** — server advertises QUERY support and acceptable media types
- **`Content-Location`** — server returns an equivalent GET URL so the result can be bookmarked or cached

---

## Files

```
.
├── client.js    # CLI HTTP testing tool (defaults to QUERY)
├── server.js    # Demo server implementing RFC 10008
└── index.html   # Browser-based UI (no build step)
```

**No npm install needed.** Everything uses Node.js built-in modules.

---

## Quick start

**1. Clone the repo**
```bash
git clone https://github.com/eae-elias-saif/http-query-project.git
cd http-query-project
```

**2. Start the demo server**
```bash
node server.js
# Demo server running on http://localhost:3000
```

**3a. Use the web UI**

Open `index.html` directly in your browser. Pick an example from the quick-load buttons and hit **Send** (or `Cmd+Enter`).

**3b. Use the CLI client**
```bash
node client.js http://localhost:3000/search -d '{"category":"fruit"}'
```

---

## CLI usage

```
node client.js <url> [options]

Options:
  -X, --method <method>       HTTP method (default: QUERY)
  -H, --header <key: value>   Add a request header (repeatable)
  -d, --data <body>           Request body
  -t, --type <content-type>   Content-Type shorthand (default: application/json)
  -h, --help                  Show help
```

### Examples

```bash
# QUERY — search by category
node client.js http://localhost:3000/search -d '{"category":"fruit"}'

# QUERY — price filter with limit
node client.js http://localhost:3000/search -d '{"maxPrice":1.00,"limit":3}'

# QUERY — with a different content type
node client.js http://localhost:3000/search \
  -d 'SELECT * FROM items WHERE category = "fruit"' \
  -t application/sql

# Regular GET
node client.js http://localhost:3000/items -X GET

# POST with auth header
node client.js https://api.example.com/data \
  -X POST \
  -d '{"name":"test"}' \
  -H 'Authorization: Bearer <token>'
```

The client highlights `Accept-Query` and `Content-Location` in the output so you can see RFC 10008 semantics in action.

---

## Demo server endpoints

| Method | Path | Description |
|--------|------|-------------|
| `GET` | `/items` | List all items |
| `QUERY` | `/search` | RFC 10008 query (JSON body) |
| `GET` | `/search?...` | Equivalent GET (via `Content-Location`) |

Supported query fields: `name`, `category`, `minPrice`, `maxPrice`, `limit`

```bash
# Example request body for QUERY /search
{
  "category": "fruit",
  "minPrice": 0.5,
  "limit": 2
}
```

The server responds with `Content-Location: /search?category=fruit&minPrice=0.5&limit=2` — the equivalent GET URL you could bookmark or cache.

---

## Why this matters

QUERY has been a long-requested addition to HTTP. GraphQL, ElasticSearch, and many internal search APIs have been sending bodies over GET (technically invalid) or using POST and giving up cacheability. RFC 10008 gives those use cases a proper, standards-backed home.

Browser support is not yet available via `fetch()`, but HTTP clients (Node.js, curl, etc.) work today since they allow arbitrary method names.

---

## Requirements

- Node.js 18+ (uses `URL`, `??=`, top-level `await`)
- A modern browser for `index.html`

---

## License

MIT
