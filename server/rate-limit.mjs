import { isIP } from "node:net";
import ipaddr from "ipaddr.js";

function validAddress(value) {
  // Zone identifiers are local to an interface, never part of a forwarded IP.
  return value && !value.includes("%") && isIP(value);
}

function clientKey(req, trustedProxy) {
  const peer = req.socket.remoteAddress;
  if (!peer) return "unknown";
  let address = ipaddr.process(peer);
  if (address.toString() === trustedProxy) {
    // Only the last hop is trusted to append or replace X-Forwarded-For.
    const forwarded = req.headers["x-forwarded-for"];
    const last = forwarded?.slice(forwarded.lastIndexOf(",") + 1).trim();
    if (validAddress(last)) address = ipaddr.process(last);
  }
  // IPv4-mapped addresses are already IPv4. Group IPv6 privacy addresses by /64.
  return address.kind() === "ipv6" ? address.parts.slice(0, 4).join(":") : address.toString();
}

// A token bucket represented by the time it will be full again. Rejected
// requests never extend the wait. Each class has its own bounded client map.
function bucket(perMinute, burst, maxClients) {
  const interval = 60_000 / perMinute;
  const fullAt = new Map();
  let sweepAt = 0;
  return (client, now) => {
    if (now >= sweepAt) {
      for (const [key, time] of fullAt) {
        if (time <= now) fullAt.delete(key);
      }
      sweepAt = now + 30_000;
    }
    // Share overflow capacity instead of evicting active clients under load.
    const key = fullAt.size >= maxClients && !fullAt.has(client) ? "overflow" : client;
    const next = Math.max(now, fullAt.get(key) ?? now) + interval;
    const wait = next - now - burst * interval;
    if (wait > 0) return Math.ceil(wait / 1000);
    fullAt.set(key, next);
    return 0;
  };
}

export function withRateLimit(handle, {
  trustedProxy,
  maxClients = 20_000,
  now = () => Math.floor(performance.now()),
} = {}) {
  if (trustedProxy && !validAddress(trustedProxy)) throw new Error("Invalid RATE_LIMIT_TRUSTED_PROXY");
  const proxy = trustedProxy && ipaddr.process(trustedProxy).toString();
  const pages = bucket(120, 40, maxClients);
  const expensive = bucket(30, 10, maxClients);
  const assets = bucket(1200, 150, maxClients);

  return (req, res) => {
    const path = URL.parse(req.url, "http://localhost")?.pathname ?? "/";
    let limit = pages;
    if (/^\/(?:buscar(?:\.rsc|\/|$)|og\/)/.test(path)) {
      limit = expensive;
    } else if (
      path.startsWith("/_next/static/") ||
      /^\/(?:pagastu|partidos|rastro)\/[\w-]+\.webp$/.test(path) ||
      path === "/favicon.ico" || path === "/icon.svg"
    ) {
      limit = assets;
    }

    const retryAfter = limit(clientKey(req, proxy), now());
    if (!retryAfter) return handle(req, res);
    res.writeHead(429, {
      "Cache-Control": "private, no-store",
      "Content-Type": "text/plain; charset=utf-8",
      "Retry-After": String(retryAfter),
    });
    res.end("Demasiadas solicitudes. Vuelve a intentarlo en unos segundos.");
  };
}
