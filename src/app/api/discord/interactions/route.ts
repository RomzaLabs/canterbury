import { getDb } from "@/db";
import { contactId, publicKey } from "@/discord/config";
import { answerInteraction } from "@/discord/interactions";
import { isSigned } from "@/discord/signature";

/**
 * Where Discord sends a press of a button on the announcement. The address is
 * the application's Interactions Endpoint URL in the developer portal.
 *
 * Anyone can post here, so the signature is checked first, against the body
 * exactly as it arrived. A request that Discord did not sign gets 401 before
 * the body is read as JSON or the database is opened. Discord sends a wrong
 * signature now and then to check this. With no public key set, nothing can be
 * checked and every request gets 401.
 *
 * A signed request gets its answer in this response: a PONG for Discord's
 * PING, and for a press a message only the presser sees. Discord waits 3
 * seconds for it. Anything else gets 400.
 */
export async function POST(request: Request) {
  const body = await request.text();
  const key = publicKey();
  const signature = request.headers.get("X-Signature-Ed25519");
  const timestamp = request.headers.get("X-Signature-Timestamp");
  if (
    key === undefined ||
    signature === null ||
    timestamp === null ||
    !isSigned({ publicKey: key, signature, timestamp, body })
  ) {
    return new Response(null, { status: 401 });
  }

  let interaction: unknown;
  try {
    interaction = JSON.parse(body);
  } catch {
    return new Response(null, { status: 400 });
  }

  const answer = answerInteraction(getDb(), interaction, new Date(), contactId());
  return answer === undefined ? new Response(null, { status: 400 }) : Response.json(answer);
}
