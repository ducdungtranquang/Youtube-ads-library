export const DEFAULT_AUTH_REDIRECT = "/dashboard"
export const AUTH_REDIRECT_STORAGE_KEY = "auth_redirect_to"

const DISALLOWED_REDIRECT_PREFIXES = ["/login", "/register", "/auth/callback"]

/**
 * Ensures redirect target is a safe internal path.
 * Falls back to `/dashboard` when missing or invalid.
 */
export function sanitizeRedirectPath(rawPath?: string | null): string {
  if (!rawPath) return DEFAULT_AUTH_REDIRECT
  const trimmed = rawPath.trim()

  if (!trimmed.startsWith("/") || trimmed.startsWith("//")) {
    return DEFAULT_AUTH_REDIRECT
  }

  const pathnameOnly = trimmed.split("?")[0]?.split("#")[0] || "/"
  if (DISALLOWED_REDIRECT_PREFIXES.some((prefix) => pathnameOnly.startsWith(prefix))) {
    return DEFAULT_AUTH_REDIRECT
  }

  return trimmed
}

/**
 * Builds a `/login` or `/register` URL that preserves the current page as `?redirect=...`,
 * EXCEPT when coming from homepage (`/`), where login should go to `/dashboard`.
 */
export function buildAuthPageUrl(
  basePath: "/login" | "/register",
  currentPath?: string | null
): string {
  if (!currentPath || currentPath === "/") {
    return basePath
  }

  const safePath = sanitizeRedirectPath(currentPath)
  if (safePath === DEFAULT_AUTH_REDIRECT) {
    return basePath
  }

  return `${basePath}?redirect=${encodeURIComponent(safePath)}`
}

export function savePendingAuthRedirect(redirectPath?: string | null): void {
  if (typeof window === "undefined") return
  try {
    const safeTarget = sanitizeRedirectPath(redirectPath)
    sessionStorage.setItem(AUTH_REDIRECT_STORAGE_KEY, safeTarget)
  } catch {
    // Ignore storage errors
  }
}

export function consumePendingAuthRedirect(): string {
  if (typeof window === "undefined") return DEFAULT_AUTH_REDIRECT
  try {
    const stored = sessionStorage.getItem(AUTH_REDIRECT_STORAGE_KEY)
    sessionStorage.removeItem(AUTH_REDIRECT_STORAGE_KEY)
    return sanitizeRedirectPath(stored)
  } catch {
    return DEFAULT_AUTH_REDIRECT
  }
}

