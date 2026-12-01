import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, act, fireEvent, within } from '@testing-library/react'
import { MemoryRouter, Routes, Route, useNavigate } from 'react-router-dom'
import { AnimationProvider } from '@/context/AnimationContext'
import { setMobileTurnBusy } from '@/features/gameplay/js/mobileView'
import { DETAIL, STORY, apiError } from './fixtures/startMatch'

// v1.16.0 — the single start page `/start-match/:storyId` with the real Card and Book: the route shell, the
// antibot in the left card, Start, the phases and their retry, the scroll of the active phase, the way to the game.

// Controllable Turnstile mock: fires onSuccess (human) at mount, onError when `ts.behavior` is 'bot',
// nothing when 'pending'; `ts.mounts` counts the widgets mounted (a retry remounts it).
const ts = vi.hoisted(() => ({ behavior: 'success', mounts: 0 }))
vi.mock('@marsidev/react-turnstile', async () => {
  const { useEffect } = await import('react')
  return {
    Turnstile: ({ onSuccess, onError }) => {
      useEffect(() => {
        ts.mounts += 1
        if (ts.behavior === 'bot') onError?.()
        else if (ts.behavior === 'success') onSuccess?.('test-token')
      }, [])
      return <div data-testid="turnstile-mock" />
    },
  }
})
vi.mock('@/utils/turnstile', async (importOriginal) => {
  const actual = await importOriginal()
  return { ...actual, CF_KEY: 'test-site-key' }
})
vi.mock('@/i18n/context', () => ({
  useTranslation: () => ({ t: (k) => k, lang: 'en', setLang: vi.fn() }),
}))
vi.mock('@/features/guest-user/GuestUserContext', () => ({
  useGuestUser: () => ({ user: { userUuid: 'u1', username: 'guest_u1', accessToken: 'tok-1' } }),
}))
vi.mock('@/api/matches', () => ({ createMatch: vi.fn(), joinMatch: vi.fn(), startMatch: vi.fn() }))
vi.mock('@/api/stories', () => ({ getStoryDetail: vi.fn() }))
const openPolicyBook = vi.fn()
vi.mock('@/context/PolicyBookContext', () => ({
  usePolicyBook: () => ({ policyBook: null, openPolicyBook, closePolicyBook: vi.fn() }),
}))

import StartMatchPage from '../pages/StartMatchPage'
import { createMatch, joinMatch, startMatch } from '@/api/matches'
import { getStoryDetail } from '@/api/stories'

function GameProbe() {
  const navigate = useNavigate()
  return <div>game-page<button onClick={() => navigate(-1)}>browser-back</button></div>
}

/** `/` then the start page (as Play leaves the history), or a direct load of the start page alone. */
async function renderPage({ state = { story: STORY }, fromHome = true, wrap = x => x } = {}) {
  const entries = fromHome ? ['/', { pathname: '/start-match/s1', state }] : [{ pathname: '/start-match/s1', state }]
  const utils = render(wrap(
    <MemoryRouter initialEntries={entries} initialIndex={entries.length - 1}>
      <Routes>
        <Route path="/start-match/:storyId" element={<StartMatchPage />} />
        <Route path="/" element={<div>home-page</div>} />
        <Route path="/play/:storyId" element={<GameProbe />} />
      </Routes>
    </MemoryRouter>,
  ))
  await act(async () => {})
  return utils
}

const list = () => [...document.querySelectorAll('.start-match-cards > .selection-list > .pg-card')]
const lockOf = card => card.querySelector('.gc-footer__cards-buttons')
const startButton = () => screen.queryByTestId('match-start-action')
const storyCard = () => document.querySelector('.start-match-story')
const phaseCard = p => document.querySelector(`.start-match-phase--${p}`)
const phaseLabel = p => lockOf(phaseCard(p)).textContent
const run = ms => act(async () => { await vi.advanceTimersByTimeAsync(ms) })

