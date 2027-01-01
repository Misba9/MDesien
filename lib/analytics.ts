type Gtag = (command: 'event', name: string, params?: Record<string, string>) => void

/** Sends a Google Analytics 4 event. Does nothing when analytics is not configured. Never pass names, numbers or emails. */
export function track(event: string, params: Record<string, string> = {}) {
  ;(window as { gtag?: Gtag }).gtag?.('event', event, { page_path: window.location.pathname, ...params })
}
