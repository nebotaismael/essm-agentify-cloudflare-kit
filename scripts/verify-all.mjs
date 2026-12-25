#!/usr/bin/env node
// scripts/verify-all.mjs — Runs Open Agentic Web conformance checks on one or more live URLs
import { spawnSync } from "node:child_process";
import path from "node:path";

const agenticWebDir = process.argv[3] || "/opt/agentic-web";
const targetUrl = process.argv[2] || "https://agentify.essm.cloud/";
const checker = path.join(agenticWebDir, "conformance", "check_site.mjs");

const args = [checker, targetUrl];
if (process.env.CHROME_PATH) {
  args.push("--chrome", process.env.CHROME_PATH);
}

console.log(`Running Stage 1 conformance check: node ${args.join(" ")}`);
const res = spawnSync(process.execPath, args, { stdio: "inherit", env: process.env });
process.exit(res.status ?? 1);
