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
key. The widget is skipped in Vite development when that API host is localhost;
the API's Development environment bypasses verification for local requests.
Never put API keys, service-role keys, or other secrets in `VITE_*` variables;
Vite embeds them in the client bundle. The Turnstile secret belongs in the
API's server-side configuration.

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

The tutor application review table shows approved offerings and assigned group
status. Academic reviewers can assign an existing group or create a group from
only the offerings approved for that tutor. The group workflow uses the
`entities/tutor-group` API slice; its assignment/create dialog is part of the
tutor application feature. The Tutor Application navigation also includes a
separate Groups page with course-offering filters, student-seat availability,
assigned tutor details, and pagination. Creating a group starts by selecting
an approved tutor; the form only offers active course offerings approved for
that tutor.

Academic reviewers choose the Interview path from **Applications**; scheduling,
rescheduling, and interview completion are handled on the separate
**Interview scheduling** page. Academic Heads manage the shared Google Meet
pool under **Shared meeting rooms**. Tutor classes receive a room from **Tutor
schedules** after the tutor has selected weekly availability.

The separate **Assessments** page prepares subject-matched assessments for
applications awaiting assessment setup, queues candidate invitations, and
tracks submissions. Submitted answers are graded there; completed assessment
reviews move the application to Waiting Approval for the final hiring decision.

Tutors can open **Availability** from their portal navigation to view the one
offering selected during onboarding, choose two one-hour lessons on different
weekdays in the weekly grid, and create or update their group at the next
available tier. An Academic Head assigns a shared Meet room from **Tutor
schedules** after the times are selected; rooms cannot be assigned when their
weekly schedule overlaps another class or a scheduled interview.
Academic Heads have a separate **Tutor schedules** sidebar view with the same
grid in read-only mode for each approved tutor. The API derives tutor identity
from the signed-in session and leaves existing group assignments unchanged.
Student registration only lists offerings with an active scheduled group, an
active tutor-module assignment, and remaining capacity. A reviewer can
synchronize a missing assignment from the Tutor schedules view.
