# VidTao refresh-token auth (Vercel)

Firebase `signInWithPassword` from Vercel now fails with
`MISSING_RECAPTCHA_TOKEN` for every account. The fix: capture each VidTao
account's Firebase **refresh token** once from a normal browser login and
store it in Vercel env. The server exchanges it at
`securetoken.googleapis.com/v1/token` (no reCAPTCHA) for a fresh ID token.

## Env (Vercel Production, branch `ui`)

```env
VIDTAO_ACCOUNT_1_REFRESH_TOKEN=<paste directly in Vercel, never in chat>
VIDTAO_ACCOUNT_2_REFRESH_TOKEN=...
VIDTAO_ACCOUNT_3_REFRESH_TOKEN=...
```

- Refresh token wins: when set, password login is never attempted for that
  account. Email/password env may stay as documentation, or be removed.
- Accounts with only `VIDTAO_ACCOUNT_<n>_EMAIL/PASSWORD` still load and use
  password login (expected to keep failing from Vercel until a refresh
  token is added).
- Rotation/cooldown unchanged: a failing account is cooled down 30 minutes
  and the next account is tried; terminal error lists per-account codes,
  e.g. `account1[refresh-token:VIDTAO_ACCOUNT_1_REFRESH_TOKEN]:auth:refresh:TOKEN_EXPIRED (HTTP 400);token-shape=len=184,prefix=AMf-class,shape=firebase-refresh-like,chars=url-safe`.
  The shape diagnostic is length + prefix category only (never token
  characters): `AMf-class`/`firebase-refresh-like` is the expected shape,
  `eyJ-class`/`jwt-access-token-like` means an ID/access token was pasted
  by mistake, `short-truncated-like` means the paste was cut off.
- The securetoken exchange follows the Firebase Auth REST docs:
  `POST https://securetoken.googleapis.com/v1/token?key=<Web API key>` with
  `Content-Type: application/x-www-form-urlencoded` and body
  `grant_type=refresh_token&refresh_token=...` (not JSON).

## How Bryan captures a refresh token (per account, ~2 minutes)

Do NOT send the token in chat, email, or commit it. Paste it only into the
Vercel env field.

1. Open a **fresh Incognito/Private window** (so accounts don't mix).
2. Go to `https://www.vidtao.com`, sign in with account 1 normally
   (solve reCAPTCHA in the browser as usual).
3. Press `F12` -> tab **Application** (Chrome/Edge) -> left tree
   **Storage -> IndexedDB -> `firebaseLocalStorageDb` -> `firebaseLocalStorage`**.
4. Find the row whose key starts with `firebase:authUser:` and expand its
   value: `value -> stsTokenManager -> refreshToken`.
5. Copy that `refreshToken` string, paste it straight into Vercel:
   Project -> Settings -> Environment Variables -> Production ->
   `VIDTAO_ACCOUNT_1_REFRESH_TOKEN`. Save.
6. Close the Incognito window. Repeat in a new Incognito window for
   account 2 (`VIDTAO_ACCOUNT_2_REFRESH_TOKEN`), account 3, etc.
7. Redeploy Production (env changes need a new deployment), then search
   `skincare` on `/mkt` to verify.

Notes:
- A refresh token is a long-lived credential: anyone holding it can mint ID
  tokens for that VidTao account. Treat it like a password.
- It stays valid until the account password changes, the account is
  disabled, or sessions are revoked. If search later reports
  `refresh:TOKEN_EXPIRED` / `refresh:INVALID_REFRESH_TOKEN` for an account,
  re-capture that account's token with the steps above and update Vercel.
- Signing out in that Incognito window afterwards does not revoke the
  captured token; changing the VidTao password does.
