import { createContext, useContext } from "react";

/**
 * Whether the visitor has a platform session, as far as this site can tell.
 *
 * This site holds no tokens and runs no login code of its own. The session
 * lives in oauth2-proxy, which answers on this same origin under /oauth2
 * (routed there by the Istio VirtualService for the www host). The session
 * cookie is HttpOnly and scoped to the parent domain, so the browser sends it
 * on a same-origin fetch and JavaScript never sees it.
 */
export type SessionState =
  | { status: "loading" }
  | { status: "signed-out" }
  | { status: "signed-in"; name: string };

const SIGNED_OUT: SessionState = { status: "signed-out" };

const USERINFO_PATH = "/oauth2/userinfo";
const FALLBACK_CHAT_URL = "https://chat.example.com";

/** The parts of window.location the URL helpers read; a parameter so tests can pass one. */
export type Where = Pick<Location, "protocol" | "hostname" | "origin">;

/** Dev servers and Lovable previews have no oauth2-proxy and no chat host next to them. */
function isLocalHost(hostname: string): boolean {
  return (
    hostname === "localhost" ||
    hostname === "127.0.0.1" ||
    hostname.endsWith(".lovable.app") ||
    hostname.endsWith(".lovable.dev")
  );
}

/** The chat app on the current domain: www.example.com -> chat.example.com. */
export function chatUrl(where: Where = window.location): string {
  if (isLocalHost(where.hostname)) return FALLBACK_CHAT_URL;
  return `${where.protocol}//chat.${where.hostname.replace(/^www\./, "")}`;
}

/**
 * Where the Login button goes. /oauth2/start runs the sign-in on THIS origin,
 * which is what creates the session this site can later see, then sends the
 * visitor on to the chat app (rd). The chat app signs in silently off the same
 * single sign-on session, so there is one password prompt, not two.
 */
export function loginUrl(where: Where = window.location): string {
  if (isLocalHost(where.hostname)) return FALLBACK_CHAT_URL;
  return `/oauth2/start?rd=${encodeURIComponent(chatUrl(where))}`;
}

/** Ends the session (the single sign-on session too) and comes back to this site. */
export function signOutUrl(where: Where = window.location): string {
  return `/oauth2/sign_out?rd=${encodeURIComponent(`${where.origin}/`)}`;
}

function displayName(body: unknown): string | null {
  if (typeof body !== "object" || body === null) return null;
  const fields = body as Record<string, unknown>;
  for (const key of ["preferredUsername", "email", "user"]) {
    const value = fields[key];
    if (typeof value === "string" && value.trim() !== "") return value;
  }
  return null;
}

/**
 * Asks oauth2-proxy who is signed in. Never throws, and treats everything
 * except a 200 carrying JSON as signed out. The JSON check is not paranoia:
 * a static host with an SPA fallback answers ANY unknown path, this one
 * included, with index.html and a 200, so the status code alone proves
 * nothing when the /oauth2 route is missing (and on a dev server it always is).
 */
export async function fetchSession(): Promise<SessionState> {
  try {
    const response = await fetch(USERINFO_PATH, {
      credentials: "same-origin",
      cache: "no-store",
      headers: { Accept: "application/json" },
    });
    const contentType = response.headers.get("content-type") ?? "";
    if (!response.ok || !contentType.includes("application/json")) {
      return SIGNED_OUT;
    }
    const name = displayName(await response.json());
    return name ? { status: "signed-in", name } : SIGNED_OUT;
  } catch {
    return SIGNED_OUT;
  }
}

/** Defaults to signed out, so a component rendered outside the provider shows Login. */
export const SessionContext = createContext<SessionState>(SIGNED_OUT);

export function useSession(): SessionState {
  return useContext(SessionContext);
}
