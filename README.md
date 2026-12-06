# monochrome-web-ui

React/Vite marketing website for the **bouc.io AI platform** — the public-facing
landing site (Home, About, Q&A, Contact) that replaces the old static website.
The site stays public, but it knows whether the visitor is signed in: the **Login**
button starts the platform sign-in on this origin (`/oauth2/start`) and then lands in
the chat application at `https://chat.<current-domain>`.

Part of the [bouc.io AI platform](../../../documentation/getting-started/README.md#ai-assistant-platform).

## Notes

In order to leverage CI/CD from GitLab, this GitHub repo is mirrored within GitLab
(`bouc-io/application/web/web-mirror-ui`).

## Features

- Landing page presenting the five platform layers: Chatbot, Agent, Memory, Portal, Admin
- About, Q&A (accordion), and Contact pages, plus a 404 page
- Session-aware Login button: one same-origin `GET /oauth2/userinfo` per page load
  decides between **Login** and **Signed in as X / Open chat / Sign out**
- Login and Sign out are plain links to oauth2-proxy on this origin (`/oauth2/start`,
  `/oauth2/sign_out`). They need the `/oauth2` route on the `www.<domain>` Istio
  VirtualService; without it (a dev server, for example) the site reads as signed out
- Fully static: no backend, no tokens or login code in the browser, no runtime
  environment variables
- Built with React, TypeScript, Vite, shadcn-ui, and Tailwind CSS
- Editable in [Lovable](https://lovable.dev/) (see `.lovable/plan.md`)

## Prerequisites

- Node.js 22.12+ and npm

## Setup & Run

```sh
npm install
npm run dev               # dev server at http://localhost:8080
```

## Build & Test

```sh
npm run build             # production build -> dist/
npm run build:dev         # dev-mode build
npm run preview           # preview the production build
npm run lint              # ESLint
npm run test              # Vitest (page smoke tests + session and Login button tests)
```

## Docker

The Dockerfile builds the site and serves the static `dist/` with
[`serve`](https://www.npmjs.com/package/serve) on port 3000:

```sh
docker build -t monochrome-web-ui .
docker run -p 3000:3000 monochrome-web-ui
```

## Project structure

- `src/pages/` — Landing, About, Faq, Contact, NotFound
- `src/components/site/` — SiteLayout, Header, Footer, LoginButton, SessionProvider
- `src/components/ui/` — the shadcn-ui primitives actually used (accordion, button, card, sonner, tooltip)
- `src/lib/` — utilities (`cn`) and `session.ts` (the session lookup and the login, chat and sign-out URLs)
- `test/` — Vitest setup, page smoke tests, session and Login button tests

## Deployment

CI (`.gitlab-ci.yml`) builds a multi-arch image and pushes it to the GitLab
registry. The site is deployed on `www.<domain>` by the
[`web-chart`](../web-chart/README.md) Helm chart through a FluxCD HelmRelease
(release name `web-chart`), and a Flux image policy rolls each new image tag out.

The chart ships no Istio VirtualService. Routing for `www.<domain>`, including the
`/oauth2` route to oauth2-proxy that the Login button depends on, lives in the Istio
component (`infrastructure/istio/<env>/<env>.ingress-gateway.yaml`).

## Quality Gates

```bash
npm run lint          # ESLint (flat config)
npm run lint:fix      # auto-fix what is mechanically fixable
npm run format:check  # prettier, check only
npm run format        # prettier, write
npm test              # vitest, unit tests only
npm run test:ci       # vitest + coverage, writes junit.xml and coverage/
```

CI runs `lint` and `unit-test` from the shared `bouc-io/ci-templates` project.

- **Lint uses a warning ratchet.** ESLint *errors* always fail the build. Warnings are
  capped by `max_warnings` in `.gitlab-ci.yml`, currently **1**. When you
  clean some up, lower the number. Never raise it, and never silence a rule repo-wide to
  get green.
- **Formatting is enforced.** `format:check` gates, using prettier defaults with no config
  file.
- **Two rules are ratchet warnings, not errors**, because shadcn/ui scaffolds them:
  `@typescript-eslint/no-explicit-any` and `@typescript-eslint/no-empty-object-type`.
  `no-require-imports` is switched off for root config files, since `tailwind.config.ts`
  loads its plugins with `require()`.

Two things to know before you ever run a bulk reformat here:

- **Prettier needs two passes.** It breaks some method chains across lines on the first
  pass and collapses them back on the second, so a single
  `npm run format` can leave `format:check` failing.
- **Prettier can wrap a statement out from under an `eslint-disable-next-line`.** That is
  why the suppressions in this repo use block `/* eslint-disable rule */ ... /* eslint-enable rule */`
  pairs, which survive re-wrapping. Keep them that way.

## License

[Elastic License 2.0](./LICENSE) — source-available; not OSI open source.
