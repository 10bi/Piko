import { getSql } from "../lib/db.js";
import { getIpHash, getSessionId, handleError, methodNotAllowed, sendJson } from "../lib/http.js";

export default async function handler(request, response) {
  if (request.method !== "GET") return methodNotAllowed(response, ["GET"]);

  try {
    const sessionId = getSessionId(request);
    if (!sessionId) return sendJson(response, 401, { error: "Register before loading messages." });

    const parsedAfter = Number.parseInt(String(request.query.after || "0"), 10);
    const after = Number.isSafeInteger(parsedAfter) && parsedAfter > 0 ? parsedAfter : 0;
    const recipient = typeof request.query.with === "string" ? request.query.with : null;
    const sql = getSql();
    let messages;

    if (recipient) {
      messages = await sql`
        SELECT id::text AS id, sender_session_id AS "senderSessionId",
          recipient_session_id AS "recipientSessionId", body, created_at AS "createdAt"
        FROM piko_messages
        WHERE id > ${after}
          AND ((sender_session_id = ${sessionId}::uuid AND recipient_session_id = ${recipient}::uuid)
            OR (sender_session_id = ${recipient}::uuid AND recipient_session_id = ${sessionId}::uuid))
        ORDER BY id ASC LIMIT 100
      `;
    } else {
      messages = await sql`
        SELECT id::text AS id, sender_session_id AS "senderSessionId",
          recipient_session_id AS "recipientSessionId", body, created_at AS "createdAt"
        FROM piko_messages
        WHERE id > ${after} AND ip_hash = ${getIpHash(request)} AND recipient_session_id IS NULL
        ORDER BY id ASC LIMIT 100
      `;
    }

    return sendJson(response, 200, { messages });
  } catch (error) {
    return handleError(response, error);
  }
}