describe('StartMatchPage v1.16.0 — the single start page', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    ts.behavior = 'success'
    ts.mounts = 0
    getStoryDetail.mockResolvedValue(DETAIL)
    createMatch.mockResolvedValue({ uuid: 'm1', status: 'CREATED' })
    joinMatch.mockResolvedValue({ uuid: 'c1' })
    startMatch.mockResolvedValue({ status: 'RUNNING' })
    vi.stubEnv('VITE_MATCH_START_DELAY', '3')
    vi.useFakeTimers()
    Element.prototype.scrollIntoView = vi.fn()
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllEnvs()
    delete Element.prototype.scrollIntoView
    setMobileTurnBusy(false)
  })

  it('a direct load (no router state) loads the story detail itself: no redirect, the seven cards', async () => {
    await renderPage({ state: undefined, fromHome: false })
    expect(getStoryDetail).toHaveBeenCalledWith('s1', 'en')
    expect(screen.queryByText('home-page')).toBeNull()
    expect(list()).toHaveLength(7)
    expect(within(storyCard()).getByRole('heading', { name: 'The Lost Crown' })).toBeInTheDocument()
  })

  it('a redirect (its state has no story, e.g. an old /story link or the game\'s guard) loads like a direct load', async () => {
    await renderPage({ state: { redirected: true }, fromHome: false })
    expect(getStoryDetail).toHaveBeenCalledWith('s1', 'en')
    expect(list()).toHaveLength(7)
  })

  it('one tree, one widget: the antibot lives in the story card\'s text, hidden once passed; Start offered', async () => {
    await renderPage()
    expect(screen.getAllByTestId('turnstile-mock')).toHaveLength(1)
    const holder = document.querySelector('.start-match-antibot')
    expect(holder).toHaveAttribute('hidden')
    expect(holder.closest('.book-page-desc')).not.toBeNull()
    expect(storyCard().contains(holder)).toBe(true)
    expect(startButton()).toHaveTextContent('book.start')
    expect(document.querySelector('.start-match-footer')).toBeNull()
    expect(createMatch).not.toHaveBeenCalled()
  })

  it('while the antibot checks, Start is not there and all seven cards are locked "Checking", no button', async () => {
    ts.behavior = 'pending'
    await renderPage()
    expect(startButton()).toBeNull()
    expect(list()).toHaveLength(7)
    list().forEach(card => {
      expect(lockOf(card)).toHaveTextContent('startMatch.phaseChecking')
      expect(within(card).queryAllByRole('button')).toHaveLength(0)
    })
    expect(storyCard()).toHaveTextContent('antibot.verifying')
  })

  it('antibot error: Start locked "Locked"; the retry in the left card re-runs the check, then Start', async () => {
    ts.behavior = 'bot'
    await renderPage()
    expect(startButton()).toBeNull()
    expect(lockOf(list()[6]).textContent).toBe('book.locked')
    expect(lockOf(list()[6]).getAttribute('data-tip')).toBe('antibot.error')
    ts.behavior = 'success'
    await act(async () => { fireEvent.click(within(storyCard()).getByTestId('antibot-retry')) })
    expect(ts.mounts).toBe(2)
    expect(startButton()).not.toBeNull()
  })

  it('Start is locked until the terms are accepted again', async () => {
    await renderPage()
    fireEvent.click(screen.getByTestId('terms-select'))
    expect(startButton()).toBeNull()
    expect(lockOf(list()[6]).getAttribute('data-tip')).toBe('startMatch.acceptTermsFirst')
    fireEvent.click(screen.getByTestId('terms-select'))
    expect(startButton()).not.toBeNull()
  })

  it('the stats card: icon and value badges (no label); its (i) opens the full attributes page on the left', async () => {
    await renderPage()
    const stats = list()[6]
    expect(stats.querySelectorAll('.bonus-badge-little-version').length).toBeGreaterThan(0)
    expect(stats.querySelector('.bonus-badge > span')).toBeNull()
    fireEvent.click(within(stats).getByRole('button', { name: 'card.info' }))
    expect(storyCard()).toHaveAttribute('hidden')
    expect(screen.getAllByText('book.characterAttributesTitle').length).toBeGreaterThan(0)
    // the widget is still there, under the preview
    expect(storyCard().querySelector('[data-testid="turnstile-mock"]')).not.toBeNull()
  })

  it('the story card\'s Back goes Home before Start, and is gone from Start on', async () => {
    await renderPage()
    expect(within(storyCard()).getByTestId('page-back')).toBeInTheDocument()
    fireEvent.click(startButton())
    expect(within(storyCard()).queryByTestId('page-back')).toBeNull()
  })

  it('Back goes Home', async () => {
    await renderPage()
    fireEvent.click(within(storyCard()).getByTestId('page-back'))
    expect(screen.getByText('home-page')).toBeInTheDocument()
  })

  it('after Start: the seven locked "Starting" with a spinner (same nodes), the three phases appended', async () => {
    await renderPage()
    const before = list()
    await act(async () => { fireEvent.click(startButton()) })
    const after = list()
    expect(after).toHaveLength(10)
    after.slice(0, 7).forEach((card, i) => {
      expect(card).toBe(before[i])
      expect(lockOf(card).textContent).toBe('startMatch.phaseStarting')
      expect(lockOf(card).querySelector('.fa-spinner')).not.toBeNull()
      expect(card.querySelector('button')).toBeNull()
    })
    expect(phaseLabel('creating')).toBe('startMatch.phaseInProgress (3)')
    expect(phaseLabel('joining')).toBe('startMatch.phasePending')
    expect(phaseLabel('running')).toBe('startMatch.phasePending')
    expect(document.querySelector('.start-match-cards > .selection-list.pg-dealt .pg-card--phase')).not.toBeNull()
  })

  it('creates, joins and starts with the loadout and the fresh token, then the game replaces this page (Back: Home)', async () => {
    await renderPage()
    fireEvent.click(startButton())
    await run(11000)
    const [payload, token] = createMatch.mock.calls[0]
    expect(payload).toMatchObject({ storyUuid: 's1', difficultyUuid: 'df1', classUuid: 'cl1', characterTemplateUuid: 'ch1',
      traitUuids: ['tr1'], singlePlayer: 1, turnstileToken: 'test-token', name: 'The Lost Crown' })
    expect(token).toBe('tok-1')
    expect(joinMatch).toHaveBeenCalledWith('m1', { characterTemplateUuid: 'ch1', classUuid: 'cl1', traitUuids: ['tr1'] }, 'tok-1')
    expect(startMatch).toHaveBeenCalledWith('m1', 'tok-1')
    expect(phaseLabel('creating')).toBe('startMatch.phaseComplete')
    expect(phaseLabel('joining')).toBe('startMatch.phaseComplete')
    expect(phaseLabel('running')).toBe('startMatch.phaseInProgress (1)')
    await run(1000)
    expect(screen.getByText('game-page')).toBeInTheDocument()
    fireEvent.click(screen.getByText('browser-back'))
    expect(screen.getByText('home-page')).toBeInTheDocument()
  })

  it('a failed join: ⚠ "Failed" with Retry on its card, the error on the left, the seven locked; Retry joins again', async () => {
    joinMatch.mockRejectedValueOnce(apiError('BOOM', 500))
    await renderPage()
    fireEvent.click(startButton())
    await run(6000)
    expect(phaseLabel('creating')).toBe('startMatch.phaseComplete')
    expect(phaseLabel('joining')).toBe('startMatch.phaseFailed')
    expect(lockOf(phaseCard('joining')).querySelector('.fa-exclamation-triangle')).not.toBeNull()
    expect(lockOf(list()[0]).querySelector('.fa-lock')).not.toBeNull()
    expect(within(storyCard()).getByTestId('match-error')).toHaveTextContent('BOOM')
    const retry = within(phaseCard('joining')).getByTestId('match-retry')
    expect(retry).toHaveTextContent('startMatch.retry')
    await act(async () => { fireEvent.click(retry) })
    await run(6000)
    expect(createMatch).toHaveBeenCalledTimes(1)
    expect(joinMatch).toHaveBeenCalledTimes(2)
    expect(ts.mounts).toBe(1)
    expect(screen.getByText('game-page')).toBeInTheDocument()
  })

  it('a failed create: Retry re-checks the antibot (a new widget) and creates again with a new token', async () => {
    createMatch.mockRejectedValueOnce(new Error('STORY_HAS_NO_LOCATIONS'))
    await renderPage()
    fireEvent.click(startButton())
    await run(3000)
    expect(within(storyCard()).getByTestId('match-error')).toHaveTextContent('STORY_HAS_NO_LOCATIONS')
    await act(async () => { fireEvent.click(screen.getByTestId('match-retry')) })
    expect(ts.mounts).toBe(2)
    await run(3000)
    expect(createMatch).toHaveBeenCalledTimes(2)
    expect(document.querySelector('.pg-card--phase-failed')).toBeNull()
  })

  it('the active phase card scrolls into view: smooth, nearest', async () => {
    await renderPage()
    await act(async () => { fireEvent.click(startButton()) })
    expect(Element.prototype.scrollIntoView).toHaveBeenCalledWith({ block: 'nearest', behavior: 'smooth' })
    expect(Element.prototype.scrollIntoView.mock.contexts[0]).toBe(phaseCard('creating'))
  })

  it('reduced motion scrolls at once (auto); a running phone turn skips the scroll', async () => {
    await renderPage({ wrap: tree => <AnimationProvider env={{}} reducedMotion>{tree}</AnimationProvider> })
    await act(async () => { fireEvent.click(startButton()) })
    expect(Element.prototype.scrollIntoView).toHaveBeenCalledWith({ block: 'nearest', behavior: 'auto' })
    Element.prototype.scrollIntoView.mockClear()
    setMobileTurnBusy(true)
    await run(6000)
    expect(phaseLabel('joining')).toMatch('startMatch.phaseInProgress')
    expect(Element.prototype.scrollIntoView).not.toHaveBeenCalled()
  })

  it('the terms (i) opens the Terms book', async () => {
    await renderPage()
    fireEvent.click(within(list()[5]).getByRole('button', { name: 'card.info' }))
    expect(openPolicyBook).toHaveBeenCalledWith('terms')
  })
})
