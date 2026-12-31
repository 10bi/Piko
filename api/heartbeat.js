import { getSql } from "../lib/db.js";
import { getIpHash, getSessionId, handleError, methodNotAllowed, sendJson } from "../lib/http.js";

export default async function handler(request, response) {
  if (request.method !== "POST") return methodNotAllowed(response, ["POST"]);

  try {
    const sessionId = getSessionId(request);
    if (!sessionId) return sendJson(response, 401, { error: "Register before sending a heartbeat." });

    const sql = getSql();
    const result = await sql`
      UPDATE piko_users
      SET last_seen = NOW(), ip_hash = ${getIpHash(request)}
      WHERE session_id = ${sessionId}::uuid
      RETURNING session_id
    `;

    if (!result.length) return sendJson(response, 404, { error: "Piko session was not found." });
    return sendJson(response, 200, { success: true });
  } catch (error) {
    return handleError(response, error);
  }
}
