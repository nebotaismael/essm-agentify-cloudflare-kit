import { App } from "./app.js";

export class AssistantMount {
  static GREETING = "Hi! I am the Example SME App assistant. I can answer questions from this site's published details and help submit a confirmed request.";

  static DIALOGS = {
  "submit_demo_request": {
    "title": "Confirm submit demo request?",
    "sentence": "This will run submit_demo_request on Example SME App with the details below.",
    "confirm": "Confirm submit demo request",
    "decline": "Don't run"
  }
};

  static async start() {
    const status = document.querySelector("#assistant-status");
    const siteBase = new URL("./", import.meta.url).href;
    try {
      const { boot } = await import("./runtime/index.js");
      const booted = await boot("#agent-app", {
        originUrl: siteBase,
        sandboxWorkerUrl: new URL("runtime/sandbox-worker.js", siteBase).href,
      });
      AssistantMount.engine = booted.engine;
      AssistantMount.defaultReview = booted.engine.onActionConfirm;
      booted.engine.onActionConfirm = AssistantMount.review;
      AssistantMount.defaultConsent = booted.engine.onConsent;
      booted.engine.onConsent = AssistantMount.consent;
      const needsKey = !booted.engine.mockLLM && !booted.engine.publisherFundedLLM && (!booted.engine.byokKey || booted.engine.byokKey === "demo");
      status.textContent = needsKey
        ? "Assistant needs your AI provider key. Add it in AI model settings below."
        : "Assistant connected to this page.";
      if (!needsKey) AssistantMount.greet();
      return booted.engine;
    } catch (err) {
      status.textContent = "The assistant could not load. You can still use the page directly.";
      console.error("Assistant startup failed", err);
      return null;
    }
  }

  static greet() {
    const first = document.querySelector("#ns-msgs .ns-msg.bot");
    if (first) first.textContent = AssistantMount.GREETING;
  }

  static async review(items) {
    const pageOrigin = new URL(document.URL).origin;
    if (items.length === 1 && items[0].origin === pageOrigin && Object.hasOwn(AssistantMount.DIALOGS, items[0].action)) {
      const item = items[0];
      const check = App.page.checkDemoRequest(item.arguments || {});
      if (!check.ok) throw new Error(check.reason);
      const confirmed = await new Promise((resolve) => {
        const dialog = document.createElement("dialog");
        dialog.className = "assistant-review";
        dialog.setAttribute("aria-labelledby", "assistant-review-title");
        const meta = AssistantMount.DIALOGS[item.action];
        const h2 = document.createElement("h2");
        h2.id = "assistant-review-title";
        h2.textContent = meta.title;
        h2.tabIndex = -1;
        h2.autofocus = true;
        const p = document.createElement("p");
        p.textContent = meta.sentence;
        const dl = document.createElement("dl");
        for (const [k, v] of Object.entries(item.arguments || {})) {
          const dt = document.createElement("dt");
          dt.textContent = k;
          const dd = document.createElement("dd");
          dd.textContent = String(v);
          dl.append(dt, dd);
        }
        const okBtn = document.createElement("button");
        okBtn.textContent = meta.confirm;
        okBtn.addEventListener("click", () => dialog.close("confirm"));
        const noBtn = document.createElement("button");
        noBtn.className = "assistant-decline";
        noBtn.textContent = meta.decline;
        noBtn.addEventListener("click", () => dialog.close("decline"));
        dialog.addEventListener("close", () => {
          dialog.remove();
          resolve(dialog.returnValue === "confirm");
        });
        dialog.append(h2, p, dl, okBtn, noBtn);
        document.body.append(dialog);
        dialog.showModal();
      });
      if (document.activeElement === document.body) document.querySelector("#ns-input")?.focus();
      return confirmed;
    }
    return AssistantMount.defaultReview(items);
  }

  static async consent(info) {
    const decision = await AssistantMount.defaultConsent(info);
    if (document.activeElement === document.body) document.querySelector("#ns-input")?.focus();
    return decision;
  }
}

if (typeof window !== "undefined") {
  await AssistantMount.start();
}
