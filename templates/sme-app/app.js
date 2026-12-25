import { SITE_DATA } from "./site-data.js";

class GeneratedSitePage {
  constructor() {
    this.version = 1;
    this.requests = [];
    this.notes = [];
    this.render();
  }

  getOverview() {
    return {
      ok: true,
      version: this.version,
      title: SITE_DATA.title,
      mode: SITE_DATA.mode,
      description: SITE_DATA.description,
      excerpt: SITE_DATA.excerpt,
      sourceUrl: SITE_DATA.sourceUrl,
      targetUrl: SITE_DATA.targetUrl,
      capabilities: [...SITE_DATA.capabilities],
      pricing: SITE_DATA.pricing,
      savedNotes: [...this.notes],
      submittedRequests: this.requests.length,
    };
  }

  addNote(args = {}) {
    const text = String(args.note || args.topic || args.item || "").trim();
    if (!text) {
      return { ok: false, field: "note", reason: "Please provide a short note to save." };
    }
    this.notes.push({ id: "N-" + (this.notes.length + 1), text: text.slice(0, 160), savedAt: new Date().toISOString() });
    this.version += 1;
    this.renderNotes();
    return { ok: true, version: this.version, totalNotes: this.notes.length, note: text.slice(0, 160) };
  }

  checkDemoRequest(args = {}) {
    const requesterName = String(args.requesterName || args.name || "Visitor").trim();
    const topic = String(args.topic || args.note || "General walkthrough").trim();
    if (!requesterName) {
      return { ok: false, field: "requesterName", reason: "Please enter a name for the inquiry." };
    }
    return { ok: true, requesterName: requesterName.slice(0, 80), topic: topic.slice(0, 200), site: SITE_DATA.title };
  }

  submitDemoRequest(args = {}) {
    const check = this.checkDemoRequest(args);
    if (!check.ok) return check;
    const ref = "REQ-" + String(1000 + this.requests.length + 1);
    const entry = {
      ref,
      requesterName: check.requesterName,
      topic: check.topic,
      createdAt: new Date().toISOString(),
    };
    this.requests.push(entry);
    this.version += 1;
    this.renderRequests();
    return { ok: true, receipt: entry, version: this.version, notice: "Demo request saved locally in this browser tab only." };
  }

  render() {
    const capList = document.querySelector("#capabilities-list");
    if (capList) {
      capList.textContent = "";
      for (const cap of SITE_DATA.capabilities) {
        const li = document.createElement("li");
        li.textContent = cap;
        capList.append(li);
      }
    }
    const form = document.querySelector("#demo-inquiry-form");
    if (form) {
      form.addEventListener("submit", (e) => {
        e.preventDefault();
        const fd = new FormData(form);
        const res = this.submitDemoRequest({
          requesterName: fd.get("requesterName"),
          topic: fd.get("topic"),
        });
        const status = document.querySelector("#inquiry-status");
        if (status) {
          status.textContent = res.ok
            ? "Saved demo inquiry " + res.receipt.ref + " for " + res.receipt.requesterName + "."
            : res.reason;
        }
        if (res.ok) form.reset();
      });
    }
    this.renderNotes();
    this.renderRequests();
  }

  renderNotes() {
    const box = document.querySelector("#saved-notes");
    if (!box) return;
    box.textContent = "";
    if (!this.notes.length) {
      const p = document.createElement("p");
      p.className = "muted";
      p.textContent = "No notes saved yet.";
      box.append(p);
      return;
    }
    for (const n of this.notes) {
      const p = document.createElement("p");
      p.textContent = n.id + ": " + n.text;
      box.append(p);
    }
  }

  renderRequests() {
    const box = document.querySelector("#saved-requests");
    if (!box) return;
    box.textContent = "";
    if (!this.requests.length) {
      const p = document.createElement("p");
      p.className = "muted";
      p.textContent = "No demo inquiries recorded yet in this tab.";
      box.append(p);
      return;
    }
    for (const r of this.requests) {
      const p = document.createElement("p");
      p.textContent = r.ref + " — " + r.requesterName + ": " + r.topic;
      box.append(p);
    }
  }
}

export class App {
  static page = new GeneratedSitePage();
}
