import { afterEach, describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import ApiUsageBadge from '@/components/planner/ApiUsageBadge'
import { recordApiRequest, resetApiUsage } from '@/lib/apiUsage'

describe('ApiUsageBadge', () => {
  afterEach(() => resetApiUsage())

  it('oturumdaki API isteği sayısını gösterir', () => {
    recordApiRequest('https://routes.googleapis.com/directions/v2:computeRoutes')
    recordApiRequest('https://routes.googleapis.com/directions/v2:computeRoutes')
    render(<ApiUsageBadge />)
    expect(screen.getByLabelText('API Calls in Session: 2')).toHaveTextContent('API Calls in Session 2')
  })
})
