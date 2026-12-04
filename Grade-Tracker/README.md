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
