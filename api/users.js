import { getSql } from "../lib/db.js";
import { getIpHash, getSessionId, handleError, methodNotAllowed, sendJson } from "../lib/http.js";

export default async function handler(request, response) {
  if (request.method !== "GET") return methodNotAllowed(response, ["GET"]);

  try {
    if (!getSessionId(request)) return sendJson(response, 401, { error: "Register before loading participants." });
    const sql = getSql();
    const users = await sql`
      SELECT session_id AS "sessionId", display_name AS "displayName", last_seen AS "lastSeen"
      FROM piko_users
      WHERE ip_hash = ${getIpHash(request)}
        AND last_seen > NOW() - INTERVAL '90 seconds'
      ORDER BY last_seen DESC
      LIMIT 100
    `;
    return sendJson(response, 200, { users });
  } catch (error) {
    return handleError(response, error);
  }
}
