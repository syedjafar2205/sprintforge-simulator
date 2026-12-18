#!/usr/bin/env node
/**
 * Zero-dependency HTTP load test for RoleLoop endpoints.
 * Measures normal vs peak latency (p50 / p95 / p99 / max) and error rate.
 *
 * Usage:
 *   node scripts/load-test.mjs --url http://localhost:3122/api/health --normal 5 --peak 25 --duration 5
 */
import http from "node:http";
import https from "node:https";

function parseArgs(argv) {
  const args = {
    url: "http://localhost:3122/api/health",
    normal: 5,
    peak: 25,
    durationSec: 5,
  };
  for (let i = 2; i < argv.length; i += 1) {
    const flag = argv[i];
    const next = argv[i + 1];
    if (flag === "--url" && next) {
      args.url = next;
      i += 1;
    } else if (flag === "--normal" && next) {
      args.normal = Math.max(1, Number(next) || 5);
      i += 1;
    } else if (flag === "--peak" && next) {
      args.peak = Math.max(1, Number(next) || 25);
      i += 1;
    } else if (flag === "--duration" && next) {
      args.durationSec = Math.max(1, Number(next) || 5);
      i += 1;
    }
  }
  return args;
}

function sendOne(targetUrl) {
  const started = performance.now();
  const lib = targetUrl.startsWith("https:") ? https : http;
  return new Promise((resolve) => {
    const req = lib.get(targetUrl, { timeout: 10_000 }, (res) => {
      res.resume();
      res.on("end", () => {
        resolve({
          ok: (res.statusCode ?? 500) >= 200 && (res.statusCode ?? 500) < 400,
          status: res.statusCode ?? 0,
          ms: performance.now() - started,
        });
      });
    });
    req.on("error", () => {
      resolve({ ok: false, status: 0, ms: performance.now() - started });
    });
    req.on("timeout", () => {
      req.destroy();
      resolve({ ok: false, status: 0, ms: performance.now() - started });
    });
  });
}

function percentile(sorted, p) {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1);
  return sorted[idx];
}

async function runPhase(label, url, concurrency, durationSec) {
  const latencies = [];
  let total = 0;
  let errors = 0;
  let rateLimited = 0;
  const deadline = Date.now() + durationSec * 1000;

  async function worker() {
    while (Date.now() < deadline) {
      const r = await sendOne(url);
      total += 1;
      latencies.push(r.ms);
      if (r.status === 429) rateLimited += 1;
      else if (!r.ok) errors += 1;
    }
  }

  const phaseStart = performance.now();
  await Promise.all(Array.from({ length: concurrency }, () => worker()));
  const elapsedSec = Math.max(0.001, (performance.now() - phaseStart) / 1000);
  latencies.sort((a, b) => a - b);

  return {
    phase: label,
    concurrency,
    totalRequests: total,
    rps: Number((total / elapsedSec).toFixed(1)),
    p50Ms: Number(percentile(latencies, 50).toFixed(1)),
    p95Ms: Number(percentile(latencies, 95).toFixed(1)),
    p99Ms: Number(percentile(latencies, 99).toFixed(1)),
    maxMs: Number((latencies[latencies.length - 1] ?? 0).toFixed(1)),
    rateLimited,
    errorRatePct: total > 0 ? Number(((errors / total) * 100).toFixed(2)) : 0,
  };
}

const opts = parseArgs(process.argv);
console.log(`Testing ${opts.url} (${opts.durationSec}s per phase)...`);
const normal = await runPhase("normal", opts.url, opts.normal, opts.durationSec);
const peak = await runPhase("peak", opts.url, opts.peak, opts.durationSec);
console.table([normal, peak]);
if (normal.errorRatePct > 1 || peak.errorRatePct > 5) {
  process.exitCode = 1;
}
