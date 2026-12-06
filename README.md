# GDG on Campus DBUU

Next.js (App Router) + Tailwind CSS v4 + Firebase.

## Run
1. `npm install`
2. Copy `.env.example` to `.env.local` and fill in your Firebase web app keys.
3. In Firebase console enable **Firestore** and **Authentication > Google**.
4. `npm run dev` then open http://localhost:3000

## Firestore
- `events` collection fields: title, date (YYYY-MM-DD), place, desc, tag, color (blue|red|yellow|green)
- `subscribers` collection: written by the newsletter form.

Suggested rules: allow `read` on `events`; allow `create` only on `subscribers`.
