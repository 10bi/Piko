import { createHmac, randomUUID } from "node:crypto";

export function sendJson(response, statusCode, payload) {
  response.setHeader("Content-Type", "application/json; charset=utf-8");
  response.setHeader("Cache-Control", "no-store");
  response.setHeader("X-Content-Type-Options", "nosniff");
  return response.status(statusCode).json(payload);
}

export function getSessionId(request) {
  const value = request.headers["x-piko-session"];
  return typeof value === "string" && /^[0-9a-f-]{36}$/i.test(value) ? value : null;
}

export function getOrCreateSessionId(request, response) {
  const sessionId = getSessionId(request) || randomUUID();
  if (!getSessionId(request)) response.setHeader("X-Piko-Session", sessionId);
  return sessionId;
}

export function getIpHash(request) {
  const secret = process.env.IP_HASH_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("IP_HASH_SECRET must contain at least 32 characters.");
  }

  const forwarded = request.headers["x-vercel-forwarded-for"]
    || request.headers["x-real-ip"]
    || request.headers["x-forwarded-for"];
  const address = typeof forwarded === "string" ? forwarded.split(",")[0].trim() : "";

  if (!address) throw new Error("Unable to determine request IP address.");
  return createHmac("sha256", secret).update(address).digest("hex");
}

export async function readJson(request) {
  if (request.body && typeof request.body === "object") return request.body;
  const chunks = [];
  for await (const chunk of request) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  if (!chunks.length) return {};
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}

export function methodNotAllowed(response, methods) {
  response.setHeader("Allow", methods.join(", "));
  return sendJson(response, 405, { error: "Method not allowed." });
}

export function handleError(response, error) {
  console.error("Piko API error:", error);
  return sendJson(response, 500, { error: "An unexpected server error occurred." });
}
