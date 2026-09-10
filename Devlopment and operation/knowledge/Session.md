# Session Log

> **Latest update — 10 September 2026:** Session 26 — Stage 1 security hardening. Assessment first, then implementation; see the full entry below.

---

## Session 26 — 10 September 2026 (Stage 1 security hardening: layered abuse protection, IP truth, session governance)

### Context
A full Stage 1 security review was requested with an explicit instruction to assess before coding, reuse what already existed, and avoid duplicate auth/session/IP/throttle/audit mechanisms. The assessment found the authentication core already **better than assumed** — refresh rotation, reuse detection, absolute session lifetime, one-session-per-user, and a per-request DB session check that makes revocation instant were all present and correct, and were left untouched. Two premises in the brief did not exist in this codebase: there was no `RequestClientInfo` service and no `X-Requested-With` defence.

### The headline finding
`main.ts` honoured `TRUST_PROXY`, but the variable was in **no env file** — not `.env`, not `.env.example`, not `.env.production.example`. Behind Nginx that means `req.ip` is the proxy container's address for every request on earth, so:
- `ThrottlerGuard` put the entire internet in **one bucket** (5 OTP sends/min, 60 req/min *combined*) — simultaneously a trivial login DoS and a total loss of per-attacker throttling;
- every `AuditLog.ipAddress` recorded the proxy, making login-activity tracking worthless.

A second, subtler bug surfaced while fixing it: the stock throttler keys on `req.ips[0]`, which is the **left-most** `X-Forwarded-For` entry — fully client-supplied. Enabling `TRUST_PROXY` alone would have made rate limits *spoofable*. The new extractor uses `req.ip` (the first address the trusted hop count vouches for) and there is a regression test for exactly this.

### What was built
| Area | Change |
|---|---|
| IP truth | New `RequestClientInfoService` — the single authoritative extractor. Replaced the two duplicated inline implementations (`auth.controller`, `audit-log.interceptor`) and the throttler's own. Ignores forwarded headers outright when no trusted proxy is configured. `TRUST_PROXY` added to both env templates with a warning logged if unset in production. |
| Rate limiting | `RedisThrottlerStorage` on the existing ioredis dependency (counters now survive restarts and federate across replicas), falling back to in-memory rather than failing requests. `ClientIpThrottlerGuard` keys on the authoritative IP and returns a uniform message. Admin login tightened to 5/min. |
| Abuse protection | `AuthAbuseService`: **IP+account → account → IP behaviour**. Layers A/B protect the *account* (5 failures from one address, or 10 across addresses → 15-min protection). Layer C blocks an *address* only on ≥5 **distinct** accounts AND ≥15 failures in 15 min, temporarily, escalating 15 min → 1 h → 6 h, never permanently, authentication endpoints only. |
| Shared-IP safety | Explicit requirement: 100 users behind one office IP, one of them failing repeatedly ⇒ that account is protected, the IP is untouched. Enforced by the distinct-account requirement in Layer C and covered by a dedicated test. |
| Session governance | `AuthSession` now records `ipAddress` + `userAgent` (the column existed but was never written). Admin session list/revoke (`GET/DELETE /api/auth/sessions`) using the previously-unused `ADMIN_ACTION` reason. |
| IP block management | New `BlockedIp` table + admin API. Automatic blocks always carry an expiry; only an admin can create a permanent one; expired blocks self-heal on read and emit `IP_AUTH_BLOCK_EXPIRED`. Blocking your own current address is rejected. |
| Audit completeness | Added `SESSION_CREATED`, `SESSION_REVOKED_NEW_LOGIN`, `ADMIN_SESSION_REVOKED`, `REFRESH_FAILED`, `REFRESH_REUSE_DETECTED`, `ACCOUNT_PROTECTION_ENGAGED`, `IP_AUTH_BLOCK_*`, `ADMIN_IP_BLOCK_*`, `OTP_VERIFY_FAILED`, `REGISTRATION_COMPLETED/FAILED`; logout now carries IP/UA. Reused the existing audit system throughout. |
| Admin UI | New `/admin/security` page: sessions (device, IP, last used, revoke) and IP blocks (create/unblock), with an in-page warning about shared public IPs. |
| CSRF depth | `TrustedOriginGuard` on `POST /auth/refresh` — the only cookie-authenticated route. Deliberately *not* a CSRF-token system, which would duplicate the `SameSite=Strict` + path-scope + CORS protection already in place. |
| Headers / limits | CSP added at the edge for the SPA (Razorpay scoped in). `client_max_body_size` cut from a global 500 MB to 1 MB, with 500 MB restored only on `/api/uploads/`. |
| Crypto hygiene | Constant-time comparison for the Razorpay checkout signature (the webhook path already compared safely). `MEDIA_TOKEN_SECRET` separates media-link signing from `JWT_SECRET`, falling back to it when unset. Error responses no longer echo the query string (media tokens live there). |
| Dead code | `Admin.passwordHash` / `failedAttempts` / `lockedUntil` dropped — unreferenced by any source file. Unused `JWT_REFRESH_SECRET` / `JWT_REFRESH_EXPIRES_IN` removed from the templates. |
| Dependencies | `pnpm audit` **31 → 4**. multer 2.2.0 → 2.3.0 (the root override was pinning the vulnerable version), nodemailer → 9.1.1, plus range-scoped overrides for js-yaml, qs, glob, fast-uri, picomatch, tmp, nanoid, ajv, webpack, file-type. |

### Correction to the Session 24 record
Session 24 documented admin password brute-force lockout (5 attempts → 15-minute lock). **That code no longer exists** — admin sign-in moved to email OTP (`adminLoginWithOtp`) and the password path was deleted with it, leaving three orphaned columns. `AGENTS.md` claimed a protection that was gone. Corrected, and the columns are now dropped.

### Documented as not applicable (rather than built)
Password policy / complexity / reset expiry (no password auth exists anywhere); tenant isolation (single-tenant — no tenant model, isolation is per-customer and already enforced); MFA rate limiting (OTP *is* the primary factor); WAF / DDoS / Zero Trust / SIEM / IDS / geo / device fingerprinting (infrastructure-stage); DB encryption at rest (Lightsail volume-level, never claimed as application-level).

