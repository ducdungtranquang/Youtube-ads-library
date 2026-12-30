import type { VidTaoAccount } from './types'

export declare function normalizeVidTaoEnvValue(value: unknown): string

export declare function loadVidTaoAccountsFromEnv(
  env?: Record<string, string | undefined>,
  max?: number,
): VidTaoAccount[]

export declare function sanitizeFirebaseAuthError(
  payload: unknown,
  status?: number,
  secrets?: string[],
): string

export declare function sanitizeAuthErrorMessage(
  error: unknown,
  secrets?: string[],
): string

export declare function formatVidTaoAuthFailure(
  account: VidTaoAccount,
  stage?: string,
  detail?: string,
): string
