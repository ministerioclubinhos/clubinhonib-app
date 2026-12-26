# Engagement Module

The Engagement module facilitates interaction, communication, and feedback within the platform.

## Feed photo and video comments

`src/features/feed-photo-comments/` owns the API contract, TanStack Query cache,
author panel and media moderation screen. Active users comment inside the photo/video
viewer; every submission still waits for an administrator in the backend.
The author-facing interface uses neutral copy: Enviar comentário and Comentário
enviado!, without triage notices or pending/approved status badges.
Comentários shows approved comments only. Meus comentários shows the author's
own submissions with a delete action, without implying they are public.
A rejected comment shows “Comentário reprovado” and its reason to its author.
Text is rendered as text, never HTML.

`/adm/comentarios` preserves the Depoimentos tab. Fotos e vídeos
(`?tab=photos`) starts with pending comments and provides search, status filters,
pagination, photo/video preview, approve and reject/withdraw actions. Rejection requires
a nonblank reason; the field explains that the author will receive it. A stale review
returns a conflict; close and reopen it to review the current version.

Queries are scoped by photo and account identity. Drafts stay associated with
their photo when navigating; transport retries reuse a request UUID. Arrow keys
inside text inputs never change the photo. The viewer stacks image and comments
on mobile, with a sidebar for comments from `md` upward and 44px touch targets.
Opening a comment tab refreshes its content; the refresh button also reloads the
current list. Cloud photo previews in moderation reuse the shared media helper.

Requests use the shared Axios client and `/feed-photo-comments`; the API checks
activity, ownership and moderation roles. See
`../clubinhonib-api/docs/feed-photo-comments.md` for the exact DTOs and errors.
Regression coverage is in `e2e/unit/feed-photo-comments.spec.ts` and
`e2e/flows/feed-photo-comments.spec.ts` (real local API and browser).

### Notification center (bell) — `src/features/notifications/`

With the `notification_center_v2` flag on, `NavbarNotifications` renders the new
`NotificationBell`; with it off (or while the flag map is unavailable — the
fallback is `false`), the previous bell described in the next section is used.
That is the rollout/rollback switch; history and read states are untouched.

- **Categories** use server counts across pages. The bell groups repeated
  unread categories and links to filtered results. The native mobile selector
  avoids horizontal scrolling. Silent items count toward unread totals and
  skip local alerts. The detail uses internal routes from `routes.ts`.
  Real feedback from three roles exercises administrative grouping, actor
  exclusion and private access in the role suite.
- **Provider:** `NotificationProvider` is mounted once in `App.tsx`, inside
  `BrowserRouter`, above the navbar and the routes. It is inert without an
  authenticated session, while auth or flags are loading, and when the flag is
  off. It owns the session cycle and the alert channels; API data lives only in
  the TanStack Query cache under `['notifications', userId, …]`.
- **API:** `GET /notifications/me/summary` (counter, opaque revision, up to ten
  recent unread ids), `GET /notifications/me` (lean list, `status=all|unread`),
  `GET /notifications/me/:id` (private detail), `PATCH …/:id/read`,
  `PATCH …/read-all`. See `clubinhonib-api/docs/notifications.md`.
- **Polling:** the summary every 30 s while visible; when hidden, only the
  coordinator tab polls (60 s) and only if browser notifications are allowed and
  granted. Stops on 400/401/403/404; transient errors retry twice with backoff;
  paused offline; refreshed on focus/reconnect. The list is fetched only with the
  center open and is invalidated when the summary revision changes.
- **UI:** desktop `Popover` (420 px) anchored to the bell; below `md` a
  bottom sheet (`Drawer`, content height up to 85dvh, safe-area padding);
  route `/notificacoes` (protected,
  behind the flag) with `?notification=<uuid>` for the detail. Filters “Todas”,
  “Não lidas”, “Pendências”. Detail opens inside the center; opening/closing
  never marks as read — “Entendi” does. “Marcar avisos como lidos” asks for
  confirmation and covers notices not yet loaded; it never retries by itself.
  The bell's accessible name separates notices from pending items
  (“Notificações: 3 avisos não lidos e 2 pendências”); on network errors the last
  count stays.
- **Pending items:** `adapters/profileAlertsAdapter.ts` maps the six existing
  sources (e-mail verification — now linking to `/verificar-email` — photo,
  account info, personal data, preferences and the teacher club link, which
  opens `LinkClubModal` after closing the center). Bulk read never resolves them.
