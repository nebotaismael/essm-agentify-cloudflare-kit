// Read-only cross-origin bridge actions for Example Companion
import { SITE_DATA } from "../site-data.js";

const CALLERS = ["*"];

export function registerActions(actions) {
  actions.register({
    name: "get_site_overview",
    description: "Read public overview, capabilities, and links for Example Companion. Changes nothing.",
    effect: "read",
    availability: "bridge",
    callerOrigins: CALLERS,
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    execute: () => ({
      title: SITE_DATA.title,
      mode: SITE_DATA.mode,
      description: SITE_DATA.description,
      excerpt: SITE_DATA.excerpt,
      sourceUrl: SITE_DATA.sourceUrl,
      targetUrl: SITE_DATA.targetUrl,
      capabilities: SITE_DATA.capabilities,
      pricing: SITE_DATA.pricing,
    }),
  });
}
