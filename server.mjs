import { createServer } from "node:http";
import next from "next";
import { sendServerError } from "./server/error-response.mjs";
import { withRateLimit } from "./server/rate-limit.mjs";

const hostname = process.env.LISTEN_HOST || "0.0.0.0";
const port = Number(process.env.PORT || 43123);
const app = next({ dev: false, hostname, port });
await app.prepare();

// Check the TCP peer before Next.js turns the request into a Web Request.
const handle = withRateLimit(app.getRequestHandler(), {
  trustedProxy: process.env.RATE_LIMIT_TRUSTED_PROXY ?? "127.0.0.1",
});
const server = createServer(async (req, res) => {
  try {
    await handle(req, res);
  } catch (error) {
    console.error(error);
    if (res.headersSent) return res.destroy();
    sendServerError(req, res, 500, { "Cache-Control": "no-store" });
  }
});

server.listen(port, hostname, () => {
  console.log(`PagasTú listening on http://${hostname}:${port}`);
});
