// validator.js — Reusable Open Agentic Web (MVP Profile 0.3 / Stage 1) Validator
// Shared between ESSM Agentify Studio (browser) and nebotaismael/essm-agentify-cloudflare-kit (Apache-2.0).

const SECRET_PATTERNS = [
  { name: "OpenAI/OpenRouter secret key", re: /\bsk-(?:proj-|or-)?[A-Za-z0-9_-]{16,}/ },
  { name: "Otari secret key", re: /\botk_[A-Za-z0-9_-]{12,}|\botari_[A-Za-z0-9_-]{12,}/ },
  { name: "Google AI Studio key", re: /\bAIza[0-9A-Za-z_-]{20,}/ },
  { name: "GitHub token", re: /\bgh[pousr]_[A-Za-z0-9]{20,}/ },
  { name: "AWS access key", re: /\bAKIA[0-9A-Z]{16}\b/ },
  { name: "Bearer token literal", re: /Bearer\s+[A-Za-z0-9._-]{24,}/ },
];

const PLACEHOLDER_RE = /\b(TODO|PLACEHOLDER|REPLACE_ME|INSERT_KEY)\b/;
const SLUG_RE = /^[a-z0-9][a-z0-9-]{2,40}$/;
const RESERVED_SLUGS = new Set(["lab", "pharmacy", "api", "runtime", "admin", "static", "www", "agentify", "studio", "mail"]);

/**
 * Validate a complete static agentic website bundle against Stage 1 rules.
 *
 * @param {Record<string, string>} files Map of relative file paths to text contents.
 * @param {{ slug?: string, strictSlug?: boolean }} [options]
 * @returns {{ passed: boolean, checks: Array<{ id: string, code: string, label: string, status: "pass"|"fail"|"warn", detail: string }>, errors: string[], warnings: string[] }}
 */
