import { api, reportsListQuery } from './api'

let lastReportsPrefetch = 0

/**
 * Starts loading a page's code and data when its link is hovered or focused, so the
 * page can paint as soon as it is opened. Throttled, so hovering does not repeat requests.
 */
export function prefetchRoute(path: string) {
  if (path === '/reports') prefetchReportsPage()
}

function prefetchReportsPage() {
  const now = Date.now()
  if (now - lastReportsPrefetch < 15_000) return
  lastReportsPrefetch = now
  void import('@/pages/ReportsList')
  // Same query the list sends with no filters, so its first paint finds the page in cache.
  void api.reports(reportsListQuery('', 'open', 'recent', '', 0)).catch(() => undefined)
}
