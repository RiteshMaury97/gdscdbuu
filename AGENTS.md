<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

<!-- Everything below is project-specific and safe to edit. Keep it outside the managed blocks above. -->

# Project: GDG on Campus DBUU

Official website for the Google Developer Group (GDG) on Campus chapter at DBUU. Led by the chapter Lead (the project owner).

## Source of truth for framework rules

- Follow the official docs only: https://nextjs.org/docs
- Before writing code, read the matching guide in `node_modules/next/dist/docs/` (see the managed block above). If the local docs and this file disagree, the local docs win.
- Use the **App Router** (`src/app`). Do not add a `pages/` directory.

## Stack

| Layer | Choice |
| --- | --- |
| Framework | Next.js (App Router, TypeScript) |
| Styling | Tailwind CSS v4 (`@import "tailwindcss"` and `@theme` in `src/app/globals.css`, no `tailwind.config.js`) |
| Backend | Firebase: Firestore (data), Authentication (Google sign-in) |
| Font | Outfit via `next/font/google` (CSS variable `--font-outfit`) |

## Commands

```bash
npm install      # install dependencies
npm run dev      # start dev server at http://localhost:3000
npm run build    # production build (run before every release)
npm run start    # serve the production build
npm run lint     # lint
```

## Environment variables

Copy `.env.example` to `.env.local`. Never commit `.env.local`.

```
NEXT_PUBLIC_FIREBASE_API_KEY
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN
NEXT_PUBLIC_FIREBASE_PROJECT_ID
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID
NEXT_PUBLIC_FIREBASE_APP_ID
```

Firebase web keys are public by design. Access is controlled by Firestore security rules, not by hiding keys.

## Pages and routes

| Route | File | Type | Purpose |
| --- | --- | --- | --- |
| `/` | `src/app/page.tsx` | Server | Hero, four pillars (Learn, Build, Connect, Grow), upcoming events, newsletter call to action |
| `/about` | `src/app/about/page.tsx` | Server | Who we are, what we do, why join, values |
| `/events` | `src/app/events/page.tsx` | Server | Event cards from Firestore (`revalidate = 60`), falls back to sample data |
| `/faq` | `src/app/faq/page.tsx` | Server | Accordion built with native `<details>` |
| `/newsletter` | `src/app/newsletter/page.tsx` | Client | Email form, writes to Firestore `subscribers` |
| `/team` | `src/app/team/page.tsx` | Server | Team cards (initial avatar, name, role) |
| `/login` | `src/app/login/page.tsx` | Client | Google sign-in; successful sign-in opens `/profile` |
| `/profile` | `src/app/profile/page.tsx` | Server + client editor | Authenticated profile, education, interests, attendance, certificates, and account settings |
| `/dashboard` | `src/app/dashboard/page.tsx` | Server | Compatibility redirect to `/profile` |

Shared layout in `src/app/layout.tsx`: `Navbar` (sticky, mobile menu), `<main>`, `Footer`.

## Folder structure

```
src/
├─ app/
│  ├─ layout.tsx          root layout, font, metadata (title template)
│  ├─ globals.css         Tailwind import, brand theme tokens, focus and reduced-motion rules
│  └─ <route>/page.tsx    one folder per page
├─ components/
│  ├─ Navbar.tsx          client component (usePathname, mobile toggle)
│  ├─ Footer.tsx          includes four-color strip
│  ├─ Brackets.tsx        the four-color </> logo mark (SVG)
│  └─ PageHead.tsx        shared page header (title + subtitle)
└─ lib/
   ├─ firebase.ts         Firebase init, exports `db` and `auth`
   └─ data.ts             fallback events, team, FAQ, color class maps
```

## Design system

**Brand colors** (defined once in `@theme` in `globals.css`; use the tokens, never raw hex in components):

| Token | Hex | Use |
| --- | --- | --- |
| `gblue` | `#4285F4` | Primary actions, links, active nav |
| `gred` | `#EA4335` | Errors, accents |
| `gyellow` | `#FBBC04` | Highlights, CTA on dark background |
| `ggreen` | `#34A853` | Success, status |
| `ink` | `#202124` | Body text, dark sections |
| `mute` | `#5F6368` | Secondary text |
| `wash` | `#F8F9FA` | Soft section backgrounds |

**Principles**
- White and light-grey base, with the four Google colors used as small accents. Do not fill large areas with all four at once.
- One memorable element: the `Brackets` mark. Do not add more decorative effects around it.
- Sentence case everywhere. Buttons say what they do ("Join the community", "Subscribe").
- Rounded shapes: pills for buttons, `rounded-2xl` for cards.
- Keep line length under about 80 characters (`max-w-*` on paragraphs).

