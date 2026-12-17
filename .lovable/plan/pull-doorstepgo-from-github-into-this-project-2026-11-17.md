# Pull DoorstepGo from GitHub into this project

## What I found in your repo

A complete Vite + React app (~40 pages): home, about, services (motorcycle, tricycle, shuttle, delivery), booking wizard + checkout, quote requests, customer/rider/merchant pages, contact, FAQ, tracking, legal pages, login/register, a customer dashboard (11 pages) and an admin console (7 pages). Data is demo data stored in the browser (localStorage) — no real backend, no private keys found. Safe to bring in.

## The one big difference

Your repo uses **react-router-dom**; this Lovable project uses **TanStack Router**, and react-router-dom can't be used here. So this is a conversion, not a copy-paste: every page stays the same visually, but the navigation wiring gets rewritten.

## Steps

1. **Copy the app code** from the repo into this project: all components, pages, layouts, config, data, services, contexts, hooks, utils, types and brand assets (logos). Exclude the repo's own startup files (main.tsx, AppRoutes.tsx, vite config) — this project has its own.
2. **Convert routing**: rebuild the ~40 pages as TanStack Router route files, keeping the exact same URLs (/services/motorcycle, /dashboard/bookings, /admin/dispatch, /checkout/:reference, etc.). Rewrite `Link`, `useNavigate`, `useParams`, `Outlet` usages to the TanStack equivalents. The three layouts (main site, dashboard, admin) become layout routes.
3. **Styling**: merge the repo's `index.css` design tokens (brand colours, fonts) into this project's `src/styles.css`; load fonts via the root route head.
4. **Dependencies**: add `framer-motion` (the rest — react, lucide, clsx, tailwind — already exist here).
5. **Keep demo behaviour as-is**: login/register, bookings, dashboard and admin keep working on browser-stored demo data, exactly like in your repo. No database added.
6. **Page metadata**: give each route its own title/description.
7. **Verify**: build passes, typecheck passes, then open the key pages in a browser (home, booking, login, dashboard, admin) to confirm they render and navigate.

## Not included (tell me if you want these)

- Real accounts, a real database, or real payments — the repo doesn't have them; everything stays demo data.
- Connecting this project to your GitHub repo for ongoing two-way sync — that part is done by you in **Project Settings → Git** (I can't do it from chat). Note: connecting always creates a *new* repository; it can't link your existing `Chuks0009/doorstepgo` repo.
