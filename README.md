# Raw Bill Processor: web

The browser front end of [Raw Bill Processor](../raw-bill-processor), built on its REST API (`/api/v1`). Angular 22, built with
Rspack, state in NgRx SignalStore, Angular Material, texts in Transloco, linted with oxlint, formatted with oxfmt, tested with
Vitest. Packages are managed with pnpm.

## Run it

```powershell
pnpm install
pnpm start        # http://localhost:4200, the API is expected at http://127.0.0.1:8000
```

The dev server proxies `/api` to the API (`proxy.conf.json`), so the page and the API share one origin and the refresh cookie
works as it does in production. Start the API from the backend repo with `poetry run gst-api serve` (and create the first
admin with `poetry run gst-api create-admin <name>`; admins must set up two-factor sign-in on first sign-in).

| Command          | What it does                                              |
| ---------------- | --------------------------------------------------------- |
| `pnpm start`     | Dev server with live reload (`rspack serve`)              |
| `pnpm build`     | Production build into `dist/browser` (`rspack build`)     |
| `pnpm lint`      | oxlint; warnings fail it                                  |
| `pnpm format`    | oxfmt, writes the formatting (`pnpm format:check` checks) |
| `pnpm test`      | Unit tests (Vitest, through the Angular test builder)     |
| `pnpm api:types` | Regenerate `src/app/api/schema.d.ts` from `openapi.json`  |

## The API contract

`openapi.json` is the API's description, and `src/app/api/schema.d.ts` is generated from it, so a changed endpoint is a
compile error here instead of a surprise in the browser. When the API changes, from the backend repo:

```powershell
poetry run gst-api openapi --out ..\raw-bill-processor-web\openapi.json
```

then `pnpm api:types` here, and commit both files.

## How sign-in works

- The **access token** (15 minutes) lives in memory only (`core/session-store.ts`). The **refresh token** is an `HttpOnly` cookie
  the API sets; no script of this page can read it. On start the app asks `POST /auth/refresh` (with the `X-GST-Client` header
  the API wants for a cookie) and so survives a reload.
- `core/auth-interceptor.ts` puts the token on calls, and on a 401 refreshes once (calls that fail together share that refresh)
  and repeats the call. A 403 `mfa_setup_required` sends the person to set up two-factor sign-in.
- The login page does the password step, the authenticator-code (or recovery-code) step, and the provider button when the API
  has OpenID Connect set up. For a provider sign-in, set the API's `GST_AUTO_API_OIDC_FRONTEND_URL` to this app's `/login`
  address; failures come back as `/login?oidc_error=<code>`.

## Layout

```
src/app/
  api/       generated types (schema.d.ts) and the few names the app uses
  core/      session store, interceptor, guards, error text
  login/  mfa-setup/  shell/  overview/    the pages
public/i18n/en.json                         the texts (add a language here and in app.config.ts)
```
