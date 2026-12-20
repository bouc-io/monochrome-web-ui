import { Button } from "@/components/ui/button";
import { LogIn, MessageSquare } from "lucide-react";
import { chatUrl, loginUrl, signOutUrl, useSession } from "@/lib/session";

/**
 * Three states, from the session lookup in SessionProvider:
 *  - loading:    a disabled Login, so nothing jumps for the usual signed-out visitor;
 *  - signed out: Login, a plain link to the sign-in on this origin;
 *  - signed in:  who you are, a way into the chat app, and Sign out.
 * These are real links, not onClick handlers: each one leaves the SPA.
 */
export function LoginButton() {
  const session = useSession();

  if (session.status === "signed-in") {
    return (
      <div className="flex items-center gap-3">
        <span className="hidden max-w-[14rem] truncate text-sm text-muted-foreground lg:inline">
          Signed in as {session.name}
        </span>
        <Button asChild className="gap-2">
          <a href={chatUrl()}>
            <MessageSquare className="h-4 w-4" />
            Open chat
          </a>
        </Button>
        <Button asChild variant="ghost" size="sm">
          <a href={signOutUrl()}>Sign out</a>
        </Button>
      </div>
    );
  }

  if (session.status === "loading") {
    return (
      <Button disabled aria-busy className="gap-2">
        <LogIn className="h-4 w-4" />
        Login
      </Button>
    );
  }

  return (
    <Button asChild className="gap-2">
      <a href={loginUrl()}>
        <LogIn className="h-4 w-4" />
        Login
      </a>
    </Button>
  );
}
