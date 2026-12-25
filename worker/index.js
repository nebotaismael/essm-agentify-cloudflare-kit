// Cloudflare Worker template for Open Agentic Websites (MVP Profile 0.3)
// Provides CORS headers on public agentic files, strict CSP on HTML, SSRF-safe /api/inspect-url,
// and KV-backed /api/publish with secret/placeholder rejection.

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, HEAD, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

const HTML_CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: https:",
  "connect-src 'self' https:",
  "frame-src 'self' https:",
  "worker-src 'self' blob:",
  "font-src 'self' data:",
  "object-src 'none'",
  "base-uri 'self'",
].join("; ");

const SLUG_RE = /^[a-z0-9][a-z0-9-]{2,40}$/;
const RESERVED_SLUGS = new Set(["lab", "pharmacy", "api", "runtime", "admin", "static", "www"]);
const SECRET_PATTERNS = [
  /\bsk-(?:proj-|or-)?[A-Za-z0-9_-]{16,}/,
  /\botk_[A-Za-z0-9_-]{12,}|\botari_[A-Za-z0-9_-]{12,}/,
  /\bAIza[0-9A-Za-z_-]{20,}/,
  /\bgh[pousr]_[A-Za-z0-9]{20,}/,
  /\bAKIA[0-9A-Z]{16}\b/,
];

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".txt": "text/plain; charset=utf-8",
};

function mimeOf(path) {
  const dot = path.lastIndexOf(".");
  return MIME[dot >= 0 ? path.slice(dot).toLowerCase() : ""] || "application/octet-stream";
}

function isPublicAgenticFile(pathname) {
  return (
    pathname === "/agent-manifest.json" ||
    pathname === "/links.json" ||
    pathname === "/agent-mcp.json" ||
    pathname.endsWith(".network.json") ||
    pathname.startsWith("/.well-known/") ||
    pathname.startsWith("/bridge/") ||
    pathname.startsWith("/runtime/") ||
    pathname.endsWith(".js") ||
    pathname.endsWith(".json")
  );
}

function isBlockedHostname(hostname) {
  const h = hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (!h || h === "localhost" || h.endsWith(".local") || h.endsWith(".internal")) return true;
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(h)) return true;
  if (h.includes(":")) return true;
  return false;
}

function jsonResponse(obj, status = 200, extra = {}) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", ...extra },
  });
}

async function handleInspectUrl(request) {
  const { url: rawUrl } = await request.json().catch(() => ({}));
  let parsed;
  try {
    parsed = new URL(String(rawUrl || ""));
  } catch {
    return jsonResponse({ ok: false, error: "Invalid URL" }, 400);
  }
  if (parsed.protocol !== "https:" || isBlockedHostname(parsed.hostname)) {
    return jsonResponse({ ok: false, error: "Only public https:// hostnames are allowed." }, 400);
  }
  const resp = await fetch(parsed.href, {
    redirect: "manual",
    headers: { "User-Agent": "Agentify-Web-Kit/1.0" },
    signal: AbortSignal.timeout(5000),
  });
  if (!resp.ok) {
    return jsonResponse({ ok: false, error: `Upstream returned ${resp.status}` }, 502);
  }
  const html = (await resp.text()).slice(0, 512 * 1024);
  const title = (html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] || parsed.hostname).replace(/\s+/g, " ").trim().slice(0, 140);
  const description = (html.match(/<meta[^>]+name=["']description["'][^>]+content=["']([\s\S]*?)["']/i)?.[1] || "").trim().slice(0, 300);
  return jsonResponse({ ok: true, url: rawUrl, finalUrl: parsed.href, title, description });
}

async function handlePublish(request, env) {
  const payload = await request.json().catch(() => null);
  const slug = String(payload?.slug || "").toLowerCase().trim();
  if (!SLUG_RE.test(slug) || RESERVED_SLUGS.has(slug)) {
    return jsonResponse({ ok: false, error: "Invalid or reserved slug." }, 400);
  }
  const files = payload?.files;
  if (!files || typeof files !== "object") {
    return jsonResponse({ ok: false, error: "Missing files object." }, 400);
  }
  let total = 0;
  for (const [k, v] of Object.entries(files)) {
    if (typeof v !== "string" || k.startsWith("/") || k.includes("..")) {
      return jsonResponse({ ok: false, error: `Invalid entry: ${k}` }, 400);
    }
    total += new TextEncoder().encode(v).length;
    if (total > 512 * 1024) {
      return jsonResponse({ ok: false, error: "Bundle exceeds 512 KB." }, 400);
    }
    if (SECRET_PATTERNS.some((re) => re.test(v))) {
      return jsonResponse({ ok: false, error: `Secret pattern detected in ${k}.` }, 400);
    }
  }
  await env.AGENTIC_BUNDLES.put(`site:${slug}`, JSON.stringify(files));
  return jsonResponse({ ok: true, slug, url: `https://${slug}.agentic.example/` });
}

export default {
  async fetch(request, env) {
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }
    const url = new URL(request.url);
    if (url.pathname === "/api/inspect-url" && request.method === "POST") {
      return handleInspectUrl(request);
    }
    if (url.pathname === "/api/publish" && request.method === "POST") {
      return handlePublish(request, env);
    }

    // Multi-tenant lookup: <slug>.agentic.<domain>
    const slug = url.hostname.split(".")[0];
    const bundleRaw = await env.AGENTIC_BUNDLES.get(`site:${slug}`);
    if (!bundleRaw) {
      return new Response("Site not found", { status: 404, headers: CORS_HEADERS });
    }
    const files = JSON.parse(bundleRaw);
    const rel = url.pathname === "/" || url.pathname.endsWith("/") ? `${url.pathname}index.html`.replace(/^\/+/, "") : url.pathname.replace(/^\/+/, "");
    const body = files[rel];
    if (body === undefined) {
      return new Response("Not found", { status: 404, headers: CORS_HEADERS });
    }
    const headers = { "Content-Type": mimeOf(rel), "X-Content-Type-Options": "nosniff" };
    if (isPublicAgenticFile(url.pathname)) {
      Object.assign(headers, CORS_HEADERS, { "Cache-Control": "public, max-age=60" });
    } else if (rel.endsWith(".html")) {
      headers["Content-Security-Policy"] = HTML_CSP;
    }
    return new Response(body, { status: 200, headers });
  },
};
