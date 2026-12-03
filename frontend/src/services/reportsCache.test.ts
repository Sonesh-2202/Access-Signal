import { describe, expect, it } from 'vitest'
import { peekReports, reportsListQuery } from './api'

describe('reports list cache', () => {
  it('builds one query shape for the list page and its prefetch', () => {
    expect(reportsListQuery('', 'open', 'recent', '', 0)).toEqual({
      category: undefined,
      status: ['open'],
      sort: 'recent',
      q: '',
      offset: 0,
      limit: 20,
    })
    expect(reportsListQuery('ramp', 'all', 'severity', 'elevator', 40).status).toEqual(['open', 'resolved'])
  })

  it('has nothing to paint before a first page has been loaded', () => {
    expect(peekReports(reportsListQuery('', 'resolved', 'confidence', 'zzz-unseen', 0))).toBeUndefined()
  })
})
