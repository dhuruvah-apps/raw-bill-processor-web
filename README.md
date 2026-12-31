# Raw Bill Processor: web

The browser front end of [Raw Bill Processor](../raw-bill-processor), built on its REST API (`/api/v1`). Angular 22, built with
Rspack, state in NgRx SignalStore, Angular Material, texts in Transloco, linted with oxlint (type-aware) and ESLint (templates), tested with Vitest. Packages
are managed with pnpm.

## Run it

```powershell
pnpm install
pnpm start        # http://localhost:4200, the API is expected at http://127.0.0.1:8000
```

The dev server proxies `/api` to the API (`proxy.conf.json`), so the page and the API share one origin and the refresh cookie
works as it does in production. Start the API from the backend repo with `poetry run gst-api serve` (and create the first
admin with `poetry run gst-api create-admin <name>`; admins must set up two-factor sign-in on first sign-in).

| Command | What it does |
| --- | --- |
| `pnpm start` | Dev server with live reload (`rspack serve`) |
| `pnpm build` | Production build into `dist/browser` (`rspack build`) |
| `pnpm lint` | oxlint with type-aware rules (`oxlint-tsgolint`), then ESLint for Angular templates, the Angular rules and the NgRx signals rules, then `scripts/check-texts.js` (the texts file is valid and has every text the code asks for by its full key); warnings fail it |
| `pnpm test` | Unit tests (Vitest, through the Angular test builder) |
| `pnpm api:types` | Regenerate `src/app/api/schema.d.ts` from `openapi.json` |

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

## Security

Client files come from outside the practice (uploads and email), so the viewer treats them as hostile.

- **The source viewer** (`shared/source-viewer.ts`) decides what a file is from its content and an allow-list, not from the type
  the server put on it: a PDF only when it starts with `%PDF-`, a few picture types as pictures (no SVG), and everything else only
  as a download with a warning, as an opaque type. A `blob:` address has this app's origin, so active content (HTML, SVG) must
  never be shown or linked as itself. The browser's own PDF viewer is kept on purpose: it runs in its own sandboxed process, while a
  PDF library in the page would parse hostile files with this app's origin and session. Do not put a `sandbox` attribute on the
  frame; Chrome and Edge then refuse to show the PDF.
- **Content-Security-Policy** is in `src/index.html` (`script-src 'self'`, `frame-src blob:`, `object-src 'none'`,
  `connect-src 'self'`, and so on). `rspack.config.js` turns off inlined critical CSS so that no inline script is left in the
  built page; keep it that way, or the policy would have to allow that script by hash.
- **The host that serves the built app must also send** `X-Frame-Options: DENY` and `Content-Security-Policy: frame-ancestors 'none'`
  (a `<meta>` policy cannot say this). The dev server sends them from `rspack.config.js`.
- No `innerHTML`, `eval`, `window.open` or storage of the token anywhere. `bypassSecurityTrust*` is used once, for the viewer's own
  `blob:` address. Keep it that way.

## Layout

```
src/app/
  api/       generated types (schema.d.ts) and the few names the app uses
  core/      session store, interceptor, guards, error text
  login/  mfa-setup/  shell/  overview/    the pages
public/i18n/en.json                         the texts (add a language here and in app.config.ts)
```