export function validateAgenticBundle(files, options = {}) {
  const checks = [];
  const errors = [];
  const warnings = [];

  const push = (id, code, label, status, detail) => {
    checks.push({ id, code, label, status, detail });
    if (status === "fail") errors.push(`${code} ${label}: ${detail}`);
    if (status === "warn") warnings.push(`${code} ${label}: ${detail}`);
  };

  if (!files || typeof files !== "object") {
    push("bundle.present", "B0", "Bundle files object present", "fail", "No bundle files provided.");
    return { passed: false, checks, errors, warnings };
  }

  // Slug check (when provided)
  if (options.slug !== undefined) {
    const slug = String(options.slug || "").trim();
    if (!SLUG_RE.test(slug)) {
      push("bundle.slug", "S0", "Valid origin slug", "fail", `Slug "${slug}" must match ^[a-z0-9][a-z0-9-]{2,40}$.`);
    } else if (options.strictSlug !== false && RESERVED_SLUGS.has(slug)) {
      push("bundle.slug", "S0", "Valid origin slug", "fail", `Slug "${slug}" is reserved.`);
    } else {
      push("bundle.slug", "S0", "Valid origin slug", "pass", `https://${slug}.agentic.essm.cloud/`);
    }
  }

  // Required files check
  const requiredFiles = ["index.html", "agent-manifest.json", "site.js", "site-actions.js", "bridge/bridge-actions.js"];
  const missing = requiredFiles.filter((f) => typeof files[f] !== "string" || !files[f].trim());
  const networkFiles = Object.keys(files).filter((f) => f.endsWith(".network.json") && !f.includes("/"));
  if (missing.length || networkFiles.length === 0) {
    const missList = [...missing, ...(networkFiles.length === 0 ? ["*.network.json"] : [])];
    push("bundle.files", "S1", "Required bundle artifacts present", "fail", `Missing: ${missList.join(", ")}`);
  } else {
    push("bundle.files", "S1", "Required bundle artifacts present", "pass", `${Object.keys(files).length} files including ${networkFiles[0]}`);
  }

  // Total size check (512 KB cap)
  const totalBytes = Object.values(files).reduce((sum, v) => sum + new TextEncoder().encode(String(v || "")).length, 0);
  if (totalBytes > 512 * 1024) {
    push("bundle.size", "B1", "Bundle size <= 512 KB", "fail", `Total size is ${Math.round(totalBytes / 1024)} KB.`);
  } else {
    push("bundle.size", "B1", "Bundle size <= 512 KB", "pass", `${(totalBytes / 1024).toFixed(1)} KB total.`);
  }

  // Path safety
  const badPaths = Object.keys(files).filter((p) => p.startsWith("/") || p.includes("..") || p.includes("\\") || p.includes("\0"));
  if (badPaths.length) {
    push("bundle.paths", "B2", "Relative safe file paths only", "fail", `Unsafe paths: ${badPaths.join(", ")}`);
  } else {
    push("bundle.paths", "B2", "Relative safe file paths only", "pass", "No absolute or traversal paths.");
  }

  // Parse agent-manifest.json
  let manifest = null;
  if (files["agent-manifest.json"]) {
    try {
      manifest = JSON.parse(files["agent-manifest.json"]);
      if (manifest && typeof manifest === "object" && !Array.isArray(manifest)) {
        push("manifest.read", "M1", "agent-manifest.json is valid JSON object", "pass", `Brand: ${manifest.brand || "(unnamed)"}`);
      } else {
        manifest = null;
        push("manifest.read", "M1", "agent-manifest.json is valid JSON object", "fail", "Manifest must be a JSON object.");
      }
    } catch (e) {
      push("manifest.read", "M1", "agent-manifest.json is valid JSON object", "fail", `JSON parse error: ${e.message}`);
    }
  }

  // Validate manifest fields
  let netEntry = null;
  if (manifest) {
    const nets = Array.isArray(manifest.networks) ? manifest.networks : [];
    netEntry = nets[0] || null;
    if (nets.length === 0 || !netEntry?.name || !netEntry?.front_man || !netEntry?.hocon) {
      push("manifest.networks", "M3", "Manifest lists network name, front_man, hocon", "fail", "networks[0] must specify name, front_man, and hocon.");
    } else {
      push("manifest.networks", "M3", "Manifest lists network name, front_man, hocon", "pass", `${netEntry.name} -> ${netEntry.front_man} (${netEntry.hocon})`);
    }

    const router = manifest.llm_router;
    const baseOk = typeof router?.base_url === "string" && router.base_url.startsWith("https://");
    const byokOk = typeof router?.byok_router === "string" && router.byok_router.startsWith("https://");
    if (baseOk || byokOk) {
      push("manifest.router", "M4", "Manifest specifies HTTPS LLM router", "pass", router.base_url || router.byok_router);
    } else {
      push("manifest.router", "M4", "Manifest specifies HTTPS LLM router", "fail", "llm_router.base_url or byok_router must use https://");
    }

    const pp = manifest.peer_policy;
    if (pp && typeof pp === "object" && ["closed", "allowlist", "open"].includes(pp.mode)) {
      const peers = Array.isArray(manifest.allowed_peers) ? manifest.allowed_peers : [];
      const badPeers = peers.filter((u) => typeof u !== "string" || !u.startsWith("https://"));
      if (badPeers.length) {
        push("manifest.peer_policy", "M5", "Manifest states valid peer policy & HTTPS peers", "fail", `Non-HTTPS allowed_peers: ${badPeers.join(", ")}`);
      } else {
        push("manifest.peer_policy", "M5", "Manifest states valid peer policy & HTTPS peers", "pass", `mode="${pp.mode}", ${peers.length} allowed peer(s)`);
      }
    } else {
      push("manifest.peer_policy", "M5", "Manifest states valid peer policy & HTTPS peers", "fail", "peer_policy.mode must be closed, allowlist, or open.");
    }

    if (manifest.actions?.bridge !== "./bridge/action-bridge.html") {
      push("manifest.bridge", "M6", "Manifest declares action bridge path", "warn", 'Expected actions.bridge = "./bridge/action-bridge.html" for cross-origin calling.');
    } else {
      push("manifest.bridge", "M6", "Manifest declares action bridge path", "pass", "./bridge/action-bridge.html");
    }
  }

  // Parse network JSON
  let network = null;
  const targetNetPath = netEntry?.hocon ? netEntry.hocon.replace(/^\.\//, "") : networkFiles[0];
  if (targetNetPath && files[targetNetPath]) {
    try {
      network = JSON.parse(files[targetNetPath]);
      if (network && typeof network === "object" && !Array.isArray(network)) {
        push("network.parse", "N3", "Resolved network JSON parses cleanly", "pass", targetNetPath);
      } else {
        network = null;
        push("network.parse", "N3", "Resolved network JSON parses cleanly", "fail", `${targetNetPath} must be a JSON object.`);
      }
    } catch (e) {
      push("network.parse", "N3", "Resolved network JSON parses cleanly", "fail", `${targetNetPath} JSON parse error: ${e.message}`);
    }
  } else if (targetNetPath) {
    push("network.parse", "N3", "Resolved network JSON parses cleanly", "fail", `Network file ${targetNetPath} not found in bundle.`);
  }

  if (network && manifest) {
    const tools = Array.isArray(network.tools) ? network.tools : [];
    const names = tools.map((t) => t?.name).filter(Boolean);
    const uniqueNames = new Set(names);
    if (names.length === 0 || uniqueNames.size !== names.length) {
      push("network.agents", "N5", "Unique agent/tool definitions", "fail", "Network must define one or more uniquely named agents.");
    } else {
      push("network.agents", "N5", "Unique agent/tool definitions", "pass", `${names.length} node(s) in network graph.`);
    }

    const frontMan = netEntry?.front_man;
    const frontAgent = tools.find((t) => t?.name === frontMan && !t?.toolbox);
    if (!frontAgent) {
      push("network.front_agent", "N6", "front_man exists in network", "fail", `front_man "${frontMan}" not found as an agent in ${targetNetPath}.`);
    } else {
      push("network.front_agent", "N6", "front_man exists in network", "pass", `front_man "${frontMan}" verified.`);
    }

    const hasInstr = tools.some((t) => typeof t?.instructions === "string" && t.instructions.trim().length >= 30);
    if (!hasInstr) {
      push("network.model", "N7", "Agents carry non-empty instructions", "fail", "At least one agent must have instructions (>= 30 chars).");
    } else {
      push("network.model", "N7", "Agents carry non-empty instructions", "pass", `Model default: ${network.llm_config?.model_name || "unset"}`);
    }

    // Check references & partner URLs
    const allRefs = new Set();
    const badPartners = [];
    for (const t of tools) {
      for (const ref of Array.isArray(t?.tools) ? t.tools : []) {
        if (typeof ref !== "string") continue;
        if (/^https?:\/\//.test(ref)) {
          if (!ref.startsWith("https://") || !/\/[A-Za-z0-9_%-]+$/.test(ref)) {
            badPartners.push(ref);
          }
        } else {
          allRefs.add(ref);
        }
      }
    }
    const missingRefs = [...allRefs].filter((r) => !uniqueNames.has(r));
    if (missingRefs.length) {
      push("network.references", "N8", "All referenced tools exist in network", "fail", `Unresolved tool refs: ${missingRefs.join(", ")}`);
    } else {
      push("network.references", "N8", "All referenced tools exist in network", "pass", `${allRefs.size} internal tool/agent reference(s) resolved.`);
    }

    if (badPartners.length) {
      push("network.peers", "N9", "Partner URLs use HTTPS and end in network name", "fail", `Invalid partner URLs: ${badPartners.join(", ")}`);
    } else {
      push("network.peers", "N9", "Partner URLs use HTTPS and end in network name", "pass", "All partner links valid.");
    }

    // Grounded capabilities
    const agentTools = Array.isArray(manifest.actions?.agentTools) ? manifest.actions.agentTools : [];
    if (agentTools.length === 0) {
      push("network.grounded", "N10", "Grounded website_* tools declared", "fail", "actions.agentTools must list at least one grounded action.");
    } else {
      const missingToolbox = agentTools.filter((a) => !uniqueNames.has(`website_${a}`));
      if (missingToolbox.length) {
        push("network.grounded", "N10", "Grounded website_* tools declared", "warn", `Missing toolbox entries for: ${missingToolbox.join(", ")}`);
      } else {
        push("network.grounded", "N10", "Grounded website_* tools declared", "pass", `${agentTools.length} grounded tool(s): ${agentTools.join(", ")}`);
      }
    }
  }

  // Validate site-actions.js effects
  const sa = files["site-actions.js"] || "";
  const hasBadEffect = /effect\s*:\s*["'](?!read|write|irreversible)[^"']+["']/.test(sa);
  if (hasBadEffect) {
    push("actions.effects", "A1", "Action effects strictly read/write/irreversible", "fail", "Found invalid effect value in site-actions.js.");
  } else if (sa) {
    push("actions.effects", "A1", "Action effects strictly read/write/irreversible", "pass", "All action effects valid.");
  }

  // Bridge safety: never expose write or irreversible to "*"
  const br = files["bridge/bridge-actions.js"] || "";
  const exposesWildcardWrite = /effect\s*:\s*["'](write|irreversible)["'][\s\S]{0,260}callerOrigins\s*:\s*\[[^\]]*["']\*["']/.test(br)
    || /callerOrigins\s*:\s*\[[^\]]*["']\*["'][\s\S]{0,260}effect\s*:\s*["'](write|irreversible)["']/.test(br);
  const exposesIrrevBridge = /effect\s*:\s*["']irreversible["']/.test(br);
  if (exposesWildcardWrite) {
    push("bridge.safety", "BR1", "Bridge exposes safe read-only actions only", "fail", "bridge/bridge-actions.js must NEVER expose write/irreversible actions to '*'.");
  } else if (exposesIrrevBridge) {
    push("bridge.safety", "BR1", "Bridge exposes safe read-only actions only", "warn", "bridge/bridge-actions.js contains an irreversible action; prefer read-only bridge exports.");
  } else {
    push("bridge.safety", "BR1", "Bridge exposes safe read-only actions only", "pass", "Read-only bridge boundary verified.");
  }

  // No inline script in index.html (strict CSP)
  const html = files["index.html"] || "";
  const inlineScriptRe = /<script(?![^>]*\bsrc=)[^>]*>[\s\S]*?<\/script>/i;
  if (html && inlineScriptRe.test(html)) {
    push("html.csp", "C1", "No inline <script> blocks (strict CSP)", "fail", "Move inline script logic from index.html into external ES module files.");
  } else if (html) {
    push("html.csp", "C1", "No inline <script> blocks (strict CSP)", "pass", "All scripts loaded from same-origin files.");
  }

  // Scan for secrets & TODO placeholders
  const secretHits = [];
  const placeholderHits = [];
  for (const [filePath, content] of Object.entries(files)) {
    const text = String(content || "");
    for (const pat of SECRET_PATTERNS) {
      if (pat.re.test(text)) {
        secretHits.push(`${filePath} (${pat.name})`);
      }
    }
    if (filePath !== "validator.js" && PLACEHOLDER_RE.test(text)) {
      placeholderHits.push(filePath);
    }
  }

  if (secretHits.length) {
    push("files.secrets", "F1", "No API keys or secrets in public files", "fail", `Secret pattern detected in: ${secretHits.join(", ")}`);
  } else {
    push("files.secrets", "F1", "No API keys or secrets in public files", "pass", "Zero secret patterns found.");
  }

  if (placeholderHits.length) {
    push("files.placeholders", "F2", "No TODO/PLACEHOLDER strings", "fail", `Unfinished placeholders in: ${placeholderHits.join(", ")}`);
  } else {
    push("files.placeholders", "F2", "No TODO/PLACEHOLDER strings", "pass", "Zero placeholder markers.");
  }

  return {
    passed: errors.length === 0,
    checks,
    errors,
    warnings,
  };
}
