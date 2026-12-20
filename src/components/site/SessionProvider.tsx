import { useEffect, useState, type ReactNode } from "react";
import { SessionContext, fetchSession, type SessionState } from "@/lib/session";

/**
 * Looks the session up ONCE per page load and shares the answer, so the three
 * Login buttons on the landing page do not each make their own request. It
 * sits in SiteLayout, which stays mounted across route changes.
 */
export function SessionProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<SessionState>({ status: "loading" });

  useEffect(() => {
    let active = true;
    void fetchSession().then((next) => {
      if (active) setSession(next);
    });
    return () => {
      active = false;
    };
  }, []);

  return (
    <SessionContext.Provider value={session}>
      {children}
    </SessionContext.Provider>
  );
}