- **Novelty, sound and browser notifications:** `detectNovelty` compares unread
  ids from the summary with the ids already seen; the first response, long
  absences (> 5 min) and a fully new window are silent. An older notice exposed by reading from a full ten-item window is silent too. Equal timestamps still use identity. A visible tab plays a
  short synthesized tone (Web Audio, no file) when `notification_sound` is on and
  the person enabled it in Settings — off by default, with a “Testar som”
  sample button, 10 s cooldown, muted immediately and across tabs, no sound
  while the center is open. A hidden tab
  shows a generic browser notification (`browser_notifications` flag + preference
  + granted permission), without comment, reason or personal data; the click
  opens `/notificacoes?notification=<id>` through `public/notifications-sw.js`,
  which handles clicks and Web Push without intercepting fetches. Permission is requested
  only from the “Permitir notificações” click.
- **Tabs:** `BroadcastChannel` asks other tabs to refresh; Web Locks guard the
  “already alerted” marks in `localStorage` (opaque ids, 100 max, 7-day expiry),
  so two tabs never alert the same notice. Without Web Locks, only the visible,
  focused tab alerts and external alerts are suppressed.
- **Preferences:** `clubinho:notifications:v1:<userId>` stores only
  `soundEnabled` and `browserNotificationsEnabled` (“neste navegador”). Invalid or
  unavailable storage falls back to safe defaults in memory.
- **Session:** account change/logout cancels and removes the previous account's
  notification queries, stops audio, closes shown notifications and clears that
  account's marks. Late mutation responses from a previous account are ignored.
- **Login return:** `resolvePostLoginDestination` (auth routes) sends the person
  back to `/notificacoes` (optionally with a valid notice id) after password or
  Google login; any other `state.from` keeps the role's default home.
- **Web Push:** with browser permission granted and notifications enabled, a separate
  “Receber também com o site fechado” action appears if the API offers a public key,
  a secure worker, PushManager, Cache Storage and Web Locks are available.
  On iOS, install from the share menu to the Home Screen and open the installed app.
  Push delivery depends on browser and OS policy. Without a subscription, hidden
  polling works only while the page runs.
- **Installation:** the worker checks an opaque installation id and expiry in
  `clubinho-push-v1` before displaying generic copy. The association also records the
  account id for local cleanup. No JWT, message content or subscription keys are cached.
  Reload, reconnect and a 12-hour timer renew existing subscriptions. Expiration
  or application-key rotation requires another click. Disconnect clears local state
  before attempting browser unsubscribe and server removal, even offline. The server
  lease limits stale registrations. While active, push replaces automatic sounds
  and hidden polling on this installation. The center remains available.
- **Rollback:** disable sending on the API first. Serve the updated worker at the
  original root scope and URL with JavaScript MIME and revalidation, including
  during rollback. Verify the next activation and remove obsolete bindings before
  retiring the worker. Changing the React bundle alone does not uninstall a worker.
- **Tests:** `e2e/unit/notifications.spec.ts` (pure rules) and
  `e2e/flows/notifications-center.spec.ts` (real API: desktop, mobile, login
  return, single tone on a new notice). Each case uses an isolated account. All three
  profiles exercise sound, email settings, browser opt-in and push. The role suite
  in `e2e/flows/notifications-roles.spec.ts` creates the first notice through real
  moderation, then uses `e2e/support/notificationFixture.mjs` against the sibling
  API's local database for historical rows. The helper checks the exact temporary
  recipient, comment and real notice before inserting. It bypasses no application
  quota for live requests. Admin gets 112 rows, other roles 12 each. These are
  synthetic rejection volumes. Only the author receives a rejection, and admins
  have no global read privilege. The 320 and 390 px tests check internal overflow,
  touch targets of at least 44 px, pagination and filters. The Web Push flow uses simulated permission,
  PushManager and push endpoints with the registered worker. It exercises opt-in,
  disconnect and offline sign-out at mobile and desktop widths. The worker
  harness in `e2e/unit/notification-push.spec.ts` checks payload privacy and
  expired or missing associations. Manual checks on Firefox, Safari macOS,
  Android and iOS are still required for audio and browser notifications.

### Private rejection inbox (previous bell)

`NavbarNotifications` preserves profile alerts and club-link invitations and
renders the bell in desktop navigation and the mobile top bar. Photo notices
come from `GET /feed-photo-comments/notifications`, with owner-scoped query
keys, paginated history and a total unread count. Polling runs every 30 seconds
while the application is foregrounded; focus and opening the menu refresh it.
The list supports loading, empty, failure/retry, read/unread and more pages. It displays generic copy and reserves the rejection reason for the detail dialog.