**Accessibility floor (do not regress)**
- Visible keyboard focus (`:focus-visible` in `globals.css`).
- `prefers-reduced-motion` respected.
- Form inputs have labels; status messages use `role="status"` or `role="alert"`.
- Mobile-first, works down to 360px width.

## Firebase

**Collections**

`events`
```
title: string
date: string        // YYYY-MM-DD
place: string
desc: string
tag: string         // Workshop, Hackathon, Talk...
color: "blue" | "red" | "yellow" | "green"
```

`subscribers`
```
email: string
createdAt: timestamp (serverTimestamp)
```

`users/{uid}` (the document ID and `uid` field match the Firebase Auth UID)
```
displayName, email, photoURL, phone, enrollmentNo, course, branch, year,
section, bio, skills, interests, github, linkedin, portfolio, role,
newsletter, eventsAttended, certificates, createdAt, updatedAt
```
Members can edit their own profile fields. Firestore rules keep `role`,
`eventsAttended`, `certificates`, account email, and creation time unchanged
for member writes. Assign elevated roles and attendance/certificates through
trusted admin tooling or the Firebase console.

Firestore rules are in `firestore.rules` and are selected by `firebase.json`.
Deploy them to the active Firebase project with
`firebase deploy --only firestore:rules`.

Add events from the Firebase console, or build an admin page later and restrict writes to specific admin UIDs.

**Auth**: Google provider only. Enable it in Firebase console, Authentication, Sign-in method. Add the production domain under Authorized domains.

## Folder structure and reusability rules

Always keep the folder structure clean and consistent. Before creating anything new, follow these steps in order:

1. **Search first.** Look in `src/components/` and `src/lib/` for an existing component, helper or constant that already does the job. If one exists, use it. Do not write a duplicate.
2. **Extend, don't copy.** If an existing component almost fits, add a prop or variant to it instead of copying it into a new file.
3. **Create a reusable component when the UI can repeat.** If a piece of UI looks like it will be used on more than one page, or appears more than once on a page (cards, buttons, section headers, form fields, badges, list rows), build it as a reusable component in `src/components/` with typed props. Do not paste the same markup into several pages.
4. **Keep one-off UI local.** If a piece of UI is used in exactly one place and is unlikely to repeat, keep it in that page file.
5. **No hard-coded content in components.** Pass content in through props. Shared copy and sample data go in `src/lib/data.ts`.

**Where things go**

| Kind of file | Location |
| --- | --- |
| Pages, layouts, route metadata | `src/app/<route>/page.tsx` |
| Reusable UI used on 2 or more pages | `src/components/` |
| UI used only by one route (not reusable) | `src/app/<route>/_components/` (underscore folder, not routable) |
| Firebase, helpers, constants, types | `src/lib/` |
| Static files (images, icons) | `public/` |

**Naming**
- Components: `PascalCase.tsx`, one component per file, default export.
- Helpers and data: `camelCase.ts`.
- Route folders: lowercase, hyphenated (`/past-events`).

**Candidates for extraction already in the code** (turn these into shared components the next time you touch them):
- `EventCard` (events page and home list)
- `Button` and `ButtonLink` (primary, outline, and yellow-on-dark variants)
- `SectionHeading` (title plus link)
- `MemberCard` (team page)
- `FormField` (labelled input with status message)

## Conventions for contributors and AI agents

1. Follow the reusability rules above before adding any new file.
2. Server Components by default. Add `"use client"` only for state, effects, event handlers or browser APIs (currently: `Navbar`, `newsletter`, `login`).
3. Use the `@/` alias for imports from `src`.
4. Keep Firebase initialization only in `src/lib/firebase.ts`. Import `db` or `auth` from there.
5. Put shared copy and placeholder content in `src/lib/data.ts`. Real event data belongs in Firestore.
6. Per-page metadata via `export const metadata`; the title template is set in the root layout.
7. Use `next/link` for internal links and `next/image` for images. Do not use raw `<a>` or `<img>` for internal navigation or local images.
8. No `localStorage` for anything security-related. Use Firebase Auth state.
9. Run `npm run build` and `npm run lint` before committing.
10. Do not edit the managed blocks at the top of this file by hand.

## Placeholders to replace before launch

- [ ] Team names and roles in `src/lib/data.ts` (the Lead first)
- [ ] Sample events (move to Firestore) and FAQ answers
- [ ] Team photos (add a `photo` field and use `next/image`)
- [ ] Real social links (GitHub, Instagram, LinkedIn, Discord) in `Footer`
- [ ] Official GDG on Campus chapter page link and Google branding check
- [ ] Favicon and Open Graph image in `src/app`

## Roadmap ideas

- Admin page to create and edit events (Auth + admin UID check)
- Event registration with attendee list per event
- Members-only area for resources and recordings
- Blog or past-event gallery
- Deploy on Vercel or Firebase Hosting, add analytics
