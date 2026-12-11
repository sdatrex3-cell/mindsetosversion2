# MindsetOS

A calm, iOS-style study planner for students. Plan the day, focus with a Pomodoro timer, track every subject topic by topic, and remember more with spaced-repetition flashcards. Syncs across devices with Firebase, works offline, and installs to the home screen as an app.

<p>
  <img src="docs/screenshots/today.png" width="200" alt="Today" />
  <img src="docs/screenshots/focus.png" width="200" alt="Focus timer" />
  <img src="docs/screenshots/subject.png" width="200" alt="Subject topics" />
  <img src="docs/screenshots/review.png" width="200" alt="Flashcard review" />
</p>
<p>
  <img src="docs/screenshots/tasks.png" width="200" alt="Tasks" />
  <img src="docs/screenshots/insights.png" width="200" alt="Insights" />
  <img src="docs/screenshots/today-dark.png" width="200" alt="Dark mode" />
  <img src="docs/screenshots/sign-in.png" width="200" alt="Sign in" />
</p>

## Features

- **Today**: daily focus ring with goal, study streak, next exam countdown, due flashcards and today's tasks in one place.
- **Tasks**: due dates (Today, Tomorrow, Next week or any date), daily habits that reset every day, subjects, overdue and upcoming sections. Swipe left to delete, with Undo.
- **Focus**: Pomodoro timer with short and long breaks, per-subject time tracking, sound and notifications, keeps the screen awake. It keeps counting if you close the tab and logs the session when it ends.
- **Study**: subjects with colours, topics you mark as *learned* then *revised* (paste a whole syllabus to add many at once), and flashcards with spaced repetition (Again / Hard / Good / Easy).
- **Insights**: 7 and 30 day charts against your goal, time per subject, streaks and recent sessions.
- **Settings**: name, light/dark/system theme, timer lengths, daily goal, exams, data export (JSON), sign out and account deletion.
- iOS look and feel: large collapsing titles, grouped lists, bottom sheets with drag to dismiss, swipe actions, spring animations, haptics on Android, full dark mode, safe areas.
- Installable PWA with offline support. Firestore caches data on the device, so the app keeps working without internet and syncs when it's back.
- **Demo mode**: with no Firebase keys the app still runs and saves data in the browser, so anyone can try it straight after cloning.

## Tech

React 19 · TypeScript · Vite · Tailwind CSS v4 · Motion · Firebase Auth + Cloud Firestore · vite-plugin-pwa · Vitest

## Quick start

```bash
npm install
npm run dev
```

Open http://localhost:5173. Without a `.env` file the app runs in demo mode.

## Connect Firebase

1. Create a project at [console.firebase.google.com](https://console.firebase.google.com) (the free Spark plan is enough).
2. **Authentication → Sign-in method**: enable **Email/Password** and **Google**.
3. **Firestore Database → Create database**: start in *production mode* and pick a location close to your users.
4. **Project settings → General → Your apps**: add a **Web app** and copy its config.
5. Copy `.env.example` to `.env` and paste the values:

   ```bash
   cp .env.example .env
   ```

6. Deploy the security rules (they make sure every user can only read and write their own data):

   ```bash
   npm install -g firebase-tools
   firebase login
   firebase use --add          # pick your project
   firebase deploy --only firestore:rules
   ```

   You can also paste the contents of `firestore.rules` into **Firestore → Rules** in the console and publish.

7. Run `npm run dev` again. You'll now see the sign-in screen.

> Firebase web API keys are meant to be public: they only identify your project. Your data is protected by the security rules and by Authentication. Still, keep `.env` out of git (it's already in `.gitignore`) and never put a server or AI secret key in frontend code.

## Deploy

**Firebase Hosting**

```bash
npm run build
firebase deploy --only hosting
```

**Vercel / Netlify**: import the GitHub repo, use `npm run build` as the build command and `dist` as the output folder, and add the same `VITE_FIREBASE_*` variables in the project's environment settings. SPA routing is already handled by `vercel.json` and `public/_redirects`.

After deploying, add your domain under **Authentication → Settings → Authorized domains**, otherwise Google sign-in will be blocked.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the dev server |
| `npm run build` | Type-check and build to `dist/` |
| `npm run preview` | Serve the production build locally |
| `npm run typecheck` | TypeScript only |
| `npm test` | Unit tests (dates, streaks, spaced repetition, task grouping) |

## Local emulators (optional)

```bash
firebase emulators:start --only auth,firestore
```

Then set `VITE_USE_EMULATORS=true` in `.env`.

## Project structure

```
src/
  App.tsx              Auth gate, tab shell, navigation
  lib/
    firebase.ts        Firebase setup from .env (offline cache enabled)
    backend.ts         Firestore and local (demo) storage behind one interface
    types.ts           Data model
    dates.ts srs.ts stats.ts   Pure logic, unit tested
    device.ts          Sound, haptics, notifications, screen wake lock
  state/
    auth.tsx           Sign in / up / Google / reset / delete account
    data.tsx           Live data subscriptions and all write actions
    timer.tsx          Focus timer that survives reloads and syncs across tabs
    toast.tsx nav.tsx
  ui/                  iOS-style components: lists, sheets, switches, segmented control, swipe rows
  screens/             Today, Tasks, Focus, Study, SubjectDetail, Review, Insights, Settings, Auth
```

## Data model

Everything lives under `users/{uid}`:

| Path | Contents |
| --- | --- |
| `users/{uid}` | name, settings, all-time stats, streak |
| `users/{uid}/subjects` | name, colour |
| `users/{uid}/topics` | subjectId, name, status (`todo` / `learned` / `revised`) |
| `users/{uid}/tasks` | title, due date, subject, daily repeat, done |
| `users/{uid}/sessions` | focus sessions (minutes, subject, day). The app loads the last 120 days |
| `users/{uid}/cards` | flashcards with their review schedule |
| `users/{uid}/exams` | exam name and date |

## Roadmap ideas

Premium plan and payments, push reminders, study groups, AI study plans, Sinhala and Tamil translations.

## License

Add the license you want before making the repository public (for example MIT).