Opening a notice displays the full comment and rejection reason in a mobile-first
dialog. “Entendi” calls `PATCH /feed-photo-comments/notifications/:id/read` and
refreshes the counter; closing alone leaves it unread. Read state survives reload.
Notice queries require an active session and the feed flag; changing accounts
remounts the bell/dialog to prevent stale private content from another account.
Existing profile alerts remain actionable.

The independent backend flag `email_feed_photo_comment_rejected` controls only
the corresponding email. Turning it off never disables the in-app inbox.
The E2E setup disables all `email_*` flags, including this one, while testing the
real rejection, private notice, acknowledgment and persistent history flow.

## 📁 Key Files

- **Features**:
  - `src/features/comments/`: Commenting system on posts and materials.
  - `src/features/feedback/`: System feedback submission.
  - `src/features/contacts/`: Directory or messaging features.

## 💬 Features

- **Social Interaction**:
  - Comments on shared images and materials to foster community.
  - Likes and reactions (if implemented) to encourage participation.
- **Feedback Loop**:
  - Direct channels for teachers to report issues or suggestions to admins.
  - Surveys for gathering broad input on ministry initiatives.
- **Directory**:
  - Access to contact information for coordinators and support staff.

## 🗂️ Admin listings: feedbacks, contacts and comments

`/adm/feedbacks`, `/adm/contatos` and `/adm/comentarios` are the same screen
with different content, so they share one shell:
`src/components/common/listing/`.

| Piece | Responsibility |
| --- | --- |
| `ListingLayout` | Header, toolbar slot, card grid, empty/loading states, pagination, dialog slot. |
| `ListingToolbar` | Search box, select filters, refresh. |
| `ListingCard` | The card itself: accent stripe, avatar, title, badges, excerpt, meta row, footer and actions. |

Each feature supplies only what is specific: which filters exist, what goes in
the card, and which dialogs open.

### Filtering happens on the server

The three listings used to download every row and filter in the browser. They
now send `page`, `limit`, `searchString`, the module's filters, `sort` and
`order`, and render the page the API returns. The search box is debounced
(`SEARCH_DEBOUNCE_MS`); changing a filter resets to page 1, because page 5 of
the previous result rarely exists in the new one.

### Mobile first

The shell is designed for the phone and grows into the desktop.

- Every responsive value starts at `xs`: `size={{ xs: 12, sm: 6, lg: 4 }}`,
  `p: { xs: 1.5, md: 2 }`. A style declared only under `md` is a bug.
- **Filters collapse behind a button below `md`.** Feedbacks has three selects;
  stacked, they pushed the grid off the first screen. The button carries a
  badge with how many filters are active, and opens a panel with a
  "Limpar filtros" shortcut.
- **Search and the two icon actions share one row on the phone**, so the
  toolbar costs a single line until the filters are opened.
- **Touch targets are at least 44px on `xs`**, enforced once in `ListingCard`'s
  action row — the screens pass `size="small"` buttons, which alone would be
  ~34px — and again in the pagination arrows.
- The card footer wraps to its own line on `xs`: with four 44px actions there
  is little room left on a 320px screen.
- `TablePagination` hides the "Por página:" label below `sm`; the select alone
  already says what it does.
- Dialogs go full screen on `xs`, with the actions stacked and full width.
- Height uses `dvh` where supported, so the browser bar does not cut the page.

### Contract rules

- The response types mirror the API's DTOs field by field. `contacts` in
  particular had a guessed type, because the route used to answer the raw
  entity.
- Requests carry only the fields the API's DTOs declare — validation runs with
  `forbidNonWhitelisted`, so one extra key is a `400`. `buildContactsQuery`,
  `buildCommentsQuery`, `buildFeedbacksQuery` and `buildUpdateCommentRequest`
  are the only places that assemble a query or a body, and each feature's
  `utils.spec.ts` locks the key set they produce.
- An empty search is **omitted**, never sent as `searchString=`.
- Publishing a comment is `PATCH /comments/:id/publish`, never a `PUT` carrying
  the whole comment. Editing never touches `published`.
- The admin comment listing keeps its rows in local state. It used to write
  them into the Redux slice the home page reads, so after opening the admin
  screen the home carousel showed unpublished comments.

Video comments keep the existing per-media endpoints and moderation rules. The
feed exposes Comentar for videos, pauses the inline player when opening the
viewer, and stacks the player and comments on mobile. Video controls are not
intercepted by photo swipe navigation. The moderation DTO includes optional
`mediaType` (missing means legacy photo); reviews use the native video player.
Mobile review dialogs use the full screen, internal scrolling, 44px actions and
safe-area padding. Browser coverage includes 320, 390, 768 and 1440px widths, plus
a shortened viewport while composing a video comment. No comment backfill or
schema change is needed.
