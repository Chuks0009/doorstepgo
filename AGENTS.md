<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Accounts (Lovable Cloud)
- Sign-in uses Lovable Cloud auth (email/password + Google); profile fields live in `public.profiles`, roles in `public.user_roles` (admin/rider/customer) checked via `has_role()`. Why: roles must never be user-editable.
- `src/services/session.ts` holds the signed-in user's profile in memory; `authService` in `src/services/api.ts` delegates to it so existing pages keep their API.
- Bookings, deliveries, payments and notifications are Cloud tables (id, user_id, reference, data jsonb). `src/services/cloudSync.ts` loads them into the `storage` cache on sign-in and writes diffs back, so pages keep reading synchronously. Why: avoids rewriting ~40 pages.
- Quotes, merchants, contact messages and complaints sync the same way; quotes/merchants/contact accept signed-out inserts (user_id null), only admins update, none are deleted. Newsletter writes straight to `newsletter_subscribers`. Why: public forms must work without an account.
