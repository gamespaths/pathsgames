import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, act, within } from '@testing-library/react'
import { useState } from 'react'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import { DETAIL, STORY } from './fixtures/startMatch'

// v1.16.0 (step 16) — phone page focus with the real Book and Card: the game's right pages, the error page,
// the map pages (never) and the start-match detail (blocked while the antibot checks or failed).

vi.mock('@/i18n/context', () => ({
  useTranslation: () => ({ t: (k) => k, lang: 'en', setLang: vi.fn() }),
}))
vi.mock('@/utils/turnstile', async (orig) => ({ ...(await orig()), CF_KEY: 'test-site-key' }))
vi.mock('@/components/ui/TurnstileWidget', () => ({
  default: ({ onSuccess, onError }) => (
    <div data-testid="turnstile-mock">
      <button data-testid="ts-pass" onClick={() => onSuccess?.('tok-cf')}>pass</button>
      <button data-testid="ts-fail" onClick={() => onError?.()}>fail</button>
    </div>
  ),
}))
vi.mock('@/features/guest-user/GuestUserContext', () => ({
  useGuestUser: () => ({ user: { userUuid: 'u1', accessToken: 'tok' } }),
}))
vi.mock('@/features/guest-user/GoogleSignInButton', () => ({ default: () => <div data-testid="google-signin" /> }))
vi.mock('@/api/matches', () => ({ createMatch: vi.fn(), joinMatch: vi.fn(), startMatch: vi.fn(), startMovement: vi.fn() }))
vi.mock('@/api/stories', () => ({ getStoryDetail: vi.fn(), getStoriesCatalog: vi.fn(() => Promise.resolve([])) }))
// The loadout cards are not the subject: a stub with the (i) of a single option.
vi.mock('@/features/start-book/ConfigView', () => ({
  default: ({ onInfoClick }) => <button onClick={() => onInfoClick('class')}>info-class</button>,
}))

import Book from '../components/book/Book'
import Card from '../components/layout/Card'
import ErrorCard from '../components/layout/ErrorCard'
import PageRight from '../features/gameplay/PageRight'
import AutomaticEvents from '../features/gameplay/cards/AutomaticEvents'
import MovementCard from '../features/gameplay/cards/MovementCard'
import StartMatchFlow from '../features/start-match/StartMatchFlow'
import { getStoryDetail } from '@/api/stories'

const wrapperEl = () => document.querySelector('.book-stage > .book-shell > .book-wrapper')
const solo = () => wrapperEl().classList.contains('book-wrapper--solo')
const rightPage = () => document.querySelector('.book-page-right')
const leftPage = () => document.querySelector('.book-page-left')

/** The game's book: a location on the left; the right page shows `page(close)` while open, else the board. */
function GameBook({ page }) {
  const [open, setOpen] = useState(true)
  return (
    <Book left={<Card variant="page" card={{ title: 'Here' }} loading={false} />}
      right={open ? page(() => setOpen(false)) : <div data-testid="board">board</div>} />
  )
}

