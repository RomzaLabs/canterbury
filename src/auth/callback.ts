/**
 * Decides whether what Discord sent back to /auth/callback can be trusted
 * enough to exchange. The state is a random value that /auth/login put in a
 * cookie and in the authorize URL; getting the same one back shows that this
 * browser started this login.
 */

/** The cookie that holds the state between /auth/login and /auth/callback. */
export const STATE_COOKIE = "pnk_oauth_state";

export type CallbackCheck = { ok: true; code: string } | { ok: false };

export function checkCallback(
  params: URLSearchParams,
  storedState: string | undefined,
): CallbackCheck {
  // Discord sends `error` when the visitor cancels or something broke there.
  if (params.has("error")) return { ok: false };

  const code = params.get("code");
  if (!code) return { ok: false };

  if (!storedState || params.get("state") !== storedState) return { ok: false };

  return { ok: true, code };
}
