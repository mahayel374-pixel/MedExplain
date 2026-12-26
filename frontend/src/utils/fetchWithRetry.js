/**
 * Fetch wrapper with timeout and automatic retry for transient network errors
 * (e.g., Render free-tier cold-start wake-ups causing "Failed to fetch").
 */
export async function fetchWithRetry(
  url,
  options = {},
  { timeoutMs = 45000, retries = 2, retryDelayMs = 2200, onRetry = null } = {}
) {
  let lastError = null

  for (let attempt = 0; attempt <= retries; attempt += 1) {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), timeoutMs)

    try {
      const response = await fetch(url, {
        ...options,
        signal: controller.signal,
      })
      clearTimeout(timer)

      // Retry transient 502/503/504 gateway errors (typical during Render wake-up)
      if ([502, 503, 504].includes(response.status) && attempt < retries) {
        onRetry?.(`Waking up server, retrying... (${attempt + 1}/${retries})`)
        await new Promise((resolve) => setTimeout(resolve, retryDelayMs))
        continue
      }

      return response
    } catch (err) {
      clearTimeout(timer)
      lastError = err

      const isTransient =
        err?.name === 'AbortError' ||
        err?.name === 'TypeError' ||
        /failed to fetch|network/i.test(err?.message || '')

      if (isTransient && attempt < retries) {
        onRetry?.(`Waking up server, retrying... (${attempt + 1}/${retries})`)
        await new Promise((resolve) => setTimeout(resolve, retryDelayMs))
        continue
      }

      throw new Error(
        err?.name === 'AbortError'
          ? 'The server took too long to respond (it may be waking up). Please try again in a moment.'
          : 'Could not reach the MedExplain server right now. It may be waking up — please try again.'
      )
    }
  }

  throw lastError || new Error('Could not reach the server. Please try again.')
}
