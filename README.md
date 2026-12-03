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

Use the page URL to open a section directly. Vite serves the app for these paths during development and preview; refreshing a route keeps that route open. The team portal does not persist sign-in, so refreshing `/team` returns to its login screen.

## Demo data and privacy

The JSON fixtures in the web app's `Data/` are the source of sample pricing, registrations, operations, and team accounts. Tutor applications, PDF CVs, and Academic Head decisions (Approved, Reserved, or Rejected) are handled by the separate API project and saved to `science-bees-api/Data/applications.json`. That file is ignored by Git because it contains personal information. Most other changes made in the UI are held in memory only and reset on refresh; the app does not use browser storage for them.

The JSON-backed API is for local development only and has no production authentication or access control. Do not expose it publicly or submit real sensitive data, such as ID or bank details. Production applications need a secured backend before deployment.

The optional `VITE_DIRECTOR_WEBHOOK_URL` setting sends registration details to the configured endpoint. Leave it unset for a session-only demo. Do not use real student information until a secure backend and approved data-handling process are in place.

## Other commands

- `npm run build` - create a production build in `dist/`
- `npm run preview` - preview the production build locally (run the build first)
- `npm run lint` - check the code with ESLint

The standalone `prototype/index.html` is a separate legacy demo. Its changes also reset on refresh and it has no external data connection.

## Finding how to start a project

For a new project, first look for its `README.md` for setup instructions. If it does not explain the start command, open `package.json` and look under `"scripts"`; run the relevant script with the package manager used by that project. Here, `"dev": "vite"` means `npm run dev` starts the development server. If there is a lockfile such as `package-lock.json`, use its matching install command (`npm ci` for npm projects with a package-lock).
