// Combine caller abort signal with an explicit per-fetch timeout.
// Every VidTao/Firebase fetch must go through here so a hung upstream
// can never leave a search_cache entry pending forever.
export function combinedSignal(signal: AbortSignal | undefined, timeoutMs: number): AbortSignal {
  const timeout = AbortSignal.timeout(Math.max(1000, timeoutMs))
  if (!signal) return timeout
  // AbortSignal.any is Node 20.3+; fall back to manual forwarding.
  const anyFn = (AbortSignal as any).any as ((signals: AbortSignal[]) => AbortSignal) | undefined
  if (anyFn) return anyFn([signal, timeout])
  const controller = new AbortController()
  const abort = () => controller.abort((signal as any).reason)
  if (signal.aborted) abort()
  else signal.addEventListener('abort', abort, { once: true })
  timeout.addEventListener('abort', () => controller.abort((timeout as any).reason), { once: true })
  return controller.signal
}

export function isAbortError(error: unknown): boolean {
  return !!error && typeof error === 'object' && (error as any).name === 'AbortError'
    || !!error && typeof error === 'object' && (error as any).name === 'TimeoutError'
}

export async function fetchWithTimeout(
  url: string,
  init: RequestInit & { dispatcher?: unknown } = {},
  opts: { signal?: AbortSignal; timeoutMs?: number } = {},
): Promise<Response> {
  const timeoutMs = opts.timeoutMs ?? Number(process.env.VIDTAO_FETCH_TIMEOUT_MS || 240000)
  return fetch(url, { ...init, signal: combinedSignal(opts.signal, timeoutMs) } as RequestInit)
}

// Optional sticky proxy per account. Uses undici ProxyAgent when the
// `undici` package is installed on the worker/web host; without a proxy
// configured this is a no-op. Never hardcode proxy credentials.
const dispatcherCache = new Map<string, unknown>()
export async function proxyDispatcher(proxyUrl?: string): Promise<unknown | undefined> {
  if (!proxyUrl) return undefined
  if (dispatcherCache.has(proxyUrl)) return dispatcherCache.get(proxyUrl)
  try {
    // Dynamic, optional dependency: only needed when a proxy is configured.
    const undici = await import(/* webpackIgnore: true */ 'undici' as any).catch(() => null)
    if (!undici?.ProxyAgent) {
      throw new Error('VIDTAO_PROXY_* is set but package "undici" is not installed on this host. Run: npm i undici')
    }
    const dispatcher = new undici.ProxyAgent(proxyUrl)
    dispatcherCache.set(proxyUrl, dispatcher)
    return dispatcher
  } catch (error) {
    if (error instanceof Error && error.message.includes('undici')) throw error
    throw new Error(`Invalid VidTao proxy configuration: ${error instanceof Error ? error.message : 'unknown'}`)
  }
}
