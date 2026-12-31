import { getSql } from "../lib/db.js";
import { getIpHash, getOrCreateSessionId, handleError, methodNotAllowed, readJson, sendJson } from "../lib/http.js";

export default async function handler(request, response) {
  if (request.method !== "POST") return methodNotAllowed(response, ["POST"]);

  try {
    const body = await readJson(request);
    const displayName = typeof body.displayName === "string"
      ? body.displayName.trim().replace(/\s+/g, " ")
      : "";

    if (displayName.length < 2 || displayName.length > 32) {
      return sendJson(response, 400, { error: "Display name must be between 2 and 32 characters." });
    }

    const sessionId = getOrCreateSessionId(request, response);
    const sql = getSql();
    await sql`
      INSERT INTO piko_users (session_id, ip_hash, display_name, last_seen)
      VALUES (${sessionId}::uuid, ${getIpHash(request)}, ${displayName}, NOW())
      ON CONFLICT (session_id) DO UPDATE SET
        ip_hash = EXCLUDED.ip_hash,
        display_name = EXCLUDED.display_name,
        last_seen = NOW()
    `;

    return sendJson(response, 200, { success: true, sessionId, displayName });
  } catch (error) {
    if (error instanceof SyntaxError) return sendJson(response, 400, { error: "Invalid JSON request body." });
    return handleError(response, error);
  }
}