### Deliberately deferred
4 remaining `pnpm audit` findings, each with a reason: `extract-zip` ×2 (**no patched release exists**; reached only by `@puppeteer/browsers`' browser *downloader*, which is never used — the certificate renderer points at the system Chromium), `@nestjs/core` (needs a Nest 11 major upgrade), `uuid` inside `bull` (forcing uuid 11 into the queue library is riskier than the advisory).

### Verified
Prisma schema valid; migration `20260910120000_security_hardening_stage1` applied to the dev database and inspected (`BlockedIp` created, `Admin` password columns gone). `tsc --noEmit` clean on API and web; `nest build` and `vite build` green; eslint 0 errors on both (also fixed one pre-existing unused-var error in `AdminMaterials.tsx` that was failing lint). **302/302 unit tests pass**, up from 283, including 17 new security tests. Live smoke tests against a running API: `/api/health` 200; `/auth/sessions` and `/security/blocked-ips` 401 unauthenticated; `/auth/refresh` 403 from a hostile Origin and 401 from an allowed one; a 7-request burst returned 429 with the uniform message; Redis inspected directly to confirm `throttle:*` and `authabuse:*` keys — proving the Redis store is live rather than the in-memory fallback.

### Not verified
No browser QA of the new `/admin/security` page (it typechecks, lints and builds, but has not been seen rendering). Nothing was exercised against the production host — `TRUST_PROXY` and `RAZORPAY_WEBHOOK_SECRET` in the deployed `.env` still need to be confirmed there.

### Next Session Priority
1. Deploy: set `TRUST_PROXY` (**2** if Cloudflare proxies the domain, **1** if it is DNS-only), add `MEDIA_TOKEN_SECRET`, rebuild images (lockfile changed), reload Nginx, then confirm audit-log IPs show real public addresses.
2. Browser QA of `/admin/security`, and confirm the new CSP does not break Razorpay Checkout.
3. Everything still pending from Sessions 17–25 (visual QA of the 3D redesign, uploaded-media QA).

---

> **Latest update — 02 September 2026:** Session 24 was a security-hardening pass. Admin login gained brute-force protection (5 failed password attempts → 15-minute account lock, backed by new `Admin.failedAttempts`/`lockedUntil` columns + migration). The production API Dockerfile now runs as a non-root user (`appuser`). The shared config removed insecure fallback defaults for `JWT_SECRET`/`DATABASE_URL`/`REDIS_URL` (fail fast) and aligned `JWT_EXPIRES_IN` to `15m`. A dead `logger.warn` after an unconditional `throw` in the Razorpay webhook handler was fixed. `.gitignore` now covers `.env.development`, and the tracked dev env file is a placeholder template (no real secrets). Documented the new Security Guidelines in `AGENTS.md`. Admin-lockout tests added; full API suite 272/272 passes; API build, web build, and lint all green. Inherited high + moderate `pnpm audit` findings (Puppeteer, Nest/Bull majors) consciously deferred.

---

## Session 24 — 02 September 2026 (Security hardening: admin lockout, non-root containers, config hardening)

### Context
A focused hardening pass prompted by the standing security audit. It did not touch features or UI — it closed several HIGH/CRITICAL recommendations: brute-force protection on admin login, non-root production containers, removing insecure secret fallbacks, and secret-management hygiene (untracked env files, placeholder templates).

### 1. Admin login brute-force protection (HIGH)
`adminLogin` in `apps/api/src/modules/auth/auth.service.ts` now:
- Rejects with `429 Too Many Requests` when `admin.lockedUntil` is in the future.
- On a wrong password, increments `failedAttempts` and, at `ADMIN_MAX_LOGIN_ATTEMPTS` (5), sets `lockedUntil` = now + `ADMIN_LOCK_MS` (15 min). Tracks the consecutive counter on the `Admin` row each failed attempt.
- On a successful login, resets `failedAttempts` to 0 and clears `lockedUntil`.

Schema: added `failedAttempts Int @default(0)` and `lockedUntil DateTime?` to the `Admin` model; new migration `20260902030000_add_admin_lockout`; regenerated the Prisma client. Constants exported from `auth.service.ts`. Four new unit tests cover the increment, the lock trigger, the locked-429, and the valid-login reset.

### 2. Non-root production container (HIGH)
`infrastructure/docker/api.Dockerfile` previously ran `node dist/main.js` as **root**. Now it creates `appuser`/`appgroup`, `chown -R appuser:appgroup /app`, and sets `USER appuser` before `CMD` — preserving the `USER` directive pattern required for production.

### 3. Config hardening (HIGH)
`packages/config/src/index.ts` dropped insecure fallback defaults: `JWT_SECRET`, `DATABASE_URL`, and `REDIS_URL` are now left `undefined` (fail fast) instead of falling back to placeholder strings, and `jwtExpiresIn`'s default was aligned from `7d` to `15m`. Verified no source imports `@antony/config`, so there is zero blast radius.

### 4. Webhook dead-code fix (MEDIUM)
In `payments.service.ts` `handleWebhook`, the `logger.warn("...not configured — skipping...")` after an unconditional `throw UnauthorizedException` was unreachable. Moved the warn before the throw so the diagnostic actually emits.

### 5. Secret-management hygiene (MEDIUM)
`.gitignore` now covers `.env.development` (it was tracked). The tracked `.env.development` is now a placeholder template — real values live in ignored local files. Confirmed via `git ls-files` that `.env`, `.env.local` etc. are untracked.

### 6. Documentation (LOW)
Added a **Security Guidelines** section to `AGENTS.md`: secrets management, brute-force constants, non-root containers, payment webhook HMAC verification, and config/rules.

### Verified
Full API test suite 272/272 (17 suites) including the 4 new admin-lockout tests; `nest build` green; web production build green; `eslint` exit 0. Prisma generate clean.

### Not verified / deferred
No live browser or API interaction this session (pure hardening pass). The inherited `pnpm audit` findings stay open and deferred: 1 high (Puppeteer's archive helper, no patched release) and 4 moderate (coordinated Nest/Bull major upgrades). Older `.env` values should be rotated at the providers if they ever touched git history.

---

## Session 21 — 26 August 2026 (Hero scroll performance fix, login page visual overhaul, OTP animation upgrade)

### Context
Continuation of the still-uncommitted `redesign/3d-learning-experience` work from Session 20. Four separate asks in one session: (1) fix reported scroll lag/jank on the home hero, (2) make the login page more elegant, (3) then explicitly replace its 3D visual panel entirely with something eye-catching and animation-free, (4) reproduce an OTP animation from a user-supplied reference video (motion language only) on the shared `OtpInput`. The Chrome extension connection prompt was retried three times across the session and never completed — every change below is typecheck/lint/build-verified only, still not seen rendering.

### 1. Hero scroll performance fix
Root cause: nothing in this codebase ever paused a WebGL render loop or a video-scrub loop once mounted — no `IntersectionObserver` existed anywhere in `apps/web`. The home hero's Canvas (`frameloop="always"`, 7 real-time lights, several `useFrame` subscriptions) and `BrainAnchor`'s video-seek rAF loop both ran forever, even hundreds of vh after the hero scrolled out of view, stealing frame budget from scrolling anywhere else on the page.

Fix: `Hero.tsx` now tracks `isInView` via an `IntersectionObserver` (600px rootMargin so pausing/resuming is never visible as a pop) on the hero's own section. `BrainAnchor`'s `scrubbingEnabled` is gated by it (stops the video-seek loop and resets `currentTime` when off-screen). `ThreeCanvas`'s `frameloop` prop gained a `'never'` option (fully halts the R3F render loop, including every `useFrame` below it, without unmounting the canvas or losing the WebGL context — avoids a remount flash), threaded through a new `HeroScene` `active` prop.

### 2–3. Login page: icon inputs, then a full 3D-to-gradient panel swap
First pass (in response to "make it more elegant"): added `mail`/`lock`/`eye`/`eye-off` icons to the shared `Icon` set, a new `IconField` component (label + leading icon + optional right-side action) used across `Login.tsx` (admin) and `PortalLogin.tsx` (student email step), a password show/hide toggle on admin login, and polish to `AuthShell` (brand mark + wordmark, top gradient accent bar, richer background blobs + dotted texture).

Second pass, on explicit follow-up ("that login page right side design is very bad... i dont want that UI animation"): removed the 3D visual side entirely — deleted `scenes/LoginScene.tsx`, its `LazyLoginScene` export, and `LoginStaticVisual` (all now-dead code, not left behind). Replaced with a bold static gradient showcase panel (blue → violet → cyan, plain CSS/HTML, zero WebGL): brand headline reusing the homepage hero's copy, a stat strip using the *same real numbers* as the homepage `TrustStats` (25+ courses, 4,000+ students, 100% verified — no invented figures), the existing per-page `highlights` prop rendered as frosted checklist pills, and a static (non-animated, fixed 5° tilt) course-progress card mockup. Only motion left is the same one-time `Reveal` fade-in already used on the form side — no continuous/looping animation anywhere on the page now.

### 4. OTP animation upgrade (reference video → shared `OtpInput`)
User supplied a local `.mp4` reference. `ffmpeg` wasn't installed; used Python's already-available `opencv-python` to extract and tile sampled frames into contact sheets (`cv2.VideoCapture` + manual frame grid) so the animation could actually be inspected frame-by-frame rather than guessed at — confirmed timing (30fps, 6.47s), the digit-fill sequence, and an elaborate ~1.6s pink→green card-stack-morph completion sequence. Per explicit instruction, only the *motion language* was taken from the video (entrance stagger, focus response, digit pop, completion beat) — no colors, gradients, or the video's own multi-second morph; the user's own written spec (300–600ms completion cap, avoid excessive/flashy motion) took precedence over literally reproducing the reference.

Rebuilt `components/ui/OtpInput.tsx` (confirmed as the single shared component behind `PortalLogin`, `Checkout`, and `EnrollOtpModal` — no duplicate OTP implementations existed) with framer-motion (already a project dependency, no new library installed):
- Entrance: opacity/y/scale stagger per box, ~45ms apart, same eased curve already used by `Hero.tsx`/`PortalLogin`'s step transitions.
- Focus: `focus:scale-[1.03]` on the input itself, reusing the box's existing brand-color focus ring — no new color added.
- Digit entry: input text made transparent (`caret` stays visible) with an absolutely-positioned animated overlay span showing the digit (scale 0.75→1, opacity, translateY) — the real `<input>` still holds the actual value for keyboard/paste/screen-reader behavior, so nothing about typing, autofill, or accessibility changed underneath.
- Backspace: now clears-and-stays if the current box has a digit (reverse pop via exit animation), only moves back a box if it's already empty — matches the explicit spec, a small behavior adjustment from the old "always move back" logic.
- Paste: distributes in one state update (verification isn't delayed) but each box's entrance gets a tighter 35ms stagger specifically when the fill came from a paste vs. normal typing.
- Error: one-shot `[0,-5,5,-3,0]` horizontal shake (via `useAnimationControls`) plus a brief `red-400`/`red-500` border/ring flash (existing tokens), auto-clearing after 500ms.
- Success: boxes cross-fade out, a checkmark badge ("Verified") cross-fades in, reusing the same `emerald-500`/`check-circle` already used for the "done" step indicator on the portal login page — total ~400ms, within the requested 300–600ms budget.
- `prefers-reduced-motion`: stagger, scale, digit-pop motion and the shake are all skipped; only color/opacity transitions remain; functionality identical either way.

Wired `error`/`success` props from each of the three consumers' mutation state (`isError`/`isSuccess` — zero new parent state needed) and wrapped each existing success callback (navigate / step-change) in a `window.setTimeout(OTP_SUCCESS_HOLD_MS)` (480ms, exported from `OtpInput.tsx`) so the success badge is actually visible before the page moves on.

### 5. Bug found and fixed: portal login never showed the new success animation
User reported "after entered the otp animations is not come." Investigation found `useCustomerLogin` (`hooks/use-portal.ts`) navigated to `/portal` **immediately** inside its own `onSuccess` (before the component's delayed navigate ever got a chance), and `PortalLogin.tsx` had a second, independent effect that also redirects the instant `customer` becomes truthy in the store — both fired in the same tick the OTP verified, unmounting the page before the success animation could render a single frame. Fixed by removing the hook's eager `navigate()` (single caller, safe) and adding a `justLoggedInRef` guard so that effect steps aside for a login that just happened on the same page, letting the deliberate delayed navigate own the transition. `Checkout.tsx` and `EnrollOtpModal.tsx` never had this problem — neither of their mutation hooks had a hook-level navigate.

### Verified
`tsc --noEmit`, `eslint`, and `vite build` all green after every change (re-run repeatedly through the session, not just at the end). No backend, API, auth logic, validation, or route-guard behavior changed — only when existing success/error callbacks fire and how the OTP UI presents itself while they're pending.

### Not verified
**Browser visual QA remains the single biggest gap, now across three consecutive sessions (17, 20, 21).** The Chrome extension connection prompt was retried multiple times this session (including after the user connected on a different device than expected) and never completed on this Windows machine. Specifically unconfirmed: the hero's actual scroll smoothness post-fix (the user's own 11-point checkpoint QA plan from earlier this session never ran), the new login page's real visual balance, and every OTP animation beat described above — all reasoned from code + a hand-extracted video-frame analysis, never seen rendering.

### Next Session Priority
1. **Get Chrome connected and actually look at the app** — hero scroll (0–100% checkpoints, mobile 390px), the login page redesign, and the full OTP animation pass (entrance/focus/digit/backspace/paste/error/success) all still need real browser confirmation.
2. Confirm the portal-login navigation-race fix actually shows the "Verified" badge before redirecting.
3. Everything already pending from Sessions 17–20 (uploaded-media QA, DRM/HLS, `LearnerConstellation.tsx`'s fate, production readiness) is still pending.

---

## Session 20 — 25 August 2026 (Portal shell, video-URL fix, Course/Plan merge, and the home hero's long 3D iteration)

### Context
One long session covering a grab-bag of small fixes plus a large, repeatedly-redirected redesign of the home hero's 3D centrepiece. No Chrome extension connection was available at any point, so **nothing in this session was visually confirmed in a browser** — every change is typecheck + lint + production-build verified only. Flagged explicitly after every change; still true at session end.

### Small fixes (delivered early, stayed unchanged for the rest of the session)

| Item | What changed |
|---|---|
| Portal duplicate Logout | `/portal` and `/admin` were both nested under the public `RootLayout`, so the global `Header`'s own Logout (shown when signed in) stacked on top of each shell's own Logout. Pulled both route trees out from under `RootLayout` in `App.tsx`; `PortalLayout` rebuilt on the same Flipkart-style gradient top bar + horizontal nav as `DashboardLayout`, replacing the old sidebar. One Logout each now. |
| Purchased-course video wouldn't play | Root cause: uploads return relative paths (`/uploads/videos/...`); rendered directly as `src`, they resolved against the **web** origin, not the **API** origin → 404. Added `resolveMediaUrl()` (`apps/web/src/lib/format.ts`), applied across every video/image/material reference (portal course content, course cards, course detail, checkout, trainers section, admin materials). |
| Admin Course/Plan split | Pricing plans were a separate `/admin/plans` page. Moved plan add/edit/delete inline into `CourseFormModal` (same pattern as the existing recorded-videos section); removed the standalone page, nav entry and route. Backend `course-plans` API untouched. |
| Missing "Home" link in portal/admin | Both shells lost the public-site link when pulled out of `RootLayout`. Added an explicit Home button to both top bars (`home` added to the shared `Icon` set). |

### The home hero's 3D — five redirects in one session

The hero's 3D subject changed **four times** this session, each on explicit direction:

1. **`LearnerConstellation`** — replaced the original literal low-poly "graduate" mesh (`Avatar3D.tsx`, deleted) with a particle-based figure that assembles into a silhouette at rest and scatters into an orbiting point cloud on scroll. Based on a quick web-trends check (2026 hero design moving away from single static floating objects toward scroll-tied transformation).
2. **`LearningCore`** — user supplied a ~3200-line "3D Homepage Redesign Master Specification" md file. Planned via `EnterPlanMode`; user chose the existing per-section-Canvas architecture over a shared camera-rig rewrite, and Hero-only scope for this pass. Built: faceted glass icosahedron shell (`meshPhysicalMaterial` transmission, tier-gated), layered `GlowOrb` energy, three thin orbital rings, a 6-slot hexagonal ring of orbiting course/category chips labelled with **real** featured-course/category titles via `drei`'s `<Html>`. Hardened `Scene3D` with an `ErrorBoundary` (WebGL exception → static fallback, not a crashed page) as shared plumbing. User's visual review then called it "gray/plastic, too small, chips random, too much empty space, brand colours weak, navbar too close to old shell" — revised the shell material (rim-light trick, stronger transmission/clearcoat), bumped scale 1.32×, rebalanced `Hero.tsx` to a 45/55 layout with aurora concentrated behind the visual, lighter trust row, "Explore Courses" CTA, and added real Categories/Trainers links to the public navbar.
3. Full remaining spec implemented on request (Course Universe entrance tuning via a new `StaggerItem` `scaleFrom` prop, a Featured-Course→3D-laptop scene, an Achievement section using **real** platform value props rather than fabricated per-user stats, a Certificate-reveal section reusing `Certificate3D`, an enhanced closing `CtaBanner`) — then the Featured-Course scene was explicitly removed one message later ("remove this", pasting its rendered content) and deleted cleanly (component, scene, laptop mesh, CSS fallback, lazy export).
4. **`WorkspaceAvatar`** — user asked to drop the 3D entirely in favour of a seated figure typing at a laptop. Built with a proper shoulder→elbow→hand pivot chain. First pass had real, math-confirmed bugs (worked out by hand — no renderer available): arms not actually connected, one hand off the laptop entirely, both hands floating above the desk, a gap between knee and shin, desk at seat height (legs clipped through it), chair floating below the feet with no backrest. Rebuilt the arm chain and repositioned desk/chair/legs to match; a follow-up fix enlarged the hand spheres (0.075 → 0.105 radius), which had been visibly undersized against the rest of the figure.
5. **`NeuralConstellation`** — user pointed at a reference project (`stitch_antony_3d_course_platform`, a Stitch/Tailwind export) and asked to extract *only* the 3D animation from it. That reference was almost entirely flat 2D markup with AI-generated "3D-style" stock photos; the one real animation was a raw-Three.js neural constellation (~40 points + synapse lines + a pulsing wireframe icosahedron), running as an always-on full-page background with no tier-gating. Ported the concept (not the code) into this project's own `Points`/`bufferGeometry` conventions, first as a small ambient accent behind `WorkspaceAvatar`. User then asked to drop the avatar entirely and make the constellation the hero's primary visual — deleted `WorkspaceAvatar.tsx`, scaled the constellation up (1.4×) as the sole hero subject, made the glowing core visible on medium tier too (previously high-tier only, to avoid mobile getting a bare dot cloud).

### "Why us" gets its own live 3D too
User asked to carry "the hero's design" past the hero. First pass (a faint static CSS dot/line pattern behind the feature grid) was judged too subtle/not the real thing; clarified via `AskUserQuestion` that they wanted the actual WebGL animation, not a CSS echo. Built `scenes/WhyUsScene.tsx` mounting a second, independent `NeuralConstellation` instance (scaled 1.7×, high-tier only) behind the "Why learn with us" feature cards, with the earlier CSS pattern kept only as the `Scene3D` fallback. Noted directly to the user: this means two live WebGL canvases can render simultaneously while scrolling between the two sections (no visibility-based pausing exists in this codebase) — accepted as the explicit trade-off for wanting the real animation twice.

### Known loose end
`components/three/LearnerConstellation.tsx` (item 1 above) is still in the repo but **unused** — nothing currently imports it after the hero moved on to `LearningCore` → `WorkspaceAvatar` → `NeuralConstellation`. Left in place rather than deleted since it's a distinct, working piece that could suit a future Achievement/Certificate moment; worth revisiting next session — either wire it in somewhere or delete it.

### Verified
`tsc --noEmit`, `eslint`, and `vite build` all green after every single change described above (re-run each time, not just at the end) — 0 lint errors throughout, same 2 pre-existing warnings (`ErrorBoundary` console statement, a `CourseContent` exhaustive-deps warning) the whole session. No backend, API, auth, payment, or routing-destination changes. **No browser visual QA at all** — every "does this look right" question in this session was answered by hand-worked coordinate math or careful re-reading, never by seeing it render. This is the single biggest gap before any of this ships.

### Next Session Priority
1. **Browser visual QA is now overdue across two full redesign sessions.** Get the Claude-in-Chrome extension connected (or check locally) and look at: the neural-constellation hero at desktop/tablet/mobile widths, the "Why us" section with two simultaneous WebGL canvases, reduced-motion fallbacks, and the CSS static fallbacks on a forced low-tier device.
2. Decide `LearnerConstellation.tsx`'s fate (reuse or delete).
3. Confirm the `resolveMediaUrl()` fix actually plays an uploaded video end-to-end (still only logic-verified).
4. Everything already pending from Session 19 (uploaded-media QA, DRM/HLS for real anti-skip) and Session 17 (merge `redesign/3d-learning-experience`, production readiness) is still pending.

---

## Session 19 — 24 August 2026 (Recorded learning, certificate gate, and portal fixes)

### Delivered

- Admin course edit form now includes **Recorded course videos**, for MP4/WebM/MOV uploads or hosted video URLs with lesson title, duration, and order.
- Added admin `POST /api/uploads/video` local upload support (`uploads/videos`).
- The learner player has no native forward-seek controls, supports restart/back 10 seconds, saves checkpoints, and rejects large forward jumps or premature completion at the API.
- Course completion requires every recorded video to be completed. Valid completion automatically creates and sends the certificate once through the existing email/WhatsApp queue.
- YouTube page URLs render as privacy-enhanced portal embeds. They are display-only and cannot satisfy verified no-skip certificate completion; use uploaded video media for that.
- Fixed the learner Materials crash, `Cannot read properties of undefined (reading 'length')`: the course-material endpoint returns an array, not a paginated object.
- Local MailHog OTP delivery verified at `http://localhost:8027`; Gmail is not configured yet.

### Verification and next steps

- API incremental compilation, web production build, and API health check passed.
- The new **3D website** course currently has no saved recorded-video rows, which is why the learner sees “Select a lesson to play.” Add a lesson title and URL/file, then use **Upload / Add recorded video**.
- Perform authenticated browser QA for uploaded-media playback, checkpoint persistence, completion gate, and automatic certificate notification.
- Protected HLS/signed media/DRM is required for production-grade anti-skipping; normal browser MP4 playback cannot prevent a determined user accessing the direct media URL.

> **Latest update — 22 August 2026:** Session 17 completed the full "Future Learning Universe" frontend redesign on branch `redesign/3d-learning-experience` — a premium light theme, a progressive-enhancement 3D layer and a page-by-page rebuild of every customer-facing and admin surface. Backend, database, API contracts and business logic are untouched (API suite still 249/249). Browser visual QA could not be run this session because the Chrome extension was not connected.

---

## Session 17 — 22 August 2026 (Complete premium 3D redesign — "Future Learning Universe")

### Focus
Transform the completed application's frontend into a premium, responsive, light-theme 3D learning platform without touching the working engine. Branch `redesign/3d-learning-experience` off `bugs/v1` @ `83842db`.

### Design system
`apps/web/src/styles/tokens.css` rebuilt on the mandated palette (`#2563EB` / `#7C3AED` / `#06B6D4` / `#EC4899`), a 10–32px radius scale, three elevation tiers plus brand glows, the glass system and the hero/aurora/mesh gradients. `tailwind.config.cjs` re-anchors the brand ramp so `brand-600 === #2563EB`, adds semantic surface/ink colours, radius + shadow + gradient tokens and motion keyframes; the legacy `shadow-card` aliases are kept so untouched markup keeps rendering. `globals.css` gained the shared component layer (buttons, card variants, panels, stat tiles, table shell, form fields) and a global `prefers-reduced-motion` kill switch.

### 3D architecture — static first, always
| Layer | Contract |
|---|---|
| `use-device-capabilities` | Reports a render tier (**high** desktop / **medium** capable phone / **low**) from WebGL support, pointer type, viewport, data-saver, cores and memory |
| `Scene3D` | Paints the CSS static visual first, loads WebGL lazily behind it, cross-fades in. Low tier keeps the static forever |
| `ThreeCanvas` | One canvas wrapper: lighting, dpr clamping, antialias by tier |
| Geometry | Procedural and download-free — `LearningUniverse`, `LaptopModel`, `CourseShowcase`, `Certificate3D`, `Pedestal`, `GlowOrb`, `FloatingObject`, `ParticleField`. Tens of objects, never hundreds |
| Code-splitting | `scenes/lazy-scenes.ts` keeps three.js out of the initial bundle entirely |

Motion primitives: `Reveal`, `Stagger`, `Parallax`, `MagneticButton`, `CountUp`, `TiltCard`, `MouseParallax`, `PageTransition` — every one reduced-motion aware.

### Pages rebuilt
| Surface | What changed |
|---|---|
| Header / Footer | Scroll-to-glass header with animated active indicator and accessible mobile sheet; footer converted to the light theme. Every existing route still reachable |
| Home | 3D hero learning universe (scroll-recedes), TrustStats count-ups, WhyUs, featured/new/popular grids, categories, **new** LearningJourney 5-node scroll-filled path, trainers, testimonials, FAQ, closing CTA |
| Courses | Glass filter bar over a light hero band, debounced icon search, category chips, animated filtering, premium pagination |
| Course Detail | Two-column hero with a scroll-driven 3D course showcase, elevated content cards, sticky sidebar (price / plans / batches), mobile sticky enrol bar |
| Login + PortalLogin | Shared `AuthShell` — calm 3D education visual beside a plain HTML form; OTP step indicator and animated transitions |
| Checkout | Deliberately 2D and trustworthy: animated stepper, elevated form cards, radio plan cards showing the real total on the pay button, order summary with trust points |
| Payment results | Shared `PaymentResultShell` running the dot → circle → mark → particles → card sequence; success bursts, failure/cancel stop before the particles |
| Learner portal | Icon sidebar, gradient welcome panel with an animated progress ring, count-up KPI tiles, live-session + continue-watching panels, achievement badges **derived from real data**, per-course progress, activity timeline; lesson timeline in Course Content, LIVE pulse on sessions, card layout for payments below `md` |
| Certificates | 3D reveal on a lit pedestal with every action and fact in HTML outside the canvas; public verify page rebuilt on the same scene |
| Admin | Clean, professional, zero WebGL: gradient icon nav, KPI tiles, panelled charts on the new tokens, `table-shell`/`table-head`/`table-row` swept across all 11 pages, animated portal-rendered modals |

### Performance
Route preloading is now audience-scoped and idle-scheduled (was: eagerly importing all 30 route chunks on first paint). Vite `manualChunks` split the vendors: **app code 486 kB → 47 kB**, `vendor-react` 217 kB, `vendor-motion` 139 kB, `vendor-data` 92 kB, and the 898 kB three.js chunk is only ever fetched lazily on a capable device.

### Key learning
`position: fixed` is relative to the nearest **transformed** ancestor, not the viewport — once route transitions wrapped every page in a `motion.div`, any modal rendered inside a page would have been positioned against that wrapper. `Modal` now renders through `createPortal` into `<body>`.

### Verified
Web typecheck clean, lint 0 errors (1 pre-existing `no-console` warning), production build green, every redesigned module transforms cleanly through the Vite dev server, and the API suite still passes **249/249** — no backend file was touched on this branch (`git diff 83842db...HEAD` outside `apps/web` shows only knowledge docs and `pnpm-lock`).

### Not done
- **Browser visual QA** — the Chrome extension was not connected, so no page was inspected at desktop/tablet/mobile widths, and neither the WebGL scenes nor the reduced-motion fallbacks were confirmed rendering in a real browser. This is the first thing to do next session.
- E2E suite not re-run (unchanged since Session 16's port move).

### Files
`apps/web` only — 3 commits of infrastructure (design system, 3D/motion layer) and 6 of page work. New: `components/three/*`, `components/motion/*`, `components/portal/*`, `components/payment/*`, `scenes/*`, `components/ui/{Icon,BrandMark,SectionHeading,CourseCardSkeleton}.tsx`, `components/layout/AuthShell.tsx`, `components/home/{TrustStats,LearningJourney}.tsx`, `hooks/{use-mouse-parallax,use-scroll-progress}.ts`. Added `@types/three` (dev dependency).

### Next Session Priority
1. Browser visual QA across desktop / tablet / mobile, plus reduced-motion and WebGL-off passes.
2. Merge `redesign/3d-learning-experience` once QA signs off.
3. Production readiness (unchanged): real Razorpay keys, `WEB_URL`, SMTP auth, WhatsApp, cloud storage, server + SSL + domain.

---

## Session 16 — 22 August 2026 (Frontend visual foundation and local development recovery)

> Session 16 established the frontend-only 3D visual foundation (design tokens, motion/3D fallback infrastructure, sticky scroll-scrubbed hero video, refreshed public/admin shells, and lazy-route preloading). Local Prisma development connectivity was recovered by moving the project PostgreSQL host port from `5432` to `5435`; web build, Prisma startup, and API health check passed. Business logic was unchanged. Individual redesign work for checkout, payment results, learner dashboard, certificates, recorded/live videos, and deeper admin views remains pending; E2E was not rerun after the port recovery.

---

## Session 15 — 15 August 2026 (Sample certificate design — full integration: template + API + PDF)

### Focus
User asked for a sample certificate design in the certificate module usable for ALL courses. Chose full integration: a rendered certificate template served as PDF by the API, with preview wired into the portal and admin. (Previously certificates had no design at all — admin pasted an external PDF URL.)

### What was built
1. **Certificate HTML template** — `apps/api/templates/certificate/certificate.html`: A4 landscape, indigo (#4f46e5) + gold (#c9a227) theme matching the brand, double border with corner ornaments, "A" emblem + brand name/tagline, "CERTIFICATE OF COMPLETION", student name, gold SVG flourish, course title, meta row (Certificate ID + Date of Issue), two signature blocks (issuer + authorized signatory) and a gold VERIFIED seal with the public verify URL; `{{#if revoked}}` renders a red diagonal VOID stamp. Handlebars vars: studentName, courseTitle, certificateId, issuedAt, issuerName, issuerTitle, authorizedBy, verifyUrl, appName, year, revoked.
2. **CertificateRenderService** (`certificate-render.service.ts`) — `puppeteer-core@22` + system browser (auto-detects Edge x86/x64 + Chrome x86/x64 on Windows and common Linux/macOS paths, or `CERTIFICATE_PDF_BROWSER_PATH`); `renderHtml()` + `renderPdf()` (A4 landscape, printBackground, preferCSSPageSize).
3. **Service** — `CertificatesService.renderPdf(id, customerId?)` / `renderHtml(id, customerId?)`; variables built from cert + customer + course, issuer from `CERTIFICATE_ISSUER_NAME`/`CERTIFICATE_ISSUER_TITLE`, verify URL from `WEB_URL`, `revoked` from status.
4. **Endpoint** — `GET /api/certificates/:id/preview` (ADMIN + CUSTOMER scoped, streams `application/pdf` inline via `@Res()`; `?download=1` → attachment `CERT-XXXX-XXXX-XXXX.pdf`).
5. **Frontend** — Portal "My Certificates": each card now shows the real rendered certificate in an iframe (blob fetched with customer JWT) + always-available Download PDF (rendered PDF, no longer needs a manual `certificateUrl`). Admin Certificates: "Preview" button (fetch-on-click → opens PDF in new tab), "Original" link kept when an uploaded URL exists.
6. **Env docs** — `.env.production.example`: `WEB_URL`, `CERTIFICATE_ISSUER_NAME`, `CERTIFICATE_ISSUER_TITLE`, `CERTIFICATE_PDF_BROWSER_PATH`.

### Key learning
`puppeteer-core` v25+ is ESM-only — broke the CommonJS NestJS build and Jest. Pinned to `puppeteer-core@^22.15.0` (CJS). Also: the global axios response interceptor already unwraps `{success,data}` so blob/arraybuffer responses resolve to the raw `ArrayBuffer` (not `AxiosResponse`) — cast `as unknown as ArrayBuffer`.

### Verified
API + web build green, lint clean, **249 unit tests pass** (4 new `renderPdf` tests incl. revoked flag + html preview). Live: admin `GET /certificates/:id/preview` → 200 `application/pdf` valid `%PDF` A4 landscape (MediaBox 841.92×594.96pt); `?download=1` → `Content-Disposition: attachment; filename="CERT-WULM-Z1DC-JRT6.pdf"`; customer own cert → 200, other customer's → 404, anonymous → 401.

### Files Created
- `apps/api/templates/certificate/certificate.html`
- `apps/api/src/modules/certificates/certificate-render.service.ts`
- `apps/web/src/hooks/use-certificate-pdf.ts`

### Files Modified
- `apps/api/src/modules/certificates/certificates.service.ts` (+renderPdf/renderHtml/buildPdfVariables, 2 new DI deps)
- `apps/api/src/modules/certificates/certificates.controller.ts` (+GET `:id/preview`)
- `apps/api/src/modules/certificates/certificates.module.ts` (+CertificateRenderService provider)
- `apps/api/src/modules/certificates/certificates.service.spec.ts` (+render mocks, 4 tests)
- `apps/api/package.json` (+puppeteer-core@^22.15.0)
- `apps/web/src/pages/portal/PortalCertificates.tsx` (preview iframe + download)
- `apps/web/src/pages/AdminCertificates.tsx` (+Preview button)
- `.env.production.example` (+certificate env vars)
- `Devlopment and operation/knowledge/Session.md`, `Progress.md`, `project.yml`

### Git
All pending work (Sessions 12–15: payment test-mode, OTP fixes, cert verify page, dup-cert-notification fix, CRUD audit docs, certificate design) committed as `83842db` "Bug fixes + full QA pass + certificate sample design (Sessions 12-15)" on a new branch **`bugs/v1`** (created from `dev/v1` @ `3a1af66`) and pushed to `origin/bugs/v1` (`759af5a..83842db`, now tracking upstream). Working tree clean.

---

## Session 14 — 15 August 2026 (Full CRUD operation audit — all modules)

### Focus
User requested a check that every CRUD operation works properly, with any mistakes found and fixed. Built a comprehensive PowerShell test script that exercised every module over the live API (:4000) as both admin and customer — 120 assertions covering create / list / get / update / delete / publish / archive / assign / send / refund / generate / revoke / verify for all 14 modules plus auth guards, customer scoping, and data-integrity guards.

### Result
**120/120 PASS — no app bugs found.** Every CRUD operation works correctly. All failures during early test runs were test-script errors (wrong recorded-videos route prefix — that controller has no path prefix so routes are `/videos` + `/recorded-videos/...`; raw-SQL enrollment insert missing `updatedAt` and using a non-UUID id; archived course before payment test; plan-delete expectation). No production code was changed.

### Verified app behaviors (positive + negative)

| Area | Verified |
|------|----------|
| Categories | create/list/get/update/delete; duplicate slug → 409; delete blocked while courses exist → 409; 404 after delete |
| Trainers | create/list/get/update/delete; 404 after delete |
| Courses | create, duplicate slug 409, admin list/get, public 404 while DRAFT → 200 after publish, publish/archive status transitions, soft delete → admin + public 404 |
| Plans | create, duplicate name 409, list by course, update; delete blocked by enrollments → 400 (guard) and by payments FK (Restrict) |
| Materials | create/list/get/update/delete; 404 after delete; customer download gated by enrollment (200 enrolled / 403 not) |
| Recorded videos | create/update/delete (`/api/videos`); public course list; customer list/detail gated by enrollment; watch-progress save; continue-watching |
| Batches | create/list/get/update/delete; `POST /:id/assign` links enrollments |
| Sessions | create/list/get/update/delete; `POST /:id/remind` queues reminders; customer upcoming / course sessions |
| Enrollments | admin list/get, assign trainer/batch, update progress (150 → 400), complete → COMPLETED; customer `my` + own-get scoping; 404 unknown id |
| Certificates | generate, duplicate enrollment → 409, list/get, send, re-send idempotent (SENT stays SENT, no duplicate dispatch), revoke → REVOKED, revoke twice → 400, public verify → valid:false when REVOKED |
| Notifications | admin send (IN_APP), list, resend on SENT → alreadySent, customer mark-read |
| Payments | create-order (test mode `rzp_test_dummy`), test-complete capture (auto-creates customer + enrollment), admin list/get/invoice/refund, refund twice → 400, customer my + my-invoice |
| Analytics | dashboard/revenue/enrollments/courses/customers/payments all 200 |
| Guards | no token → 401; customer token on admin route → 403; unknown UUID → 404 |

### Test script
`C:\Users\HAI\AppData\Local\Temp\opencode\crud-test.ps1` — self-contained (logs in admin + OTP customer via Mailhog, inserts one enrollment via psql, cleans up its own test data). Reusable for regression.

### Restored dev DB baseline (seed re-run)
The cleanup deleted more than intended (unscoped DELETE wiped seed data). Restored via `prisma/seed.ts` (6 categories, 4 trainers, 8 published courses + 18 videos, 9 plans, 8 batches, 8 sessions, 8 materials; customers/admin upserted) and recreated Rohit's certificate `CERT-WULM-Z1DC-JRT6` (SENT, python free course) so the public verify page has a valid demo cert. Final state: 8 courses / 9 plans / 4 trainers / 6 categories / 2 customers / 0 enrollments / 0 payments / 1 certificate / 0 notifications. Public course list + cert verify re-verified live (200).

### Files Created/Modified

| File | Action |
|------|--------|
| `C:\Users\HAI\AppData\Local\Temp\opencode\crud-test.ps1` + `crud-cleanup.sql` | Created — reusable CRUD regression script |
| `Devlopment and operation/knowledge/Session.md` + `Progress.md` | Modified — this entry + known-issues row |

### Next Session Priority
1. Production readiness — real Razorpay keys, `WEB_URL`, SMTP auth, WhatsApp, cloud storage (Phase 1 stragglers).
2. Phase 7 remainder — production server provision, responsive/UAT manual pass, launch + monitoring.
3. Optional: add a permanent CRUD smoke-test script to the repo (`scripts/` + npm script) instead of the temp-dir copy.

---

## Session 13 — 15 August 2026 (Duplicate certificate notification bugfix)

### Focus
User reported "Your certificate is ready" appearing repeatedly in the portal. Root cause: two independent send paths fired for one certificate — `generate()` auto-dispatched the notification AND the admin "Send" button dispatched again (2 sends → 4 notification rows for CERT-WULM-Z1DC-JRT6). Compounding factor: the customer feed listed one row per transport channel (EMAIL + WHATSAPP) and per send, so a single logical notification looked duplicated.

### What Was Done

| # | Task | Details | Status |
|---|------|---------|--------|
| 1 | Stop generate() auto-notifying | Removed the `safeDispatch(sendCertificate)` block from `CertificatesService.generate` — generating now only creates the record (status GENERATED); the admin "Send" button is the single notification trigger | ✅ generate → no Notification rows |
| 2 | Make send() idempotent | `send()` checks `status === SENT` and skips notification dispatch when already sent (still returns the cert) | ✅ POST /send on SENT cert → no new rows |
| 3 | De-duplicate customer feed | `NotificationsService.findAll` (customer view) collapses same-event transport twins via `dedupeNotificationFeed` (key = type + title + message + createdAt minute) — one logical notification = one portal row | ✅ 6 records → 2 rows in portal |
| 4 | Tests + docs | +1 unit test (send idempotency), +1 unit test (feed de-dup); updated generate test (no dispatch); Session 12 spec note that generate no longer auto-sends | ✅ 245 unit + 36 e2e, lint clean, build green |

### Verification
Rohit's portal feed before: 6 rows (4 cert + 2 new-course). After: 2 rows (1 cert + 1 new-course). `POST /certificates/:id/send` on the already-sent cert returned SENT without creating notification rows. Fresh generate produced CERT-PNBL-L632-NTIW with zero notification rows (test cert deleted after).

### Files Created/Modified

| File | Action |
|------|--------|
| `apps/api/src/modules/certificates/certificates.service.ts` | Modified — removed auto-dispatch from `generate`; SENT guard in `send` |
| `apps/api/src/modules/certificates/certificates.service.spec.ts` | Modified — generate test no longer expects dispatch; +1 send idempotency test |
| `apps/api/src/modules/notifications/notifications.service.ts` | Modified — `dedupeNotificationFeed` for customer view in `findAll` |
| `apps/api/src/modules/notifications/notifications.service.spec.ts` | Modified — +1 feed de-dup test |

### Next Session Priority
1. Clean up the 4 duplicate CERTIFICATE notification rows for CERT-WULM-Z1DC-JRT6 in dev DB (cosmetic; feed already hides them).
2. Consider whether portal should show IN_APP-only rows and transport status only in admin log (larger notification redesign, out of scope for this fix).
3. Swap real Razorpay keys + set `WEB_URL` before production.

---


## Session 12 — 15 August 2026 (Full manual E2E QA pass + certificate verify feature, IN_APP status, video detail endpoint, doc fixes)

### Focus
Complete a full manual end-to-end QA pass of every module (public site, free enroll OTP, paid checkout, portal, admin CRUD, edge cases) over the live API on :4000 and web dev server on :3000, then fix every issue found. Result: 5 issues found — 1 real user-facing gap (public certificate verification missing entirely despite being documented) + 4 minor issues — all now fixed.

### QA Findings & Fixes

| # | Finding | Fix | Status |
|---|---------|-----|--------|
| 1 | Public certificate verification missing — `/certificates/verify/:certId` page and `GET /api/certificates/verify/:certId` were documented (project.yml) but returned 404 (no backend route, no frontend route) | Added public `GET /certificates/verify/:certId` in new `certificates-verify.controller.ts` (`@Public()` + separate controller so the class-level `@Roles(ADMIN)` on `CertificatesController` doesn't block it). Service `verify(certificateId)` uses unique `certificateId`, returns `{ valid, certificateId, status, issuedAt, customerName, courseTitle, certificateUrl }` (`valid:false` when REVOKED, 404 unknown). New frontend page `CertificateVerify.tsx` (verified / revoked / not-found / loading states) + route in App.tsx | ✅ Verified: 200 for `CERT-IKSQ-QT8Q-3JUH` (REVOKED → valid:false), 404 for unknown |
| 2 | Certificate email button linked to API base URL (`http://localhost:4000`) when `certificateUrl` is null (admin supplies URL; most certs have none) | `sendCertificate` now builds `verifyUrl` from `WEB_URL` (default `http://localhost:3000`) `/certificates/verify/<certId>`; `certificate.html` always shows the verify button and only renders the download link inside `{{#if certificateUrl}}`; WhatsApp `certificate` template now links `{verifyUrl}` | ✅ Verified in Mailhog: `href="http://localhost:3000/certificates/verify/CERT-IKSQ-QT8Q-3JUH"`, no download section when URL null |
| 3 | IN_APP notifications stuck PENDING forever — Bull processor only handles EMAIL/WHATSAPP jobs, so in-app records (e.g. "Payment refunded") never left PENDING (no user impact; cosmetic DB-status bug) | `createInApp` now passes `status: SENT` + `sentAt`; `createDispatchRecord` accepts optional `status`/`sentAt` (EMAIL/WHATSAPP still start PENDING) | ✅ Verified: new refund notification = SENT with sentAt |
| 4 | `GET /api/recorded-videos/:id` documented but not implemented | Added to controller (`@Roles(CUSTOMER, ADMIN)`, declared after `continue-watching` to avoid param shadowing) + service `findOne`: 404 if missing; enrollment check skipped for admin and free videos; returns `watchProgress` for customers | ✅ Verified: enrolled 200 (with progress), paid-not-enrolled 403, free 200, admin 200, unknown 404 |
| 5 | project.yml doc mismatches | Fixed `GET /api/notifications/admin` (actual: role-scoped `GET /api/notifications`), admin video routes `POST/PATCH/DELETE /api/videos` (not `/recorded-videos`), `/enroll/:courseId` → `/enroll/:slug` | ✅ Doc-only |

### Non-bugs investigated & ruled out (test-script artifacts, not app bugs)
Refresh token must go in body (`refreshToken`), pagination uses `pageSize`, sort uses `price-asc`/`price-desc`/`newest`/`popular`, guards return 401/403 correctly (my earlier 404s were a URL typo), certificate download 400 when no admin URL is by design, `limit`/`syllabus`-object/notification-DTO were script mismatches.

### Verification
API + web builds green; lint green (0 errors, 1 pre-existing web `no-console` warning in ErrorBoundary.tsx); 244 unit tests pass (+7 new: 3 certificate verify, 4 recorded-video detail); 36 e2e tests pass. Manual HTTP checks re-ran for every fixed endpoint.

### Files Created/Modified

| File | Action |
|------|--------|
| `apps/api/src/modules/certificates/certificates-verify.controller.ts` | Created — public verify endpoint |
| `apps/api/src/modules/certificates/certificates.service.ts` + `.module.ts` + `.spec.ts` | Modified — `verify()` + register controller + 3 tests |
| `apps/api/src/modules/recorded-videos/recorded-videos.controller.ts` + `.service.ts` + `.spec.ts` | Modified — `GET recorded-videos/:id` + `findOne()` + 4 tests |
| `apps/api/src/modules/notifications/notifications.service.ts` | Modified — `verifyUrl` for certificate + IN_APP SENT status |
| `apps/api/src/modules/notifications/templates/notification-templates.ts` + `apps/api/templates/email/certificate.html` | Modified — verify link + conditional download |
| `apps/web/src/pages/CertificateVerify.tsx` | Created — public verify page |
| `apps/web/src/App.tsx` + `apps/web/src/types/index.ts` | Modified — route + `CertificateVerifyResult` type |
| `Devlopment and operation/knowledge/project.yml` | Modified — corrected documented routes |

### Next Session Priority
1. Clean up QA test data left in the dev DB (qa-test-course + plan, "QA Trainer", QA batches/sessions, test customers, refunded payments, 1 certificate) — optional, dev-only.
2. Swap real Razorpay keys into `.env` (or keep `rzp_test_dummy`) and set `WEB_URL` before production so cert verify links use the real domain.
3. Phase 7 remainder — production server, UAT sign-off, launch + monitoring.

---


## Session 11 — 15 August 2026 (Bugfix session: payment flow, portal OTP login, checkout OTP, admin modal)

### Focus
Fix 5 reported bugs: (1) "Could not create the order" at payment time, (2) OTP email seemingly only working for free-enroll before login, (3) cannot change email at OTP step, (4) "Invalid or expired OTP, or no account found for this email." for every entered email, (5) Add Course form hidden top & bottom in admin. Root cause of (1): Razorpay keys in `.env` are placeholders (`dev-razorpay-key` / `dev-razorpay-secret`) → Razorpay API returns BAD_REQUEST_ERROR → 500. Root cause of (3): `hasOtp = sendOtp.isSuccess || countdown > 0` never resets so "Change email" never returned to the email form. Root cause of (4): `verifyOtpAndLogin` required an existing Customer, so any new email OTP login failed.

### What Was Done

| # | Task | Details | Status |
|---|------|---------|--------|
| 1 | Dev/test payment mode | `razorpay.service.ts` detects placeholder keys (blank or `dev-`/`your-` prefix) → `TEST_KEY_ID = 'rzp_test_dummy'`, mock createOrder/fetchPayment/createRefund, webhook signature always valid. `payments.service.ts` returns mock `order_test_<ts>` order with keyId `rzp_test_dummy`, `buildSignature` uses TEST_KEY_SECRET in test mode, extracted `capturePayment`, added `completeTestPayment` (401 outside test mode). New `@Public() POST /api/payments/test-complete` + `CompleteTestPaymentDto` | ✅ Verified via API: create-order → 200 `rzp_test_dummy`; test-complete → captured + enrollment + customer created |
| 2 | Portal login no-account fix | `auth.service.ts` `verifyOtpAndLogin` auto-creates a Customer on first successful OTP login (name derived via new `displayNameFromEmail` helper) instead of throwing "No account found…" | ✅ Verified via API: fresh email + OTP from Mailhog → login 200, customer auto-created |
| 3 | PortalLogin change-email fix | `otpStep` state replaces sticky `sendOtp.isSuccess`; "Change email" resets otp/countdown/step; real API error surfaced via new `lib/api-error.ts` `getApiError` (fallback "Invalid or expired OTP. Please try again.") | ✅ Code + build verified |
| 4 | Checkout OTP robustness | Clear `otp` on send + change-email in `Checkout.tsx` and `EnrollOtpModal.tsx` so stale digits never survive an email switch; confirmed paid-checkout flow (`/auth/otp/send` → Mailhog → `/auth/otp/verify`) works for any email (customerExists: false) | ✅ Verified via API |
| 5 | Modal scroll fix | `ui/Modal.tsx` content now `relative flex max-h-[90vh] flex-col overflow-hidden`, header `shrink-0`, body in `overflow-y-auto px-6 py-5` → Add Course form fully reachable | ✅ Code + build verified |
| 6 | Verification | API + web builds green; lint green (0 errors, 1 pre-existing web warning); 237 unit tests pass; 36 e2e tests pass (had to create + migrate + seed `antony_course_platform_test` DB; added `isTestMode` to `MockRazorpayService` in `e2e-utils.ts` and to `payments.service.spec.ts` mock) | ✅ All green |

### Files Created/Modified

| File | Action |
|------|--------|
| `apps/api/src/modules/payments/razorpay.service.ts` | Modified — test-mode detection + mock Razorpay (`rzp_test_dummy`) |
| `apps/api/src/modules/payments/payments.service.ts` | Modified — order error wrap, `capturePayment`, `completeTestPayment`, test-mode signature |
| `apps/api/src/modules/payments/payments.controller.ts` | Modified — `POST /payments/test-complete` |
| `apps/api/src/modules/payments/dto/complete-test-payment.dto.ts` | Created |
| `apps/api/src/modules/auth/auth.service.ts` | Modified — auto-create customer on OTP login + `displayNameFromEmail` |
| `apps/api/src/modules/payments/payments.service.spec.ts` + `apps/api/test/e2e-utils.ts` | Modified — add `isTestMode` to Razorpay mocks |
| `apps/web/src/lib/api-error.ts` | Created — shared `getApiError` |
| `apps/web/src/pages/Checkout.tsx` | Modified — test-payment UI branch + `TestPaymentCard`, otp reset, getApiError |
| `apps/web/src/pages/PortalLogin.tsx` | Modified — `otpStep` state, change-email reset, real errors |
| `apps/web/src/hooks/use-checkout.ts` | Modified — `useCompleteTestPayment` |
| `apps/web/src/components/ui/Modal.tsx` | Modified — scrollable modal body |
| `apps/web/src/components/enroll/EnrollOtpModal.tsx` | Modified — clear OTP on change-email |

### Next Session Priority

1. Swap real Razorpay keys into `.env` to exit dev test mode (or keep `rzp_test_dummy` for local demo) before production.
2. Phase 7 remainder — provision production server, responsive/manual UAT pass, stakeholder sign-off, production launch + live monitoring.
3. Resolve Phase 1 stragglers (wireframes + remaining third-party setup: SMTP auth, WhatsApp, cloud storage).

---

## Session 10 — 9 August 2026 (Phase 7 Testing & Deployment advanced to 83%)

### Focus
Deliver Phase 7 — E2E + functional API tests, unit coverage for all uncovered services, OTP brute-force hardening, CI/CD pipeline, k6 load scripts, ops scripts, prod env template, issue templates, and QA/launch reports; verify build/lint/unit/e2e; update knowledge files

### What Was Done

| # | Task | Details | Status |
|---|------|---------|--------|
| 1 | OTP brute-force hardening | `auth.service.ts` — `verifyAttempts` + `lockedUntil` on OTPSession; `findValidSession` (validity checks + lock check) + `markAttemptOrLock` (bcrypt compare, increments, locks after 3 attempts for 5 min, 429 `HttpException`); migration `20260809041051_add_otp_brute_force_lock` | ✅ |
| 2 | E2E test suite | `test/jest-e2e.json`, `setup-e2e.ts`, `e2e-utils.ts` (createE2eApp with MockRazorpayService, loginAdmin/customerToken/createPaidCustomer), 4 specs — auth, courses, payments, plans+customer-data (36 tests) all pass | ✅ |
| 3 | Unit coverage for 10 uncovered services | enrollments, certificates, sessions, categories, customers, batches, materials, recorded-videos, analytics, uploads controller — 234 unit tests / 16 suites pass; coverage 24.75% → 55.32% stmts (all services ≥91%, categories/customers 100%); `jest.config.js` coverageThreshold gate added | ✅ |
| 4 | CI/CD pipeline | `.github/workflows/ci.yml` (quality job: lint/build/test:cov with coverage gate + e2e job with postgres/redis service containers) and `.github/workflows/deploy.yml` (GHCR buildx + appleboy SSH deploy on v* tags) | ✅ |
| 5 | Load + ops + env | k6 scripts (course-list/detail, otp-send, soak) + load README; ops scripts (backup/restore/deploy/rollback/monitor); `.env.production.example` | ✅ |
| 6 | Governance + reports | issue templates (bug/feature); reports: launch-checklist (41 items), uat-plan, test-report, security-audit-report, performance-report | ✅ |
| 7 | Full verification + fixes | Fixed build error (`markAttemptOrLock` param type missing `verifyAttempts`), fixed lint (removed unused imports; new `tsconfig.eslint.json` includes `test/**/*` for typed linting). Final: root build green, lint 0 errors, 234 unit + 36 e2e all pass | ✅ |
| 8 | Updated docs | Progress.md — Phase 7 0% → 83%, overall 81% → 93%; Session.md — this entry; project.yml — Phase 7 in_progress 83% + Session 10 | ✅ |

### Files Created/Modified

| File | Action |
|------|--------|
| `apps/api/src/modules/auth/auth.service.ts` + `prisma/schema.prisma` + migration | Modified — OTP brute-force lock |
| `apps/api/src/modules/{enrollments,certificates,sessions,categories,customers,batches,materials,recorded-videos,analytics}/**/*.service.spec.ts` + `uploads/uploads.controller.spec.ts` | Created — 10 new specs (234 tests) |
| `apps/api/test/` (4 e2e specs, e2e-utils, setup-e2e, jest-e2e.json) | Created — e2e suite |
| `apps/api/jest.config.js` | Modified — coverageThreshold |
| `apps/api/tsconfig.eslint.json` + `.eslintrc.cjs` | Created/Modified — typed linting for test/ |
| `.github/workflows/ci.yml`, `deploy.yml`, `.github/ISSUE_TEMPLATE/*.yml` | Created |
| `infrastructure/load/k6/*.js` + `README.md`, `infrastructure/scripts/{backup,restore,deploy,rollback,monitor}.sh` | Created |
| `.env.production.example` | Created |
| `Devlopment and operation/reports/*.md` (5 reports) | Created |
| `Devlopment and operation/knowledge/Progress.md`, `Session.md`, `project.yml` | Modified |

### Next Session Priority

1. Phase 7 remainder — provision production server (4GB/2vCPU, Docker, Nginx + SSL, domain), execute responsive/manual UAT pass, stakeholder sign-off, production launch + live monitoring (Sentry/UptimeRobot)
2. Resolve Phase 1 stragglers (wireframes + remaining third-party setup: SMTP auth, WhatsApp, cloud storage)

---

## Session 9 — 9 August 2026 (Phase 6 Email & WhatsApp Automation completed to 100%)

### Focus
Finish Phase 6 to 100% — fix the half-built BullMQ notification system (queue, email + WhatsApp workers, 9 email / 8 WhatsApp templates, triggers across auth/payments/enrollments/sessions/certificates/courses, admin history), add the missing portal notification UI (dropdown + real-time toast), cover the service with Jest, verify build/lint/test, and update the knowledge files

### What Was Done

| # | Task | Details | Status |
|---|------|---------|--------|
| 1 | Fixed API build blockers | Added `generic` template to `NotificationTemplate`/`EMAIL_TEMPLATE_FILE`/`EMAIL_SUBJECTS` (used by manual admin send); made `EmailJobData.notificationId` optional; imported `WhatsappTemplateName` in the processor; renamed the cron `job` param → `_job` (unused) | ✅ |
| 2 | Fixed refund closure | `payments.service.ts` refund path now passes the narrowed `customerId` to `sendRefundConfirmation` | ✅ |
| 3 | Fixed test suites | Added `NotificationsService` mocks to auth + courses suites and updated payment spec assertions — API Jest back to green (41 failing → 0) | ✅ |
| 4 | Built portal notification UI | `NotificationDropdown.tsx` (unread badge, last notifications, mark-read + mark-all) and `NotificationToast.tsx` (30s poll → real-time toast for fresh unread) wired into `PortalLayout`; removed the old static badge/link | ✅ |
| 5 | Added Phase 6 service tests | `notifications.service.spec.ts` (11 tests: OTP email, payment confirmation email+whatsapp / email-only, bulk new-course launch + empty case, manual send to enrolled customers, list filters + customer scoping, resend failed email + reject in-app) | ✅ |
| 6 | Verified everything | Root `pnpm build` (turbo, API + web) green, root `pnpm lint` green (web 1 pre-existing warning only), API Jest 95/95 pass (web has no test script) | ✅ |
| 7 | Updated docs | Progress.md — Phase 6 → 100%, overall 67% → 81%, completed phases 4 → 5, planned 2 → 1; Session.md — this entry; project.yml — Phase 6 completed + Session 9 | ✅ |

### Files Created/Modified

| File | Action |
|------|--------|
| `apps/api/src/modules/notifications/notifications.service.spec.ts` | Created (11 tests) |
| `apps/web/src/components/notifications/NotificationDropdown.tsx` | Created |
| `apps/web/src/components/notifications/NotificationToast.tsx` | Created |
| `apps/api/src/modules/notifications/templates/notification-templates.ts` | Modified (generic template) |
| `apps/api/src/modules/notifications/queue/notification-job.types.ts` | Modified (optional notificationId) |
| `apps/api/src/modules/notifications/notifications.processor.ts` | Modified (WhatsappTemplateName import, cron param) |
| `apps/api/src/modules/payments/payments.service.ts` | Modified (refund customerId) |
| `apps/api/src/modules/auth/auth.service.spec.ts` + `courses.service.spec.ts` + `payments.service.spec.ts` | Modified (NotificationsService mocks) |
| `apps/web/src/components/layout/PortalLayout.tsx` | Modified (dropdown + toast) |
| `Devlopment and operation/knowledge/Progress.md` | Phase 6 → 100%, overall → 81% |
| `Devlopment and operation/knowledge/Session.md` | This entry |
| `Devlopment and operation/knowledge/project.yml` | Phase 6 completed + Session 9 |

### Next Session Priority

1. Phase 7 — Testing & deployment (E2E visitor→certificate flows, security, performance, responsive, prod env + CI/CD)
2. Resolve Phase 1 stragglers (wireframes + remaining third-party setup: SMTP auth, WhatsApp, cloud storage)

---

## Session 8 — 5 August 2026 (Phase 5 Razorpay Integration completed to 100%)

### Focus
Implement Phase 5 (Razorpay) end-to-end — order creation / verification / webhook / refund / invoice backend, the public checkout flow (OTP → details → Razorpay modal → success/failed/cancelled), and the customer Payment History + receipt UI, then verify with builds, lint, Jest, and impact analysis

### What Was Done

| # | Task | Details | Status |
|---|------|---------|--------|
| 1 | Added Razorpay SDK | `pnpm --filter @antony/api add razorpay` (2.9.8) — ships its own TS types (`typings` → `dist/razorpay`), no `@types/razorpay` needed; API: `orders.create`, `orders.fetchPayments`, `payments.refund(paymentId, { amount })`, static `validateWebhookSignature` | ✅ |
| 2 | Extended Payment model | `prisma/schema.prisma` — added `courseId`, `planId` (FK, Restrict), guest snapshot `customerName/customerEmail` (required) + `customerMobile/customerCity/customerState` (optional), indexes on courseId/planId, back-relations on Course/CoursePlan; 2 migrations applied (`20260805173104_add_payment_course_plan_guest_data`, `20260805173423_add_payment_customer_city_state`) + client regenerated | ✅ |
| 3 | Built RazorpayService | `razorpay.service.ts` — `createOrder`/`fetchPayment`/`createRefund`/`getKeyId`/`validateWebhookSignature`; keys from ConfigService | ✅ |
| 4 | Built payment DTOs | `create-order.dto.ts` (courseId/planId + required nested `customerData` name/email, optional mobile/city/state), `verify-payment.dto.ts` (razorpayOrderId/paymentId/signature) | ✅ |
| 5 | Rewrote PaymentsService | `createOrder` (course published + plan-must-belong-to-course checks → Razorpay order → CREATED Payment with guest snapshot), `verifyPayment` (HMAC `sha256(orderId\|paymentId)` via `RAZORPAY_KEY_SECRET`, marks FAILED on bad signature, idempotent re-verify on already-CAPTURED), `handleWebhook` (payment.captured/failed/refund.processed; skips sig check with warning when `RAZORPAY_WEBHOOK_SECRET` unset), `findAll` (filters status/courseId/date/search), `findOne`, `findMy` (customer-scoped), `generateInvoice` (INV-XXXX receipt, guest-snapshot fallback), `refund` (only CAPTURED → Razorpay refund → REFUNDED + enrollment CANCELLED), private `captureAndEnroll` (inline customer + enrollment creation in one Prisma `$transaction` — no dependency on Customers/Enrollments modules) | ✅ |
| 6 | Rewrote PaymentsController + module | `@Public()` POST `/payments/create-order`, POST `/payments/verify`, POST `/payments/webhook` (declared before `:id`); CUSTOMER GET `/payments/my` + `/payments/my/invoice/:id`; ADMIN GET `/payments` + `/payments/:id` + `/payments/:id/invoice` + POST `/payments/:id/refund`; `PaymentsModule` imports `NotificationsModule` + provides `RazorpayService` | ✅ |
| 7 | Enabled raw body | `main.ts` → `NestFactory.create<NestExpressApplication>(AppModule, { rawBody: true })` (required for webhook signature) | ✅ |
| 8 | Updated verifyOtp | `AuthService.verifyOtp` now also returns `customerExists` (looks up customer by email) so checkout can skip OTP for existing customers; no customer auto-creation — first-time customers are created only in `captureAndEnroll` after payment | ✅ |
| 9 | Added webhook secret env | `RAZORPAY_WEBHOOK_SECRET` added to `.env`, `.env.development`, `.env.example` | ✅ |
| 10 | Built checkout frontend | types (CheckoutCustomerData/CreateOrderInput/Result, VerifyPaymentInput/Result, OtpVerifyResult, MyPaymentListItem, InvoiceData), `lib/razorpay.ts` (lazy checkout.js loader + `openRazorpay` modal wrapper), `hooks/use-checkout.ts` (create-order/verify/otp/my-payments/my-invoice), `pages/Checkout.tsx` (4-step wizard email → OTP → details → payment; plan radio cards from `course.plans`; Razorpay modal; verify → navigate success with enrollmentId; modal dismiss → cancelled; verify failure → failed), 3 result pages (`PaymentSuccess/Failed/Cancelled`), portal `PortalPayments.tsx` (history table + invoice modal + print) | ✅ |
| 11 | Wired routes + CTA + refund fix | `App.tsx` lazy routes `/enroll/:slug` (Checkout) + `/payment/{success,failed,cancelled}` + `/portal/payments`; `PortalLayout` sidebar "Payments" link; `CourseDetail` paid CTA → `/enroll/:slug` (free courses keep EnrollOtpModal); `use-admin-payments` refund switched `httpPatch` → `httpPost` | ✅ |
| 12 | Updated auth tests | `auth.service.spec.ts` — added `customer.findFirst` mock + `customerExists: true` assertion; `payments.service.spec.ts` created (25 tests: createOrder/verify/webhook/findAll/findOne/findMy/invoice/refund incl. bad signature → FAILED, idempotent re-verify, guest-snapshot invoice, refund enroll-cancel) | ✅ |
| 13 | Verified everything | API Jest 84/84 pass, API build + lint green, web tsc + vite build green, web lint clean (1 pre-existing warning), root `pnpm build` (turbo) green, API health OK | ✅ |
| 14 | Impact analysis | `detect_changes` → medium risk, changed scope exactly matches touched symbols (payments service/controller, auth verifyOtp, App routes, checkout/portal pages); affected processes are additive App.tsx routing + a false-attribute auth adminLogin; no HIGH/CRITICAL findings | ✅ |
| 15 | Updated docs | Progress.md — Phase 5 → 100%, overall 53% → 67%, completed phases 3 → 4; Session.md — this entry | ✅ |

### Files Created/Modified

| File | Action |
|------|--------|
| `apps/api/src/modules/payments/razorpay.service.ts` | Created |
| `apps/api/src/modules/payments/dto/create-order.dto.ts` + `verify-payment.dto.ts` | Created |
| `apps/api/src/modules/payments/payments.service.ts` + `payments.controller.ts` + `payments.module.ts` | Rewritten |
| `apps/api/src/modules/payments/payments.service.spec.ts` | Created (25 tests) |
| `apps/api/src/main.ts` | Modified (`rawBody: true`) |
| `apps/api/src/modules/auth/auth.service.ts` + `auth.service.spec.ts` | Modified (verifyOtp returns `customerExists`) |
| `prisma/schema.prisma` | Modified (Payment course/plan FKs + guest snapshot) |
| `prisma/migrations/20260805173104_add_payment_course_plan_guest_data/` + `20260805173423_add_payment_customer_city_state/` | Created |
| `apps/api/package.json` + `pnpm-lock.yaml` | Modified (razorpay) |
| `.env` + `.env.development` + `.env.example` | Modified (RAZORPAY_WEBHOOK_SECRET) |
| `apps/web/src/types/index.ts` | Modified (checkout/payment/invoice types) |
| `apps/web/src/lib/razorpay.ts` | Created |
| `apps/web/src/hooks/use-checkout.ts` | Created |
| `apps/web/src/hooks/use-admin-payments.ts` | Modified (refund → POST) |
| `apps/web/src/pages/Checkout.tsx` | Created |
| `apps/web/src/pages/payment/{PaymentSuccess,PaymentFailed,PaymentCancelled}.tsx` | Created (3 files) |
| `apps/web/src/pages/portal/PortalPayments.tsx` | Created |
| `apps/web/src/pages/CourseDetail.tsx` | Modified (paid CTA → checkout) |
| `apps/web/src/components/layout/PortalLayout.tsx` | Modified (Payments link) |
| `apps/web/src/App.tsx` | Modified (checkout + payment result + portal payments routes) |
| `Devlopment and operation/knowledge/Progress.md` | Phase 5 → 100%, overall → 67% |
| `Devlopment and operation/knowledge/Session.md` | This entry |
| `Devlopment and operation/knowledge/project.yml` | Phase 5 statuses + Payment model changes + Session 8 |

### Next Session Priority

1. Phase 6 — Email & WhatsApp automation workers (Redis Bull queue, email + WhatsApp workers, 9 email / 8 WhatsApp templates, trigger integrations, notification history)
2. Phase 7 — Testing & deployment (E2E visitor→certificate flows, security, performance, responsive, prod env + CI/CD)
3. Resolve Phase 1 stragglers (wireframes + remaining third-party setup: SMTP auth, WhatsApp, cloud storage)

---

## Session 7 — 5 August 2026 (Phase 4 Customer Portal completed to 100%)

### Focus
Complete Phase 4 (Customer Portal) to 100% — fix the DB auth blocker, implement all customer portal backend APIs, build the portal frontend (OTP login, layout, 7 pages), verify end-to-end against the live API, following `.ai/*.md` rules

### What Was Done

| # | Task | Details | Status |
|---|------|---------|--------|
| 1 | Fixed DB auth (P1000) | Aligned `DATABASE_URL` in `.env` + `.env.development` (`postgresql://antony:antony123@localhost:5432/antony_course_platform`); applied migration `20260805161933_add_watch_progress` (WatchProgress table, compound `customerId_videoId` unique → upsert key); regenerated Prisma client; seeded DB (8 courses + test customer + enrollment + welcome notification) | ✅ |
| 2 | Built OTP customer login | `POST /api/auth/verify-otp` (`AuthService.verifyOtpAndLogin`): validates OTP, marks `verifiedAt`, requires existing customer, issues customer JWT + refresh, bumps `lastLoginAt`; `refresh` routes CUSTOMER tokens to Customer lookup; `JwtStrategy.validate` loads customer by `payload.sub` | ✅ |
| 3 | Built customer profile APIs | `GET`/`PATCH /api/customers/me` (both `@Roles(Role.CUSTOMER)`); `me` routes defined before `:id` to avoid route capture | ✅ |
| 4 | Built my-data APIs | `GET /api/enrollments/my` (course/plan/trainer/batch/certificate + computed totalVideos/watchedVideos/completedVideos from WatchProgress); `GET /api/batches/my` (distinct batchIds from enrollments) | ✅ |
| 5 | Built sessions APIs | `GET /api/sessions/upcoming` + `GET /api/sessions/course/:courseId` (customer-only, enrollment-gated) | ✅ |
| 6 | Built recorded-videos APIs | `GET /api/recorded-videos/course/:courseId`, `POST /api/recorded-videos/:id/progress`, `GET /api/recorded-videos/continue-watching` (latest per course, ≤10); new DTO `save-watch-progress.dto.ts` | ✅ |
| 7 | Built materials + certificates customer APIs | Materials course list + `GET /api/materials/:id/download`; certificates list/detail/download — all dual-role (ADMIN + CUSTOMER) with owner-scoping | ✅ |
| 8 | Built notifications customer APIs | `GET /api/notifications` now dual-role customer-scoped; `PATCH /api/notifications/:id/read` (NotFound for foreign IDs) | ✅ |
| 9 | Added access control | New shared `EnrollmentAccessService.assertEnrolled(customerId, courseId)` → 403 for non-enrolled access on sessions/recorded-videos/materials; ownership-scoped `findFirst`/`findMany` prevent IDOR | ✅ |
| 10 | Smoke-tested live API | Customer OTP login (OTP read from Mailhog log) → profile/enrollments/batches/sessions/videos/progress/continue-watching/materials/download/certificates/notifications all 200; non-enrolled course → 403; foreign enrollment → 404; admin regression checked (shared routes still admin-accessible, customer-only routes → 403 for admin) | ✅ |
| 11 | Built portal frontend data layer | `lib/axios.ts` refactored to `createApiClient` factory; new `lib/customer-axios.ts` (separate `antony_customer_token`/`antony_customer_refresh` keys so customer + admin sessions don't clash); `store/customer-store.ts`; `hooks/use-portal.ts` (login, logout, profile, enrollments, batches, sessions, videos, watch-progress, continue-watching, materials, certificates, notifications) | ✅ |
| 12 | Built portal auth UI | `CustomerRoute` guard; `PortalLogin` page (email → OTP steps with countdown + resend, reuses `OtpInput`); Header shows Student Login / logged-in portal link | ✅ |
| 13 | Built PortalLayout | Sidebar (Dashboard, My Courses, Available Courses, Certificates, Notifications, Profile) + header (welcome, notification bell with unread count, logout) + mobile hamburger nav; routes mounted under `/portal` (deviation from Phase doc's `/dashboard` to avoid clashing with the existing admin dashboard route) | ✅ |
| 14 | Built 7 portal pages | Dashboard (stats, upcoming sessions, continue watching, recent notifications), My Courses (progress bars + status filter), Course Content (tabs: recorded videos w/ HTML5 player + progress save, live sessions, materials download), Available Courses (reuses public CourseCard), Certificates (grid + download), Notifications (mark read / mark all), Profile (view/edit) | ✅ |
| 15 | Verified everything | Web build (tsc + vite) green; web lint clean (1 pre-existing warning); API build + lint green; API Jest 59/59 pass; full OTP → portal API flow re-tested live | ✅ |
| 16 | Updated docs | Progress.md — Phase 4 → 100%, overall 39% → 53%, completed phases 2 → 3; Session.md — this entry; project.yml — phase statuses + WatchProgress table + Session 7 | ✅ |

### Files Created/Modified

| File | Action |
|------|--------|
| `apps/api/src/modules/auth/auth.service.ts` + `auth.controller.ts` | Modified (`verifyOtpAndLogin`, customer-aware `refresh`) |
| `apps/api/src/modules/auth/strategies/jwt.strategy.ts` | Modified (customer branch in `validate`) |
| `apps/api/src/modules/customers/customers.controller.ts` + service | Modified (`GET/PATCH /customers/me`) |
| `apps/api/src/modules/enrollments/*` | Modified (`GET /enrollments/my`, owner-scoped `GET /:id`) |
| `apps/api/src/modules/batches/*` | Modified (`GET /batches/my`) |
| `apps/api/src/modules/sessions/*` | Modified (`GET /sessions/upcoming`, `GET /sessions/course/:courseId`) |
| `apps/api/src/modules/recorded-videos/*` | Modified (course list, progress, continue-watching) |
| `apps/api/src/modules/recorded-videos/dto/save-watch-progress.dto.ts` | Created |
| `apps/api/src/modules/materials/*` | Modified (dual-role list + download) |
| `apps/api/src/modules/certificates/*` | Modified (dual-role list/detail/download) |
| `apps/api/src/modules/notifications/*` | Modified (dual-role list + mark-read) |
| `apps/api/src/common/services/enrollment-access.service.ts` | Created (shared enrollment gate) |
| `prisma/schema.prisma` | Modified (WatchProgress model) |
| `prisma/migrations/20260805161933_add_watch_progress/` | Created (migration) |
| `.env` + `.env.development` | Modified (DATABASE_URL) |
| `apps/web/src/lib/axios.ts` | Refactored (`createApiClient` factory, customer token keys) |
| `apps/web/src/lib/customer-axios.ts` | Created |
| `apps/web/src/store/customer-store.ts` | Created |
| `apps/web/src/hooks/use-portal.ts` | Created |
| `apps/web/src/types/index.ts` | Modified (portal types) |
| `apps/web/src/components/auth/CustomerRoute.tsx` | Created |
| `apps/web/src/components/layout/PortalLayout.tsx` | Created |
| `apps/web/src/pages/PortalLogin.tsx` | Created |
| `apps/web/src/pages/portal/{PortalDashboard,MyCourses,CourseContent,AvailableCourses,PortalCertificates,PortalNotifications,PortalProfile}.tsx` | Created (7 files) |
| `apps/web/src/App.tsx` | Modified (portal routes) |
| `apps/web/src/main.tsx` | Modified (customer store hydrate) |
| `apps/web/src/components/layout/Header.tsx` | Modified (Student Login / portal link) |
| `Devlopment and operation/knowledge/Progress.md` | Phase 4 → 100%, overall → 53% |
| `Devlopment and operation/knowledge/Session.md` | This entry |
| `Devlopment and operation/knowledge/project.yml` | Phase statuses, WatchProgress, Session 7 |

### Next Session Priority

1. Phase 5 — Razorpay order creation / verification / webhook (needed for self-service enrollment from the portal)
2. Phase 6 — Email & WhatsApp automation workers (Redis queue, templates)
3. Resolve Phase 1 stragglers (wireframes + remaining third-party setup: SMTP auth, WhatsApp, cloud storage)

---

## Session 6 — 2 August 2026 (Phase 3 completed to 100%)

### Focus
Complete Phase 3 (Admin Panel) to 100% — build the remaining backend admin modules (sessions, materials, certificates, notifications, analytics, uploads) and the full admin frontend UI (dashboard charts + 8 management pages), following `.ai/*.md` rules

### What Was Done

| # | Task | Details | Status |
|---|------|---------|--------|
| 1 | Built Sessions admin module | `apps/api/src/modules/sessions/` — CRUD `/sessions` (paginated + filters courseId/trainerId/batchId/status/search/from/to) + `POST /sessions/:id/remind` which queues `Notification` rows for ACTIVE/COMPLETED enrollments | ✅ |
| 2 | Built Materials admin module | `apps/api/src/modules/materials/` — CRUD `/materials` + `GET /materials/course/:courseId`; auto-detects `MaterialType` from file extension | ✅ |
| 3 | Built Certificates admin module | `apps/api/src/modules/certificates/` — `POST /certificates` (generate, id format `CERT-XXXX-XXXX-XXXX`, 409 if already issued), list/GET, `POST /:id/send` (queues CERTIFICATE notification), `PATCH /:id/revoke` | ✅ |
| 4 | Built Notifications admin module | `apps/api/src/modules/notifications/` — `POST /notifications/send` (targets customerIds[] OR courseId enrollments OR all customers), paginated list with type/channel/status/search filters | ✅ |
| 5 | Built Analytics admin module | `apps/api/src/modules/analytics/` — `GET /analytics/dashboard`, `/revenue?days=`, `/enrollments?days=`, `/courses`, `/customers`, `/payments` | ✅ |
| 6 | Built Uploads service + static serving | `apps/api/src/modules/uploads/` — `POST /uploads/image` (5MB jpg/png/webp/gif) + `POST /uploads/file` (20MB pdf/doc/docx/zip/txt); disk storage to `uploads/images` + `uploads/files`; installed `multer` + `@types/multer`; `main.ts` switched to `NestExpressApplication` with `useStaticAssets` at `/uploads` + `/api/health` route | ✅ |
| 7 | Extended Customers module | Added `UpdateCustomerDto` (name/mobile/city/state) + `PATCH /customers/:id` | ✅ |
| 8 | Registered modules | Added SessionsModule, MaterialsModule, CertificatesModule, NotificationsModule, AnalyticsModule, UploadsModule to AppModule | ✅ |
| 9 | Added admin frontend types | `apps/web/src/types/index.ts` — admin types for customers, enrollments, batches, sessions, videos, materials, certificates, notifications, payments + analytics dashboard payloads | ✅ |
| 10 | Added admin hooks | `use-admin-{customers,enrollments,batches,sessions,videos,materials,certificates,notifications,payments,analytics}.ts` following the existing `use-admin-courses` pattern | ✅ |
| 11 | Built shared admin UI | `StatusBadge`, `EmptyState`, `Pagination`, `SearchInput`, `Select`, `FileUploadInput`, SVG charts (`AreaChart`, `BarChart`, `HorizontalBars`), `lib/format.ts` helpers | ✅ |
| 12 | Rewrote Admin Dashboard | Real analytics via `/analytics/*` — stat cards, revenue + enrollment charts, top courses, payment breakdown, recent activity | ✅ |
| 13 | Built 8 admin pages | AdminCustomers (search/edit/delete), AdminEnrollments (filters + manage modal: assign trainer/batch, progress, complete), AdminBatches (CRUD + assign customers), AdminSessions (CRUD + remind), AdminMaterials (videos + materials tabs per course), AdminCertificates (generate/send/revoke), AdminPayments (filters + refund), AdminNotifications (send + log) | ✅ |
| 14 | Wired routes + sidebar | App.tsx lazy routes for all 8 new pages; DashboardLayout sidebar now lists all 12 admin sections | ✅ |
| 15 | Verified everything | API build + lint green; API tests 59/59 pass; web build green (all pages bundled as lazy chunks); web lint clean (1 pre-existing warning) | ✅ |
| 16 | Updated docs | Progress.md — Phase 3 → 100%, overall 26% → 39%, completed phases 1 → 2; Session.md — this entry | ✅ |

### Files Created/Modified

| File | Action |
|------|--------|
| `apps/api/src/modules/sessions/*` | Created (service, controller, module, create/update DTOs) |
| `apps/api/src/modules/materials/*` | Created (service, controller, module, create/update DTOs) |
| `apps/api/src/modules/certificates/*` | Created (service, controller, module, generate DTO) |
| `apps/api/src/modules/notifications/*` | Created (service, controller, module, send DTO) |
| `apps/api/src/modules/analytics/*` | Created (service, controller, module) |
| `apps/api/src/modules/uploads/*` | Created (controller + module) |
| `apps/api/src/modules/customers/dto/update-customer.dto.ts` | Created |
| `apps/api/src/main.ts` | Modified (NestExpressApplication, static assets, health route) |
| `apps/api/src/app.module.ts` | Modified (register 6 new modules) |
| `apps/api/package.json` + `pnpm-lock.yaml` | Modified (multer, @types/multer) |
| `apps/web/src/types/index.ts` | Modified (admin module types) |
| `apps/web/src/hooks/use-admin-{customers,enrollments,batches,sessions,videos,materials,certificates,notifications,payments,analytics}.ts` | Created (10 files) |
| `apps/web/src/components/admin/{StatusBadge,EmptyState,Pagination,SearchInput,Select,FileUploadInput}.tsx` | Created |
| `apps/web/src/components/admin/charts/{AreaChart,BarChart,HorizontalBars}.tsx` | Created |
| `apps/web/src/lib/format.ts` | Created |
| `apps/web/src/pages/{Dashboard,AdminCustomers,AdminEnrollments,AdminBatches,AdminSessions,AdminMaterials,AdminCertificates,AdminPayments,AdminNotifications}.tsx` | Created/Rewritten |
| `apps/web/src/components/layout/DashboardLayout.tsx` | Modified (12 sidebar links) |
| `apps/web/src/App.tsx` | Modified (lazy routes for all admin pages) |
| `Devlopment and operation/knowledge/Progress.md` | Phase 3 → 100%, overall → 39% |
| `Devlopment and operation/knowledge/Session.md` | This entry |

### Next Session Priority

1. Begin Phase 4 — customer portal (portal APIs at 30%: enrollments `my`, batches `my`, payments `my`, content access; build portal layout, my courses, video player, certificates, notifications center)
2. Phase 5 — Razorpay order creation / verification / webhook (needed to actually create enrollments)
3. Resolve Phase 1 stragglers (wireframes + remaining third-party setup: SMTP auth, WhatsApp, cloud storage)

---

## Session 5 — 2 August 2026 (Phase 3 admin APIs)

### Focus
Build the remaining Phase 3 backend admin API modules (enrollments, payments, batches) and align them with the documented module contracts

### What Was Done

| # | Task | Details | Status |
|---|------|---------|--------|
| 1 | Built Enrollments admin module | `GET /enrollments` (paginated + filter by status/courseId/trainerId/batchId/search), `GET /enrollments/:id`, `PATCH /enrollments/:id/trainer`, `PATCH /enrollments/:id/batch`, `PATCH /enrollments/:id/progress`, `PATCH /enrollments/:id/complete` | ✅ |
| 2 | Built Payments admin module | `GET /payments` (paginated + filter by status/courseId/date range/search), `GET /payments/:id`, `POST /payments/:id/refund` (only CAPTURED → REFUNDED) | ✅ |
| 3 | Built Batches admin module | Full CRUD (`GET`/`GET :id`/`POST`/`PATCH`/`DELETE /batches`) + `POST /batches/:id/assign` to link customers to a batch via their course enrollments | ✅ |
| 4 | Registered modules | Added EnrollmentsModule, PaymentsModule, BatchesModule to AppModule | ✅ |
| 5 | Fixed gaps vs module docs | Enrollments list now supports the documented `trainerId` + `batchId` filters (05-Enrollments-Module.md); Batches create/update now enforce the documented trainer slot-conflict detection (08-Batches-Module.md) | ✅ |
| 6 | Verified | `pnpm --filter @antony/api build` + `lint` both green | ✅ |

### Files Created/Modified

| File | Action |
|------|--------|
| `apps/api/src/modules/enrollments/{enrollments.service,controller,module}.ts` | Created (admin APIs) |
| `apps/api/src/modules/payments/{payments.service,controller,module}.ts` | Created (admin APIs) |
| `apps/api/src/modules/batches/{batches.service,controller,module}.ts` | Created (admin APIs) |
| `apps/api/src/modules/batches/dto/{create,update,assign-batch-customers}.dto.ts` | Created |
| `apps/api/src/app.module.ts` | Modified (register 3 new modules) |
| `Devlopment and operation/knowledge/Progress.md` | Phase 3 backend admin APIs listed explicitly |
| `Devlopment and operation/knowledge/Session.md` | This entry |

### Next Session Priority

1. Begin Phase 3 admin UI — enrollments, batches, sessions, payments tables/forms
2. Begin Phase 4 — customer portal (portal APIs at 30%: enrollments `my`, batches `my`, payments `my`, content access)
3. Phase 5 — Razorpay order creation / verification / webhook (needed to actually create enrollments)

---

## Session 4 — 2 August 2026 (Phase 1/2 audit)

### Focus
Independent audit to confirm Phase 1 & 2 are actually fully completed before moving to Phase 3

### What Was Done

| # | Task | Details | Status |
|---|------|---------|--------|
| 1 | Audited Phase 2 APIs | Verified course CRUD (GET/featured/new/popular/admin/admin/:id/:slug/POST/PATCH/publish/archive/DELETE), plan CRUD, trainer CRUD, auth OTP (send/verify/login/refresh/logout/me) routes all present | ✅ |
| 2 | Audited public pages | Home (Hero, Featured, New, Popular, Categories), Course Listing (search/filter/sort/pagination), Course Detail, Enroll OTP Modal (send→verify→done flow) all implemented | ✅ |
| 3 | Audited tests + seed | 4 Jest suites / 59 tests pass; seed.ts creates 8 courses with syllabus + plans + videos | ✅ |
| 4 | Audited admin UIs | Admin Courses/Plans/Trainers pages + form modals + Dashboard stats wired in App.tsx | ✅ |
| 5 | **Fixed missing Syllabus section** | CourseDetail.tsx rendered Plans + Trainer but never rendered the syllabus — added "Course Syllabus" section + `getSyllabusModules` helper + `CourseSyllabus` type; lint/build green | ✅ |
| 6 | Audited Phase 1 | Found header claimed 100% but two activities were 0% — no wireframes and only partial third-party setup (Razorpay keys + Docker postgres/redis/mailhog done; SMTP auth / WhatsApp / cloud storage pending) | ✅ |
| 7 | Corrected Progress.md | Phase 1 → 71% (partial), overall 30% → 26%, completed phases 2 → 1 | ✅ |

### Files Modified

| File | Action |
|------|--------|
| `apps/web/src/pages/CourseDetail.tsx` | Added Syllabus section + helper |
| `apps/web/src/types/index.ts` | Added `CourseSyllabus` type, used in `CourseDetail` |
| `Devlopment and operation/knowledge/Progress.md` | Phase 1 71%, overall 26%, completed=1 |
| `Devlopment and operation/knowledge/Session.md` | This entry |

### Next Session Priority

1. Resolve Phase 1 stragglers (wireframes + remaining third-party setup) OR defer them
2. Begin Phase 3 — expand admin panel (categories, customers, enrollments, batches, sessions, videos, materials, certificates, payments)
3. Begin Phase 4 — customer portal

---

## Session 3 — 2 August 2026 (continued)

### Duration
Few hours

### Focus
Complete Phase 2 to 100% — admin course/plan/trainer management UI + admin dashboard

### What Was Done

| # | Task | Details | Status |
|---|------|---------|--------|
| 1 | Added admin API endpoints | `GET /courses/admin` + `GET /courses/admin/:id` in CoursesService/Controller (list all courses regardless of status, filter by status/search/category, with pagination) | ✅ |
| 2 | Added admin web types | `AdminCourseListItem`, `AdminCourseListParams`, `CreateCourseInput`, `UpdateCourseInput`, `CreateTrainerInput`, `UpdateTrainerInput`, `CreateCoursePlanInput`, `UpdateCoursePlanInput` | ✅ |
| 3 | Added admin hooks | `use-admin-courses.ts`, `use-admin-trainers.ts`, `use-admin-plans.ts` (list + create/update/publish/archive/delete mutations with query invalidation) | ✅ |
| 4 | Built Admin Dashboard | Stats cards (total/published courses, trainers, categories) with quick actions and latest-courses list | ✅ |
| 5 | Built Admin Courses UI | `AdminCourses.tsx` + `CourseFormModal.tsx` — table with search/status filter/pagination, create/edit modal, publish/archive/delete with confirm dialog | ✅ |
| 6 | Built Admin Plans UI | `AdminPlans.tsx` — course selector, plan cards, create/edit modal, delete with confirm | ✅ |
| 7 | Built Admin Trainers UI | `AdminTrainers.tsx` + `TrainerFormModal.tsx` — table, create/edit modal, delete with confirm | ✅ |
| 8 | Wired admin routes | App.tsx `/admin/*` routes (dashboard, courses, plans, trainers); DashboardLayout sidebar updated | ✅ |
| 9 | Added admin API tests | 5 new Jest tests for `adminFindAll` / `adminFindOne` (list, status filter, search, not-found) — 59 total passing | ✅ |
| 10 | Verified everything | Web lint clean (1 pre-existing warning), web build passes, API build passes, root turbo build passes, live smoke test of admin endpoints against running API | ✅ |

### Files Created/Modified

| File | Action |
|------|--------|
| `apps/api/src/modules/courses/courses.service.ts` | Modified (adminFindAll, adminFindOne, status in query type) |
| `apps/api/src/modules/courses/courses.controller.ts` | Modified (GET /admin, GET /admin/:id) |
| `apps/api/src/modules/courses/courses.service.spec.ts` | Modified (5 new tests) |
| `apps/web/src/types/index.ts` | Modified (admin types) |
| `apps/web/src/hooks/use-admin-courses.ts` | Created |
| `apps/web/src/hooks/use-admin-trainers.ts` | Created |
| `apps/web/src/hooks/use-admin-plans.ts` | Created |
| `apps/web/src/components/admin/AdminPageHeader.tsx` | Created |
| `apps/web/src/components/admin/ConfirmDialog.tsx` | Created |
| `apps/web/src/components/admin/courses/CourseFormModal.tsx` | Created |
| `apps/web/src/components/admin/trainers/TrainerFormModal.tsx` | Created |
| `apps/web/src/pages/AdminCourses.tsx` | Created |
| `apps/web/src/pages/AdminPlans.tsx` | Created |
| `apps/web/src/pages/AdminTrainers.tsx` | Created |
| `apps/web/src/pages/Dashboard.tsx` | Rewritten (real stats) |
| `apps/web/src/components/layout/DashboardLayout.tsx` | Modified (admin sidebar links) |
| `apps/web/src/App.tsx` | Modified (admin routes) |

### Next Session Priority

1. Begin Phase 3 — expand admin panel (categories, customers, enrollments, batches, sessions, videos, materials, certificates, payments)
2. Begin Phase 4 — customer portal (OTP login → dashboard, my courses, content player)

---

## Session 2 — 2 August 2026

### Duration
Full day

### Focus
Backend service unit tests (Jest) + Phase 2 public landing website frontend build (Tailwind, shared UI, pages)

### What Was Done

| # | Task | Details | Status |
|---|------|---------|--------|
| 1 | Set up Jest for API | Installed jest/ts-jest/@types/jest/@nestjs/testing; created `apps/api/jest.config.js`; added `test`/`test:watch`/`test:cov` scripts | ✅ |
| 2 | Wrote API service unit tests | 4 spec files (courses, trainers, course-plans, auth services) — 54 tests passing; mocked bcrypt/nodemailer; OTP test uses fake timers | ✅ |
| 3 | Fixed pre-existing build error | `jwt-auth.guard.ts` `handleRequest` typing (TS2416) — made generic `<TUser = unknown>` | ✅ |
| 4 | Installed Tailwind for web | tailwindcss v3.4 + postcss + autoprefixer; `tailwind.config.cjs` (brand palette, Inter), `postcss.config.cjs`, rewrote `globals.css` (container-page, section-pad, btn, input-base, input-label) | ✅ |
| 5 | Rewrote web data layer | types/index.ts (new schema), lib/axios.ts (unwrap `data.data`, refresh-token retry, http helpers), store/auth-store.ts (useAdminStore + useOtpStore), hooks (use-courses, use-categories, use-trainers, use-auth) | ✅ |
| 6 | Built shared UI components | Price, Modal, OtpInput, Toast (provider + hook), Seo, ErrorState, CourseCard | ✅ |
| 7 | Rewrote layout | Header (brand, nav, admin login/logout), Footer (4-column), RootLayout | ✅ |
| 8 | Built Home page | Hero, Featured/New/Popular course grids, Categories, WhyUs, Trainers, Testimonials, FAQ, CTA banner | ✅ |
| 9 | Built Courses listing | Search, category filter, sort (newest/popular), pagination via URL search params | ✅ |
| 10 | Built CourseDetail + EnrollOtpModal | Banner, about, benefits, trainer, videos, materials, plans, batches; OTP send/verify enroll flow with toasts | ✅ |
| 11 | Admin login + routes | Rewrote Login (admin), removed Register, ProtectedRoute/AdminRoute use useAdminStore, updated App routes + Dashboard + NotFound | ✅ |
| 12 | Verified build/lint | `pnpm --filter @antony/web lint` clean (1 pre-existing warning), `pnpm --filter @antony/web build` passes, root `pnpm build` passes, API tests still green | ✅ |

### Files Created/Modified

| File | Action |
|------|--------|
| `apps/api/jest.config.js` | Created |
| `apps/api/package.json` | Modified (test scripts + dev deps) |
| `apps/api/src/modules/courses/courses.service.spec.ts` | Created |
| `apps/api/src/modules/trainers/trainers.service.spec.ts` | Created |
| `apps/api/src/modules/course-plans/course-plans.service.spec.ts` | Created |
| `apps/api/src/modules/auth/auth.service.spec.ts` | Created |
| `apps/api/src/common/guards/jwt-auth.guard.ts` | Modified (handleRequest typing) |
| `apps/web/tailwind.config.cjs` | Created |
| `apps/web/postcss.config.cjs` | Created |
| `apps/web/.eslintrc.cjs` | Created |
| `apps/web/index.html` | Modified (meta, Inter font) |
| `apps/web/src/styles/globals.css` | Rewritten |
| `apps/web/src/types/index.ts` | Rewritten |
| `apps/web/src/lib/axios.ts` | Rewritten |
| `apps/web/src/store/auth-store.ts` | Rewritten |
| `apps/web/src/hooks/use-courses.ts` | Created |
| `apps/web/src/hooks/use-categories.ts` | Created |
| `apps/web/src/hooks/use-trainers.ts` | Created |
| `apps/web/src/hooks/use-auth.ts` | Created |
| `apps/web/src/components/ui/{Price,Modal,OtpInput,Toast,Seo,ErrorState,CourseCard}.tsx` | Created |
| `apps/web/src/components/enroll/EnrollOtpModal.tsx` | Created |
| `apps/web/src/components/home/{Hero,CourseGridSection,CategoriesSection,WhyUs,TrainersSection,Testimonials,FaqSection,CtaBanner}.tsx` | Created |
| `apps/web/src/components/layout/{Header,Footer,RootLayout,DashboardLayout}.tsx` | Rewritten |
| `apps/web/src/components/auth/{ProtectedRoute,AdminRoute}.tsx` | Rewritten |
| `apps/web/src/pages/{Home,Courses,CourseDetail,Login,Dashboard,NotFound}.tsx` | Rewritten |
| `apps/web/src/App.tsx` | Rewritten (removed Register route) |
| `apps/web/src/vite-env.d.ts` | Created |
| `apps/web/src/hooks/use-users.ts` | Deleted |
| `apps/web/src/pages/Register.tsx` | Deleted |

### Next Session Priority

1. Start Phase 3 — Admin panel (sidebar layout, dashboard stats, course/plan/trainer management tables + forms)
2. Verify live API + web in Docker (bring up postgres/redis/mailhog, restart API, smoke-test endpoints)
3. Begin Phase 4 — Customer portal (OTP login → dashboard, my courses, content player)

---

## Session 1 — 30 July 2026

### Duration
Full day

### Focus
Initial project architecture, HLD creation, module documentation, phase planning

### What Was Done

| # | Task | Details | Status |
|---|------|---------|--------|
| 1 | Analyzed full business requirements | Course platform with live/recorded sessions, Razorpay, OTP auth, trainer assignment, slots, WhatsApp/Email alerts, certificates | ✅ |
| 2 | Created HLD.md | 14-section High-Level Design covering system architecture, frontend/backend/module maps, DB schema, auth flow, payment flow, notification architecture, security, performance, deployment | ✅ |
| 3 | Created 14 Module MD files | Auth, Customers, Courses, CoursePlans, Enrollments, Payments, Trainers, Batches, Sessions, RecordedVideos, Materials, Certificates, Notifications, Analytics — each with purpose, frontend components, API endpoints, DB schema, module relationships | ✅ |
| 4 | Created 7 Phase MD files | Phase 1 (Requirement Confirmation) through Phase 7 (Testing & Deployment) — each with module references, detailed task lists, deliverables, duration estimates | ✅ |
| 5 | Enhanced .ai/ documentation | Expanded ARCHITECTURE.md (73→~200 lines), PROJECT_STRUCTURE.md (79→~250 lines), MONOREPO_RULES.md (49→~200 lines) for completeness | ✅ |
| 6 | Created Progress.md | Phase-by-phase progress tracking with graphical bars, per-activity status, quick stats | ✅ |
| 7 | Created Session.md | This session log | ✅ |
| 8 | Created project.yml | Comprehensive YAML describing entire project — metadata, architecture, tech stack, 14 modules, 7 phases, 13 DB tables, ~85 API endpoints, business rules, file paths | ✅ |

### Files Created/Modified

| File | Action |
|------|--------|
| `Devlopment and operation/HLD.md` | Created |
| `Devlopment and operation/modules/01-Auth-Module.md` | Created |
| `Devlopment and operation/modules/02-Customers-Module.md` | Created |
| `Devlopment and operation/modules/03-Courses-Module.md` | Created |
| `Devlopment and operation/modules/04-CoursePlans-Module.md` | Created |
| `Devlopment and operation/modules/05-Enrollments-Module.md` | Created |
| `Devlopment and operation/modules/06-Payments-Module.md` | Created |
| `Devlopment and operation/modules/07-Trainers-Module.md` | Created |
| `Devlopment and operation/modules/08-Batches-Module.md` | Created |
| `Devlopment and operation/modules/09-Sessions-Module.md` | Created |
| `Devlopment and operation/modules/10-RecordedVideos-Module.md` | Created |
| `Devlopment and operation/modules/11-Materials-Module.md` | Created |
| `Devlopment and operation/modules/12-Certificates-Module.md` | Created |
| `Devlopment and operation/modules/13-Notifications-Module.md` | Created |
| `Devlopment and operation/modules/14-Analytics-Module.md` | Created |
| `Devlopment and operation/phases/Phase-01-Requirement-Confirmation.md` | Created |
| `Devlopment and operation/phases/Phase-02-Public-Landing-Website.md` | Created |
| `Devlopment and operation/phases/Phase-03-Admin-Panel.md` | Created |
| `Devlopment and operation/phases/Phase-04-Customer-Portal.md` | Created |
| `Devlopment and operation/phases/Phase-05-Razorpay-Integration.md` | Created |
| `Devlopment and operation/phases/Phase-06-Email-WhatsApp-Automation.md` | Created |
| `Devlopment and operation/phases/Phase-07-Testing-Deployment.md` | Created |
| `Devlopment and operation/knowledge/Progress.md` | Created |
| `Devlopment and operation/knowledge/Session.md` | Created |
| `Devlopment and operation/knowledge/project.yml` | Created |
| `.ai/ARCHITECTURE.md` | Expanded |
| `.ai/PROJECT_STRUCTURE.md` | Expanded |
| `.ai/MONOREPO_RULES.md` | Expanded |

### Previous Work (Pre-Session, in earlier conversations)

| # | Task | Details |
|---|------|---------|
| 1 | Monorepo foundation | Turborepo + pnpm workspaces, root configs, .gitignore, .prettierrc, husky, lint-staged |
| 2 | Docker infrastructure | docker-compose.dev.yml, docker-compose.prod.yml, api.Dockerfile (multi-stage), web.Dockerfile (multi-stage), nginx.conf |
| 3 | Shared packages | @antony/ui, @antony/types, @antony/config, @antony/eslint-config, @antony/tsconfig (base.json, nextjs.json, nestjs.json) |
| 4 | Prisma schema | 12 models (User, RefreshToken, Category, Course, Module, Lesson, Enrollment, Payment, Review, Certificate, OTP, AuditLog), 6 enums |
| 5 | Prisma seed | 3 users (admin, instructor, student), 1 category, sample data |
| 6 | NestJS API | AppModule, PrismaModule, 8 feature modules (auth, users, courses, categories, enrollments, payments, reviews, certificates), common decorators/guards/interceptors/filters |
| 7 | React Web | Vite + React 19, lazy routes, Axios instance, React Query, Zustand store, layout components, UI primitives, auth guards, 7 pages |
| 8 | TypeScript fixes | Fixed 59 TS errors across API services |
| 9 | Database sync | prisma db push + seed data loaded |
| 10 | .ai/ documentation | 35 documentation files created (~25,000 lines) |

### Next Session Priority

1. Start Phase 2 — Build landing page components (Hero, CourseCard, CourseList, CourseDetail)
2. Update Prisma schema to match new HLD models (Customer, Batch, Session, RecordedVideo, Material, etc.)
3. Rebuild NestJS modules to match new module structure
4. Begin Phase 3 — Admin panel layout and course management UI
# Session 23 â€” 02 September 2026 (Registration interest + bundle safety + modal input focus)

### Completed

| Area | Result | Verification |
|------|--------|--------------|
| Registration architecture | Added `CustomerRegistrationInterest`, a one-per-customer current interest record with `COURSE`/`BUNDLE` discriminator and nullable corresponding product relation. It is independent of Payment and Enrollment. | Prisma schema validation and client generation passed. Migration created: `20260901143000_add_customer_registration_interest`. |
| Home entry flow | Added `HomeRegistrationModal`: unauthenticated new-session visitors see it on Home; it collects name, email, Indian mobile, and real published course/bundle data. Maybe Later and successful registration suppress repeat interruption for the current browser session. | Web typecheck/build passed; browser QA not run. |
| OTP and continuation | `POST /api/auth/registration/complete` uses the existing email OTP, creates/updates a customer, upserts interest, and returns a customer session. Register stays on Home; Register & Continue routes to existing course or bundle checkout. | API build; Auth tests passed. |
| Bundle checkout integrity | Public bundle item output and pre-order validation require published, non-deleted courses. A bundle with no valid course cannot create a Razorpay order. | Payment and bundle unit suites passed. |
| Modal input reliability | Fixed shared modal focus lifecycle. The focus effect no longer reruns when an inline `onClose` callback changes during text state updates, so it no longer steals focus after one keypress. | Web typecheck and lint passed; browser interaction QA pending. |

### Verification

- `pnpm prisma validate` and `pnpm prisma generate` passed.
- API build, web TypeScript check, web lint, and API lint passed.
- Auth service tests: 17 passed; payment and bundle service tests: 35 passed.

### Pending

1. Apply the Prisma migration to each target database. The repository currently ignores `prisma/migrations/`, so explicitly include this migration in source control.
2. Run browser QA for registration typing, OTP, both registration outcomes, checkout continuation, and admin modal forms.

> **Latest update — 03 September 2026:** Session 25 recovered the local development stack and fixed two admin-content reliability issues. Docker development services (PostgreSQL, Redis, and MailHog) were restarted and pending Prisma migrations deployed, restoring API endpoints that had returned 500 while dependencies were offline. The web API client now serializes refresh-token requests: because refresh tokens rotate on use, concurrent 401 retries previously reused an old token and revoked the active session. An expired session now clears the matching Zustand admin/customer store rather than leaving a signed-in-looking page that cannot save. The recorded-video edit form now omits the immutable `courseId` and an empty `videoUrl`, preserving private/R2-backed videos instead of failing URL validation. Live login and the affected video PATCH route returned 200; production web build passed with a 4 GB Node heap. Existing invalid browser sessions must log in once after this change.

---
