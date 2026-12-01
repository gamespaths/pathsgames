import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom'
import StoryPage from '../pages/StoryPage'

// v1.16.0 — `/story/:storyId` is only an old link: a silent redirect (REDIRECT_STATE) to the single start page.
const seen = { state: null, path: null }
function StartProbe() {
  const location = useLocation()
  seen.state = location.state
  seen.path = location.pathname
  return <div data-testid="start-match">start-match</div>
}

function renderAt(entry) {
  return render(
    <MemoryRouter initialEntries={[entry]}>
      <Routes>
        <Route path="/story/:storyId" element={<StoryPage />} />
        <Route path="/start-match/:storyId" element={<StartProbe />} />
      </Routes>
    </MemoryRouter>,
  )
}

describe('StoryPage (/story/:storyId, v1.16.0: a redirect)', () => {
  it('a direct load (typed URL, old link) lands on /start-match/:id as a redirect', () => {
    renderAt('/story/s7')
    expect(screen.getByTestId('start-match')).toBeInTheDocument()
    expect(seen.path).toBe('/start-match/s7')
    expect(seen.state).toEqual({ redirected: true })
  })

  it('a story in the router state is handed on to the start page', () => {
    renderAt({ pathname: '/story/s1', state: { story: { title: 'Forest' } } })
    expect(seen.path).toBe('/start-match/s1')
    expect(seen.state).toEqual({ redirected: true, story: { title: 'Forest' } })
  })
})
