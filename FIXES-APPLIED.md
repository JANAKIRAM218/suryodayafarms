# Suryodaya Farms - Audit and Fixes Applied

## Production application identified

The live `https://suryodayafarms.com` HTML is the React + Vite frontend. It serves Vite assets from `/assets/...` and uses the Express API at `https://suryodayafarms.onrender.com`. The `suryodaya-nextjs` application is a separate project and is not the deployed site.

## Files inspected

- Root and application package/lock files, Git ignore, README, and deployment-related configuration.
- Vite entry, routes, API client, state stores, homepage, checkout, admin AI calls, image utilities, and customer/admin auth.
- Express app/server, auth routes/middleware, order/payment routes, Cloudinary utility, Prisma schema/database utility, and deployment environment keys.
- Next.js routes, auth, Prisma database utility, package configuration, and build settings.
- Live production HTML and public backend health/API responses.

## Files changed in this audit

- `.gitignore`
- `backend/package.json`, `backend/package-lock.json`
- `backend/.env.example`
- `backend/src/app.js`
- `backend/src/server.js`
- `backend/src/routes/adminRoutes.js`
- `backend/src/routes/authRoutes.js`
- `backend/src/routes/orderRoutes.js`
- `backend/src/services/razorpay.service.js`
- `backend/src/utils/razorpay.js`
- `frontend/package.json`, `frontend/package-lock.json`
- `frontend/.env.example`
- `frontend/src/main.jsx`
- `frontend/src/admin/AdminDashboard.jsx`
- `frontend/src/pages/Checkout.jsx`
- `frontend/src/pages/Home.jsx`
- `frontend/src/store/useAuthStore.js`
- `frontend/src/store/useSettingsStore.js`
- `frontend/src/utils/api.js`
- `frontend/src/utils/imageOptimizer.js`
- `suryodaya-nextjs/package.json`, `suryodaya-nextjs/package-lock.json`
- `suryodaya-nextjs/.env.example`
- `suryodaya-nextjs/next.config.js`
- `suryodaya-nextjs/tsconfig.json`
- `suryodaya-nextjs/next-env.d.ts`
- `suryodaya-nextjs/src/lib/auth.ts`
- `suryodaya-nextjs/src/lib/db.ts`
- `suryodaya-nextjs/src/app/api/auth/addresses/route.ts`
- `suryodaya-nextjs/src/app/api/auth/login/route.ts`
- `suryodaya-nextjs/src/app/api/auth/logout/route.ts`
- `suryodaya-nextjs/src/app/api/auth/me/route.ts`
- `suryodaya-nextjs/src/app/api/auth/register/route.ts`
- `suryodaya-nextjs/src/app/api/orders/history/route.ts`

Pre-existing worktree edits in `frontend/src/App.jsx`, `frontend/src/components/ProductCard.jsx`, and initial homepage/image/store changes were preserved and extended where relevant.

## Bugs discovered and fixes implemented

### Performance and request duplication

- Homepage authentication state changes retriggered the entire homepage API load, including cart/wishlist requests.
- Cart and wishlist fetches were duplicated by the homepage and the global app store.
- Authentication session validation could be requested concurrently by Strict Mode or multiple mount paths.
- Settings requests could be duplicated across components.
- A homepage hook was called conditionally after an early return.

Fixes:

- Homepage now loads public content once. The global app store remains responsible for authenticated cart/wishlist fetches.
- Added an in-flight auth request deduplicator.
- Added settings request deduplication and fallback settings activation on settings API failure.
- Converted homepage loading to a stable callback and moved the skeleton timer hook before conditional returns.
- Kept existing SWR/localStorage homepage cache behavior.

### Images

- Some images had no error handler and could leave broken image icons.
- The image error helper could repeatedly assign the fallback.
- Relative image URL resolution was inconsistent in the local/production API host selection.
- Production builds could include a stale local API URL from `.env.local`.

Fixes:

- Added a single global capture-phase image error fallback for all `<img>` elements.
- Prevented fallback loops with a per-image fallback marker.
- Kept the existing fallback image and existing placement.
- Added/retained `onError` handlers on homepage and product-card images.
- Made local/production API host selection explicit and verified the production build uses the Render API fallback.
- Set the ignored local `.env.local` to an empty API URL so local builds do not bake a localhost endpoint into production output.
- Verified the existing fallback image endpoint responds successfully.

### Authentication and session handling

- Auth session validation could issue duplicate requests.
- Registration had an email uniqueness race that could surface a generic database error.
- Registration/login accepted untrimmed email input and did not enforce bcrypt's 72-byte password limit.
- Authentication logs exposed customer email and password validation details.
- JWT configuration was not validated before server startup.
- The Next.js app had a hard-coded JWT fallback secret.
- CORS accepted broad development origins in production and allowed wildcard-origin behavior.
- Authentication endpoints had only the general API rate limit.
- Global 500 errors returned internal error messages.

