# Science Bees Web

The Science Bees public marketing site and signed-in team portal are built with
React and Vite. The public navigation is separate from the team portal; the
portal is available at `/team` and is not linked from the marketing navigation.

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

- Tutor Applications uses feature-scoped styling, division filters styled as
  tabs, and a collapsible Tutor Application sidebar group for Applications and
  Interview rooms. Application rows identify the selected modules and their
  levels.
- Tutor Applications and Finance tables use TanStack Table pagination, with
  50 rows per page by default.
- Application review actions are available from the CV review view rather than
  the list columns. Interview Rooms shows bookings and the 60-minute room
  reservation window; interview requests remain visibly processing if email
  delivery outlasts the web request timeout.
- Team Members shows member information before editing and handles an empty
  selection safely. Profile fields are edited in the member detail view; bank
  details are changed only through the Financial Officer authorization flow.
- Company Info shows organization, banking, files, and social links in view
  mode first. Editing actions are enabled explicitly per section.
- Profile Settings is view-first and supports editing one personal profile
  section at a time. Staff and tutors can request bank-detail change access
  there; after a Financial Officer approves, the authenticated requester gets
  a 24-hour, one-time bank editor. Successful submission closes the editor.
