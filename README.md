# GDG on Campus DBUU

Next.js (App Router) + Tailwind CSS v4 + Firebase.

## Run
1. `npm install`
2. Copy `.env.example` to `.env.local` and fill in your Firebase web app keys.
3. In Firebase console enable **Firestore** and **Authentication > Google**.
4. `npm run dev` then open http://localhost:3000

## Deploy on Vercel

This is a standard Next.js App Router project, so Vercel can detect and build it without a custom `vercel.json`.

1. Push this repository to GitHub, then import it from the Vercel dashboard with **Add New → Project**.
2. Keep the detected framework preset as **Next.js**. The production build command is `npm run build`; the output directory should remain on Vercel's default setting.
3. Add the six variables from `.env.example` under **Project Settings → Environment Variables**. Set them for Production and Preview (and Development if using `vercel dev`).
4. Deploy. In Firebase Authentication, add the assigned Vercel production domain and any preview domains you use to **Authorized domains**. Check Firestore rules before using live data.

Do not commit `.env`, `.env.local`, or other environment files. `.env.example` contains only the variable names and is safe to commit.

## Member dashboard and Firestore rules

Signed-in members can edit their academic details, interests, links, bio, and newsletter preference at `/profile`. `/dashboard` redirects to the profile page. Firestore rules in `firestore.rules` restrict each profile to its owner. After selecting your Firebase project with the Firebase CLI, deploy those rules with `firebase deploy --only firestore:rules`. Add the Google sign-in provider and the site domains to Firebase Authentication's authorized domains as well.

## Firestore
- `events` collection fields: title, date (YYYY-MM-DD), place, desc, tag, color (blue|red|yellow|green)
- `subscribers` collection: written by the newsletter form.

Suggested rules: allow `read` on `events`; allow `create` only on `subscribers`.