describe('page focus — the game book', () => {
  it('a right preview with a back arrow hides the left page; an action alone does not; back shows it again', () => {
    const act1 = vi.fn()
    const preview = { kind: 'preview', type: 'action', card: { title: 'Search' },
      additionalProps: { onAction: act1, actionLabel: 'Do it' } }
    render(<GameBook page={close => <PageRight previewRight={preview} onCloseRight={close} />} />)
    expect(solo()).toBe(true)
    expect(leftPage()).toHaveTextContent('Here')
    fireEvent.click(within(rightPage()).getAllByRole('button', { name: /Do it/ })[0])
    expect(act1).toHaveBeenCalled()
    expect(solo()).toBe(true)
    fireEvent.click(within(rightPage()).getByTestId('page-back'))
    expect(screen.getByTestId('board')).toBeInTheDocument()
    expect(solo()).toBe(false)
  })

  it('a dedicated right page (the close card) focuses too', () => {
    render(<GameBook page={close => <PageRight previewRight={{ kind: 'close', onExit: vi.fn() }} onCloseRight={close} />} />)
    expect(solo()).toBe(true)
    fireEvent.click(within(rightPage()).getByTestId('page-back'))
    expect(solo()).toBe(false)
  })

  it('chained news with only a forward arrow keep the focus until the last one is dismissed', () => {
    const items = [
      { eventUuid: 'e1', card: { title: 'News one' } },
      { eventUuid: 'e2', card: { title: 'News two' } },
    ]
    render(<GameBook page={close => <AutomaticEvents items={items} onDismiss={close} />} />)
    expect(within(rightPage()).queryByTestId('page-back')).toBeNull()
    expect(solo()).toBe(true)
    fireEvent.click(within(rightPage()).getByTestId('page-forward'))
    expect(rightPage()).toHaveTextContent('News two')
    expect(solo()).toBe(true)
    fireEvent.click(within(rightPage()).getByTestId('page-forward'))
    expect(screen.getByTestId('board')).toBeInTheDocument()
    expect(solo()).toBe(false)
  })

  it('the map node page has no arrow: both pages stay', () => {
    const node = { uuid: 'loc-2', idLocation: 2, direction: 'NORTH', energyCost: 1, card: { title: 'Ford' } }
    render(<Book left={<span>map</span>}
      right={<MovementCard variant="page" location={node} viewFromMap isNeighbor playerStats={{ energy: 5 }} />} />)
    expect(rightPage()).toHaveTextContent('Ford')
    expect(solo()).toBe(false)
  })

  it('the map\'s own location keeps its forward arrow without hiding the map', () => {
    const here = { uuid: 'loc-1', name: 'Camp', title: 'Camp' }
    const enter = vi.fn()
    render(<Book left={<span>map</span>}
      right={<PageRight view="map" actualLocationCard={here} gameData={{ info: {} }} onEnterCurrentLocation={enter} />} />)
    fireEvent.click(within(rightPage()).getByTestId('page-forward'))
    expect(enter).toHaveBeenCalled()
    expect(solo()).toBe(false)
  })

  it('the error page focuses; its close shows the left page again', () => {
    render(<GameBook page={close => <ErrorCard message="Boom" onClose={close} />} />)
    expect(rightPage()).toHaveTextContent('Boom')
    expect(solo()).toBe(true)
    fireEvent.click(within(rightPage()).getByTestId('page-back'))
    expect(solo()).toBe(false)
  })
})

const tree = (story = STORY) => (
  <MemoryRouter initialEntries={['/start-match/s1']}>
    <Routes>
      <Route path="/start-match/:storyId" element={<StartMatchFlow storyId="s1" story={story} />} />
      <Route path="/" element={<div>home-page</div>} />
    </Routes>
  </MemoryRouter>
)

async function renderStart(story) {
  render(tree(story))
  await act(async () => {})
}

const storyCard = () => leftPage().querySelector('.start-match-story')

describe('page focus — the start-match book', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    getStoryDetail.mockResolvedValue(DETAIL)
  })

  it('the single-option detail: no focus while the antibot checks or failed, focus once it is ready', async () => {
    await renderStart()
    fireEvent.click(screen.getByText('info-class'))
    const detail = rightPage().querySelector('.card-preview-overlay .book-page-content')
    expect(detail).toHaveTextContent('Mage')
    // checking: the story card shows the widget
    expect(solo()).toBe(false)
    expect(storyCard()).toBeInTheDocument()
    expect(within(storyCard()).getByTestId('turnstile-mock')).toBeInTheDocument()

    fireEvent.click(screen.getByTestId('ts-pass'))
    expect(solo()).toBe(true)
    // hidden by the CSS only: the story card and the widget stay mounted
    expect(storyCard()).toBeInTheDocument()
    expect(within(storyCard()).getByTestId('turnstile-mock')).toBeInTheDocument()

    // a failed check closes the detail: the story card with its error and retry, the cards again
    fireEvent.click(screen.getByTestId('ts-fail'))
    expect(screen.getByTestId('antibot-retry')).toBeInTheDocument()
    expect(rightPage().querySelector('.card-preview-overlay')).toBeNull()
    expect(solo()).toBe(false)
    // opened again while failed: it stays, both pages (the error blocks the focus)
    fireEvent.click(screen.getByText('info-class'))
    expect(rightPage().querySelector('.card-preview-overlay')).not.toBeNull()
    expect(solo()).toBe(false)
    // the retry checks again: closed once more
    fireEvent.click(screen.getByTestId('antibot-retry'))
    expect(rightPage().querySelector('.card-preview-overlay')).toBeNull()
    expect(solo()).toBe(false)
    fireEvent.click(screen.getByTestId('ts-pass'))
    fireEvent.click(screen.getByText('info-class'))
    expect(solo()).toBe(true)

    // the detail's back: the cards again, both pages
    fireEvent.click(within(rightPage()).getByTestId('page-back'))
    expect(screen.getByText('info-class')).toBeInTheDocument()
    expect(solo()).toBe(false)
  })

  it('the story-not-found error page focuses (no antibot widget on that page)', async () => {
    getStoryDetail.mockRejectedValue(new Error('404'))
    await renderStart(null)
    expect(rightPage()).toHaveTextContent('errors.storyNotFound')
    expect(screen.queryByTestId('turnstile-mock')).toBeNull()
    expect(solo()).toBe(true)
  })
})
