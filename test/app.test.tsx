import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen } from "@testing-library/react";
import App from "@/App";

/** App wires the real router: each path lands on its page inside the layout. */

describe("App", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    window.history.pushState({}, "", "/");
  });

  it.each([
    ["/about", "About"],
    ["/contact", "Contact"],
    ["/no-such-page", "404"],
  ])("routes %s to its page", async (path, heading) => {
    // The layout's session lookup stays pending: no network.
    vi.stubGlobal(
      "fetch",
      vi.fn(() => new Promise<Response>(() => {})),
    );
    window.history.pushState({}, "", path);
    render(<App />);
    expect(
      await screen.findByRole("heading", { level: 1, name: heading }),
    ).toBeInTheDocument();
  });
});
