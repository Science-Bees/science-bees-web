# Science Bees Web

The Science Bees public marketing site and signed-in team portal are built with
React and Vite. The public navigation is separate from the team portal; the
portal is available at `/team` and is not linked from the marketing navigation.
The portal's visible sections are a mix of implemented workflows and work in
progress; only API behavior listed in the [implemented API contracts](../docs/API_CONTRACTS.md)
is currently supported. Known integration gaps are tracked in
[`../TODO.md`](../TODO.md).

## Requirements and setup

- Node.js supported by the installed Vite version
- The Science Bees API for authenticated portal features

Install the locked dependencies and create a local environment file:

```powershell
npm ci
Copy-Item .env.example .env.local
```

Set `VITE_API_BASE_URL` to the API's public base URL (for local development,
`http://localhost:5000`). `VITE_TURNSTILE_SITE_KEY` is a public Turnstile site
key. Never put API keys, service-role keys, or other secrets in `VITE_*`
variables; Vite embeds them in the client bundle. The Turnstile secret belongs
in the API's server-side configuration.

The Vite development server runs on `http://localhost:5173` by default. Its
`/api` proxy targets `http://localhost:5000` when the API base URL is empty.
Alternatively, the configured API URL is used directly, in which case the API
must allow the web origin in `Cors:AllowedOrigins`. Production API and web
origins must be on the same site for the authenticated `SameSite=Strict`
session cookie to work.

To run the production web build and API together in Docker, follow the Docker
instructions in the [API README](../ScienceBees.SupabaseApi/README.md). The web
container serves the built app and forwards `/api` requests to the API on the
private Compose network.

Run the app and checks:

```powershell
npm run dev
npm run build
npm run preview
npm run lint
```

## Team portal interactions

Feature UI lives under `src/features` and uses CSS Modules. Team navigation
and the shared portal shell live under `src/widgets/team-shell`.
The implemented API routes and access roles are listed in the API contracts.
Do not treat an existing UI component or navigation item as proof its backend
workflow is complete.