Fixes:

- Deduplicated `/auth/me` requests and preserved session restoration through `AuthProvider`.
- Normalized email input and enforced a 72-byte password limit.
- Handled Prisma `P2002` duplicate-email races with the existing duplicate-email response.
- Removed email/password validation logging.
- Required `DATABASE_URL` and `JWT_SECRET` before backend startup.
- Removed the Next.js JWT fallback and added a shared JWT configuration helper.
- Restricted production CORS to configured origins plus the production domains.
- Added a stricter authentication rate limiter.
- Changed internal 500 responses to a generic message while retaining development stack details only in development.
- Added a server-side OpenRouter proxy so admin AI calls no longer use a browser-exposed `VITE_OPENROUTER_API_KEY`.

### Payment and external service security

- Razorpay live key/secret fallbacks were hard-coded in backend source.
- The frontend had a hard-coded Razorpay key fallback.
- OpenRouter calls were made directly from the browser with a Vite environment key.

Fixes:

- Removed Razorpay source fallbacks.
- Added lazy Razorpay client creation that fails explicitly only when payment/refund functionality is used without credentials.
- Removed the frontend key fallback and require the backend checkout response to provide the key.
- Added an authenticated server-side `/api/admin/ai/chat` proxy.
- Added placeholder-only environment examples.

## Security rotation required

The following credentials were previously present in source and must be rotated even though they have now been removed:

- Razorpay live key/secret: rotate the affected Razorpay credentials.
- Next.js JWT fallback secret: rotate the configured JWT secret and invalidate existing sessions.
- OpenRouter API key: if a production Vite build ever contained `VITE_OPENROUTER_API_KEY`, rotate that key because Vite variables are browser-visible.

No secret values are included in this file.

## Dependency security

- Frontend production audit: 0 vulnerabilities.
- Next.js production audit: 0 vulnerabilities.
- Backend full audit: 0 vulnerabilities after compatible dependency updates.
- Frontend dependencies updated to secure current compatible releases, including React Router 7.
- Next.js upgraded to 16.5.1 and React 19-compatible packages.
- Backend Express upgraded to 5.3.0, compression to 1.8.2, Prisma to audited 6.12.0, and `proxy-addr` overridden to 2.0.8.
- Nodemon downgraded to audited 3.1.11 because newer 3.1.x releases have a development-only minimatch advisory.

## Verification executed

- `npm ci` for frontend and Next.js from existing lockfiles.
- Frontend production build: passed.
- Next.js production build: passed.
- Next.js TypeScript check: passed.
- Backend JavaScript syntax check across `backend/src`: passed.
- Backend `npm start`: passed with database connection and server listener.
- `/health`: 200.
- `/api/auth/me` without token: 401.
- Invalid login request: 400.
- Disallowed CORS origin: 403.
- Allowed production CORS origin without token: 401.
- `/api/auth/logout`: 200 and clears `token`.
- Frontend targeted ESLint on modified utility/store files: passed.
- Full frontend ESLint: still fails on pre-existing unused imports, hook violations, and React refresh errors across existing files.
- Frontend production bundle output was generated successfully.

## Final deployment-readiness review

### Live Render status

- The prior HTTP 503 was not reproducible during the final review.
- A live request to `https://suryodayafarms.onrender.com/` returned 200.
- A live request to `https://suryodayafarms.onrender.com/health` returned 200 with the production environment marker.
- The live `/api/products` endpoint returned 200 with 12 products.
- The live service currently has a database-backed server listener, because the backend only starts listening after `prisma.$connect()` succeeds.

The exact cause of the earlier 503 cannot be proven without Render dashboard logs. The current evidence does not support an application-code, missing-required-environment-variable, or database-connectivity failure. The earlier 503 was likely a transient Render service state, but that cannot be asserted as fact without dashboard history.

### Render configuration to verify

The repository does not contain a Render manifest. The Render dashboard must be configured with:

- Root Directory: `backend`
- Build Command: `npm ci`
- Start Command: `npm start`
- Environment: `NODE_ENV=production`
- Required environment variables: `DATABASE_URL`, `JWT_SECRET`
- Recommended: `CORS_ORIGIN=https://suryodayafarms.com,https://www.suryodayafarms.com`
- Do not set `PORT` manually unless the Render service requires it; Render supplies the runtime port and the backend uses `process.env.PORT`.

