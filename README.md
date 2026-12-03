# Science Bees

## Start the project

This is a React app built with Vite, connected to the sibling ASP.NET Core project `science-bees-api`. Install Node.js (LTS) and the .NET SDK listed in `science-bees-api/ScienceBees.Api.csproj`.

Start the API in one terminal from the `Science-Bees` folder:

```powershell
dotnet run --project .\science-bees-api\ScienceBees.Api.csproj
```

Start the web app in a second terminal:

```sh
cd science-bees-web
npm ci
npm run dev
```

The web app reads the API URL from `VITE_API_BASE_URL` in `science-bees-web/.env`. Copy `.env.example` to `.env` on a fresh checkout. The default local API URL is `http://localhost:5000`. Keep both terminals running; press `Ctrl+C` in each to stop the servers.

If dependencies are already installed, you can skip `npm ci` and run `npm run dev` directly.

## Main pages

The app has three direct routes:

- `/` - public marketing website
- `/team` - directors and tutors portal
- `/apply-tutor` - tutor application

Use the page URL to open a section directly. Vite serves the app for these paths during development and preview; refreshing a route keeps that route open. Team sign-in is restored from the API's encrypted HttpOnly session cookie when `/team` is refreshed.

## Demo data and privacy

The JSON fixtures in the web app's `Data/` are the source of sample pricing, registrations, and tutor roster data. Team credentials are no longer bundled with the frontend; the API verifies passwords and issues an encrypted HttpOnly session cookie. See `science-bees-api/README.md` for provisioning new team passwords. Tutor applications, PDF CVs, and Academic Head decisions are handled by the separate API project and saved to `science-bees-api/Data/applications.json`.

The API team login and Academic Head application-review routes require authentication. Other director/tutor demo workspace data is still frontend-side and is not yet a production authorization boundary. Do not expose the JSON-backed API publicly or submit sensitive information until production security, storage, and access controls are in place.

The optional `VITE_DIRECTOR_WEBHOOK_URL` setting sends registration details to the configured endpoint. Leave it unset for a session-only demo. Do not use real student information until a secure backend and approved data-handling process are in place.

## Other commands

- `npm run build` - create a production build in `dist/`
- `npm run preview` - preview the production build locally (run the build first)
- `npm run lint` - check the code with ESLint

The standalone `prototype/index.html` is a separate legacy demo. Its changes also reset on refresh and it has no external data connection.

## Finding how to start a project

For a new project, first look for its `README.md` for setup instructions. If it does not explain the start command, open `package.json` and look under `"scripts"`; run the relevant script with the package manager used by that project. Here, `"dev": "vite"` means `npm run dev` starts the development server. If there is a lockfile such as `package-lock.json`, use its matching install command (`npm ci` for npm projects with a package-lock).
