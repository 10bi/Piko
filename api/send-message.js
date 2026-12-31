import { getSql } from "../lib/db.js";
import { getIpHash, getSessionId, handleError, methodNotAllowed, readJson, sendJson } from "../lib/http.js";

export default async function handler(request, response) {
  if (request.method !== "POST") return methodNotAllowed(response, ["POST"]);

  try {
    const sessionId = getSessionId(request);
    if (!sessionId) return sendJson(response, 401, { error: "Register before sending messages." });

    const body = await readJson(request);
    const message = typeof body.message === "string" ? body.message.trim() : "";
    const recipient = typeof body.recipientSessionId === "string" ? body.recipientSessionId : null;

    if (!message || message.length > 2000) {
      return sendJson(response, 400, { error: "Message must contain between 1 and 2000 characters." });
    }
    if (recipient && !/^[0-9a-f-]{36}$/i.test(recipient)) {
      return sendJson(response, 400, { error: "Invalid recipient session." });
    }
    if (recipient === sessionId) {
      return sendJson(response, 400, { error: "You cannot message yourself." });
    }

    const sql = getSql();
    const ipHash = getIpHash(request);
    const sender = await sql`
      SELECT session_id FROM piko_users
      WHERE session_id = ${sessionId}::uuid AND ip_hash = ${ipHash}
      LIMIT 1
    `;
    if (!sender.length) return sendJson(response, 401, { error: "Your session is not registered for this network." });

    if (recipient) {
      const target = await sql`
        SELECT session_id FROM piko_users
        WHERE session_id = ${recipient}::uuid AND ip_hash = ${ipHash}
          AND last_seen > NOW() - INTERVAL '90 seconds'
        LIMIT 1
      `;
      if (!target.length) return sendJson(response, 404, { error: "That participant is no longer available." });
    }

    const inserted = await sql`
      INSERT INTO piko_messages (ip_hash, sender_session_id, recipient_session_id, body)
      VALUES (${ipHash}, ${sessionId}::uuid, ${recipient}::uuid, ${message})
      RETURNING id::text AS id, created_at AS "createdAt"
    `;
    return sendJson(response, 201, { success: true, message: inserted[0] });
  } catch (error) {
    if (error instanceof SyntaxError) return sendJson(response, 400, { error: "Invalid JSON request body." });
    return handleError(response, error);
  }
}
