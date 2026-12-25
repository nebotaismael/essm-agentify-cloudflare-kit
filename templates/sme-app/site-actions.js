// Grounded website_* action registrations for Example SME App
import { App } from "./app.js";

export function registerActions(actions) {
  actions.register({
    name: "get_site_overview",
    description: "Read the Example SME App catalog, capabilities, links, and current demo requests. Call this before answering questions about offerings or pricing.",
    effect: "read",
    inputSchema: {"type":"object","properties":{},"required":[],"additionalProperties":false},
    execute: (args) => ({ ...App.page.getOverview(), query: args?.query || args?.topic || '' }),
  });

  actions.register({
    name: "submit_demo_request",
    description: "Submit a non-binding demo inquiry for Example SME App after the visitor confirms in the browser dialog.",
    effect: "irreversible",
    inputSchema: {"type":"object","properties":{"requesterName":{"type":"string","description":"Visitor name for the demo inquiry."},"topic":{"type":"string","description":"Feature, service, or workflow the visitor wants to explore."}},"required":["requesterName","topic"],"additionalProperties":false},
    execute: (args) => App.page.submitDemoRequest(args),
  });
}
