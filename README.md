# Grade Tracker

Tracks internal marks (out of 60, 70 or any number), final exams, expected grades and tasks.
Everything is stored in the browser on your device. There is no server or account.

## Run it

1. Install Node.js 20 or newer.
2. In the project folder: `npm install`, then `npm run dev`.
3. Open the address it prints.

`npm run build` creates the `dist` folder. `npm run typecheck` checks the TypeScript.

## Put it on your phone

The dev server only works while your laptop is running it, so for the phone you need the built app on
a web address:

1. `npm run build`
2. Upload the `dist` folder to any static host (Netlify Drop, Cloudflare Pages, GitHub Pages, Vercel).
3. Open that address on your phone, then Add to Home Screen:
   - iPhone: Safari, Share button, Add to Home Screen.
   - Android: Chrome menu, Install app (or Add to Home screen).
4. Always open the app from that icon. On iPhone the icon and Safari keep separate data.

Your data belongs to that exact address. If you move the app to a different address, save a backup file
first (Settings, Save backup file) and restore it on the new one.

## How the grades work

- Each course is out of 100: internal marks (you choose 60, 70 or another number) plus a final exam for the rest.
- Each piece of coursework has the marks you got, what it is out of, and optionally how many internal marks
  it counts as. Untick the checkbox on a row to leave it out (for example the lower of two quizzes).
- Bonus marks are added on top and can take the internal above its maximum.
- The letter next to the marks is based on what has been graded so far, then on the total once the final exam is in.
- Expected grade: pick a letter on the course page to see how many more marks you need and what that means on the final.
- Colors: pick an accent color and light or dark in Settings. Each course also gets its own color.
- Old semesters: add the course with "Totals only" and type the internal total and final exam mark (or just the letter).

## Files

- `src/lib/grade-calculations.ts` all grade maths
- `src/lib/store.ts` saving, loading, backups, import from the first version of the app
- `src/pages/` one file per screen
- `src/components/forms.tsx` the add and edit forms
- `src/index.css` all styling


## Publish directly from GitHub (GitHub Pages)

This project is configured to deploy through GitHub Actions.

1. Put the contents of this project folder in the **root** of your GitHub repository (so `package.json`, `vite.config.ts`, `src/`, and `.github/` are at the repository root).
2. Make sure the default branch is named `main`. If it is named something else, change `branches: [main]` in `.github/workflows/deploy.yml` to match.
3. Push the files to GitHub.
4. In the repository, open **Settings → Pages**.
5. Under **Build and deployment → Source**, choose **GitHub Actions**.
6. Open the **Actions** tab and wait for **Deploy Grade Tracker to GitHub Pages** to finish.
7. Your published site URL will appear in **Settings → Pages**.

The Vite configuration already uses relative asset paths, and the app uses hash-based navigation, which works well with GitHub Pages project URLs.

### Important: data storage

This version still stores data in the browser on each device. Publishing it on GitHub Pages does **not** synchronise grades between devices. For shared data across your laptop, phone, and iPad, connect a cloud database and authentication (for example, Supabase) separately.

### Repository visibility

If you want anyone to browse the source code on GitHub, set the repository visibility to **Public**. GitHub Pages availability for private repositories depends on your GitHub plan and organization settings.