The backend package script `npm start` executes `node src/server.js`. The server uses `process.env.PORT || 3000`, and the application listens on `0.0.0.0`.

### Live CORS deployment mismatch

The current local code returns HTTP 403 for a disallowed CORS origin. The live Render service returned HTTP 500 for the same test, which indicates that the live service is still running a previous deployment of the CORS handler. This is not a database or required-variable failure. The live service needs to be redeployed from the current source after approval.

### Authentication and cookies

- Live `/api/auth/me` without a token returned 401.
- Live invalid login returned 400.
- Live logout returned 200 and cleared the `token` cookie.
- The live logout cookie was `Secure` and `SameSite`.
- The backend sets the customer cookie `httpOnly`, uses `Secure` on HTTPS, and uses `SameSite=None` on HTTPS.
- The frontend Axios client uses `withCredentials: true`.
- No real account or real password was used.

### Image verification

- Live `/api/products` returned 12 products.
- All 12 primary product image URLs returned HTTP 200.
- The existing i.ibb fallback image returned HTTP 200.
- Existing Cloudinary image URLs were preserved and responded successfully.
- No image assets were removed or replaced.

### Lint status

- The full frontend lint baseline had 355 problems.
- The final full frontend lint has 347 problems.
- The 8-problem reduction came from fixes in recently changed utility/store files.
- No lint error introduced by the recent changes remains.
- The remaining full lint errors are pre-existing unused imports, hook violations, and React refresh errors in unrelated existing code.
- The modified utility/store files pass targeted ESLint.

### Final deployment readiness

The Vite frontend and Express backend are ready for deployment from a code/build perspective. The live backend is healthy now, but the Render dashboard must be reviewed/redeployed because the live CORS behavior is older than the current source. A deploy should only occur after explicit approval.

## Measured build output

- Baseline frontend main chunk: 148.71 KB, 34.90 KB gzip.
- Final frontend main chunk: 149.30 KB, 35.18 KB gzip.
- Baseline React vendor chunk: 248.88 KB, 75.01 KB gzip.
- Final React vendor chunk: 273.18 KB, 83.43 KB gzip.

The final React Router security upgrade increased the vendor chunk. Duplicate homepage/auth API requests were removed, but no reliable end-to-end network timing was available in the local environment.

## Remaining blockers / untested items

- The earlier public Render HTTP 503 was not reproducible in the final review; `/` and `/health` now return 200. Render dashboard history is still required to prove the original 503 cause.
- The live CORS behavior is older than the current source, so the current backend source requires an approved redeploy before the live CORS behavior can be considered current.
- No real registration/login account was created because the configured database is a production-capable database and no safe test account was available.
- No real payment or refund transaction was performed.
- Full frontend lint remains blocked by pre-existing lint errors unrelated to this audit.
- Live database image URLs could not be exhaustively checked because the public backend was unavailable during inspection. Existing fallback handling now prevents broken image icons.
- The separate Next.js application is not the production site. Its existing mock order-history behavior was not changed.

## Environment variables to configure

### Backend

Required:

- `DATABASE_URL`
- `JWT_SECRET`
- `CORS_ORIGIN`

Optional/service-specific:

- `PORT`
- `JWT_EXPIRE`
- `CLOUDINARY_CLOUD_NAME`
- `CLOUDINARY_API_KEY`
- `CLOUDINARY_API_SECRET`
- `CLOUDINARY_URL`
- `RAZORPAY_KEY_ID`
- `RAZORPAY_KEY_SECRET`
- `OPENROUTER_API_KEY`
- `APP_URL`
- `SHIPROCKET_EMAIL`
- `SHIPROCKET_PASSWORD`
- `SHIPROCKET_API_KEY`
- `SHIPROCKET_WEBHOOK_SECRET`
- `SHIPROCKET_BASE_URL`

### Frontend

- `VITE_API_URL`

### Separate Next.js app

- `DATABASE_URL`
- `JWT_SECRET`

Placeholder-only examples are present in `backend/.env.example`, `frontend/.env.example`, and `suryodaya-nextjs/.env.example`.

## Deployment steps

1. Rotate the exposed Razorpay, JWT, and any previously browser-exposed OpenRouter credentials.
2. Configure backend environment variables on Render without exposing them in logs.
3. Deploy `backend/` as the Render service and verify `/health`.
4. Set `VITE_API_URL` for the frontend build.
5. Run `npm ci` and `npm run build` in `frontend/`.
6. Deploy `frontend/dist/` to the static host with SPA fallback to `index.html`.
7. Verify production CORS, registration/login, session refresh, logout, protected routes, and image loading.
8. Do not deploy the separate Next.js application unless it is intentionally replacing the Vite frontend.
