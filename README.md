# uni-max

A student dashboard for to-dos, homework, courses, grades and GPA, with Google Calendar support. It is a static React app that you can host free on GitHub Pages.

## Features

- To-dos and homework with due dates, course tags, search, filters and CSV export
- Courses with instructor, room, class times and notes
- Weighted grades per course with current, best-possible and worst-case results
- GPA page with semester and overall gauges, best and worst cases, and a grading scheme per course
- Month calendar showing task due dates and your Google Calendar events
- Add a task to Google Calendar with a reminder the day before
- Light and dark mode, usable on phones

## Your data

Courses, tasks and settings are saved **in your browser only**. Nothing is sent to a server, and devices do not sync. Use **Settings → Export backup** to keep a copy or move to another device. Clearing site data erases it.

## Run it locally

Needs Node.js 22 or newer.

```bash
npm install
npm run dev
```

Then open http://localhost:3000. `npm test` runs the tests, `npm run typecheck` checks types and `npm run build` creates the site in `dist/`.

## Publish on GitHub Pages

1. In the repository on GitHub, open **Settings → Pages** and set **Source** to **GitHub Actions**.
2. Push to the `main` branch. The included workflow tests, builds and deploys the site.
3. The site appears at `https://<your-username>.github.io/<repository-name>/`.

## Connect Google Calendar (optional)

Without this, each saved task with a due date still has a link that opens a prefilled Google Calendar event.

1. In [Google Cloud Console](https://console.cloud.google.com/), create a project.
2. Enable the **Google Calendar API**.
3. Set up the OAuth consent screen and add your email as a test user.
4. Create an **OAuth client ID** of type **Web application**.
5. Under **Authorized JavaScript origins**, add `https://<your-username>.github.io` (and `http://localhost:3000` for local use).
6. Paste the client ID in the app under **Settings → Google Calendar**. To build it into your site instead, add a repository variable named `GOOGLE_CLIENT_ID` under **Settings → Secrets and variables → Actions**.

The client ID is public by design. Do not put a client secret anywhere in this project.

The app asks for permission to view and edit calendar events. Sign-in lasts about an hour per browser tab. Editing or deleting a task does not change an event already created from it.

## Tech stack

React, TypeScript, Node.js build scripts (with esbuild), React Router, Google Identity Services and the Google Calendar API. Design tokens and components are described in [DESIGN.md](DESIGN.md).
