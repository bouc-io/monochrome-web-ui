/**
 * @vitest-environment jsdom
 * @vitest-environment-options { "url": "https://www.example.test/faq" }
 */
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import { SiteLayout } from "@/components/site/SiteLayout";
import { LoginButton } from "@/components/site/LoginButton";
import Landing from "@/pages/Landing";
import {
  chatUrl,
  fetchSession,
  loginUrl,
  signOutUrl,
  type Where,
} from "@/lib/session";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });

const stubFetch = (impl: () => Promise<Response>) => {
  const mock = vi.fn(impl);
  vi.stubGlobal("fetch", mock);
  return mock;
};

const renderLanding = () =>
  render(
    <MemoryRouter initialEntries={["/"]}>
      <Routes>
        <Route element={<SiteLayout />}>
          <Route path="/" element={<Landing />} />
        </Route>
      </Routes>
    </MemoryRouter>,
  );

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("session URLs", () => {
  const www: Where = {
    protocol: "https:",
    hostname: "www.example.test",
    origin: "https://www.example.test",
  };
  const dev: Where = {
    protocol: "http:",
    hostname: "localhost",
    origin: "http://localhost:8080",
  };

  it("derives the chat host from the current domain", () => {
    expect(chatUrl(www)).toBe("https://chat.example.test");
  });

  it("starts the login on this origin and lands in the chat app", () => {
    expect(loginUrl(www)).toBe(
      "/oauth2/start?rd=https%3A%2F%2Fchat.example.test",
    );
  });

  it("signs out through the proxy and comes back to this site", () => {
    expect(signOutUrl(www)).toBe(
      "/oauth2/sign_out?rd=https%3A%2F%2Fwww.example.test%2F",
    );
  });

  it("has no proxy to talk to on a dev server, so Login keeps the placeholder", () => {
    expect(loginUrl(dev)).toBe("https://chat.example.com");
    expect(chatUrl(dev)).toBe("https://chat.example.com");
  });
});

describe("fetchSession", () => {
  it("asks the proxy on this origin, with the cookie and without the cache", async () => {
    const fetchMock = stubFetch(async () => new Response("", { status: 401 }));
    await fetchSession();
    expect(fetchMock).toHaveBeenCalledWith(
      "/oauth2/userinfo",
      expect.objectContaining({
        credentials: "same-origin",
        cache: "no-store",
      }),
    );
  });

  it("is signed out on a 401", async () => {
    stubFetch(
      async () =>
        new Response("Unauthorized", {
          status: 401,
          headers: { "content-type": "text/plain" },
        }),
    );
    expect(await fetchSession()).toEqual({ status: "signed-out" });
  });

  // The measured trap: with no /oauth2 route on the host, the static site's
  // SPA fallback answers this path with index.html and a 200.
  it("is signed out on a 200 that carries HTML instead of JSON", async () => {
    stubFetch(
      async () =>
        new Response("<!doctype html><html></html>", {
          status: 200,
          headers: { "content-type": "text/html; charset=utf-8" },
        }),
    );
    expect(await fetchSession()).toEqual({ status: "signed-out" });
  });

  it("is signed in, by username, on a 200 with JSON", async () => {
    stubFetch(async () =>
      json({
        user: "0b1f6c1e-uuid",
        email: "piuser@example.test",
        preferredUsername: "piuser",
        groups: ["role:org_user"],
      }),
    );
    expect(await fetchSession()).toEqual({
      status: "signed-in",
      name: "piuser",
    });
  });

  it("falls back to the email when there is no username", async () => {
    stubFetch(async () => json({ user: "", email: "piuser@example.test" }));
    expect(await fetchSession()).toEqual({
      status: "signed-in",
      name: "piuser@example.test",
    });
  });

  it("is signed out when the JSON names nobody", async () => {
    stubFetch(async () => json({ groups: [] }));
    expect(await fetchSession()).toEqual({ status: "signed-out" });
  });

  it("is signed out when the body is not the JSON it claims to be", async () => {
    stubFetch(
      async () =>
        new Response("<html>", {
          status: 200,
          headers: { "content-type": "application/json" },
        }),
    );
    expect(await fetchSession()).toEqual({ status: "signed-out" });
  });

  it("is signed out when the request fails outright", async () => {
    stubFetch(async () => {
      throw new TypeError("network down");
    });
    expect(await fetchSession()).toEqual({ status: "signed-out" });
  });
});

describe("LoginButton", () => {
  it("shows a disabled Login while the lookup is pending", () => {
    stubFetch(() => new Promise<Response>(() => {}));
    renderLanding();
    const buttons = screen.getAllByRole("button", { name: /login/i });
    expect(buttons).toHaveLength(3);
    buttons.forEach((button) => expect(button).toBeDisabled());
  });

  it("shows Login links to the proxy when signed out", async () => {
    stubFetch(async () => new Response("", { status: 401 }));
    renderLanding();
    const links = await screen.findAllByRole("link", { name: /login/i });
    expect(links).toHaveLength(3);
    links.forEach((link) =>
      expect(link).toHaveAttribute(
        "href",
        "/oauth2/start?rd=https%3A%2F%2Fchat.example.test",
      ),
    );
    expect(screen.queryByText(/signed in as/i)).not.toBeInTheDocument();
  });

  it("shows the name, the chat link and Sign out when signed in", async () => {
    stubFetch(async () => json({ preferredUsername: "piuser" }));
    renderLanding();
    expect(await screen.findAllByText("Signed in as piuser")).toHaveLength(3);
    screen
      .getAllByRole("link", { name: /open chat/i })
      .forEach((link) =>
        expect(link).toHaveAttribute("href", "https://chat.example.test"),
      );
    screen
      .getAllByRole("link", { name: /sign out/i })
      .forEach((link) =>
        expect(link).toHaveAttribute(
          "href",
          "/oauth2/sign_out?rd=https%3A%2F%2Fwww.example.test%2F",
        ),
      );
    expect(
      screen.queryByRole("link", { name: /login/i }),
    ).not.toBeInTheDocument();
  });

  it("makes one request for the whole page, not one per button", async () => {
    const fetchMock = stubFetch(async () => new Response("", { status: 401 }));
    renderLanding();
    await screen.findAllByRole("link", { name: /login/i });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("shows Login, and asks nobody, when rendered outside the provider", () => {
    const fetchMock = stubFetch(async () => new Response("", { status: 401 }));
    render(<LoginButton />);
    expect(screen.getByRole("link", { name: /login/i })).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
