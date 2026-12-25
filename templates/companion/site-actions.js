// Grounded website_* action registrations for Example Companion
import { App } from "./app.js";

export function registerActions(actions) {
  actions.register({
    name: "get_site_overview",
    description: "Read the published Example Companion overview, key sections, links, and capabilities. Call this before answering questions about the site.",
    effect: "read",
    inputSchema: {"type":"object","properties":{},"required":[],"additionalProperties":false},
    execute: (args) => ({ ...App.page.getOverview(), query: args?.query || args?.topic || '' }),
  });
}
