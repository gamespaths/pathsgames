import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, act, within } from '@testing-library/react'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import { DETAIL, STORY, apiError } from './fixtures/startMatch'

// v1.16.0 — the single start-match page with a dumb Card and Book: the seven cards, the Start states, the antibot
// in the left card, the Back arrow, then the phase cards with their retry (the antibot gate is driven by hand).

vi.mock('@/i18n/context', () => ({
  useTranslation: () => ({ t: (k) => k, lang: 'en', setLang: vi.fn() }),
}))
vi.mock('@/features/guest-user/GuestUserContext', () => ({
  useGuestUser: () => ({ user: { userUuid: 'u1', accessToken: 'tok' } }),
}))
vi.mock('@/api/matches', () => ({ createMatch: vi.fn(), joinMatch: vi.fn(), startMatch: vi.fn() }))
vi.mock('@/api/stories', () => ({ getStoryDetail: vi.fn() }))
const openPolicyBook = vi.fn()
vi.mock('@/context/PolicyBookContext', () => ({
  usePolicyBook: () => ({ policyBook: null, openPolicyBook, closePolicyBook: vi.fn() }),
}))
const gate = vi.hoisted(() => ({ value: null }))
vi.mock('@/hooks/useAntibot', async (orig) => ({ ...(await orig()), default: () => gate.value }))
vi.mock('@/components/ui/TurnstileWidget', () => ({ default: () => <div data-testid="turnstile" /> }))
vi.mock('@/components/book/Book', () => ({
  default: ({ left, right, pageKey, direction }) => (
    <div data-testid="book" data-key={pageKey} data-direction={direction ?? 'none'}>
      <div data-testid="left">{left}</div><div data-testid="right">{right}</div>
    </div>
  ),
}))
vi.mock('@/features/start-book/OptionPicker', async importOriginal => ({
  ...(await importOriginal()),
  default: ({ type, options, onSelect }) => (
    <div data-testid={`picker-${type}`}>{options.map(o => <button key={o.uuid} onClick={() => onSelect(o)}>pick:{o.name}</button>)}</div>
  ),
}))
// The dumb Card: `variant="page"` is a reading page, every other one a list card whose handlers become buttons.
vi.mock('@/components/layout/Card', () => ({
  default: ({ variant, entityType, card, onPreview, onSelect, selectLabel, onAction, actionLabel, locked, lockedIcon,
    lockedReason, lockInfo, statistics, bonusBadgeListLittleIntoImage, onClose, afterDescription, extraContent,
    actionsList, additionalCardClasses, testId }) => variant === 'page' ? (
    <div data-testid="page-card" data-type={entityType ?? ''}>
      <span>{card?.title}</span>
      {onClose && <button data-testid="page-back" onClick={onClose}>back</button>}
      {afterDescription}{extraContent}
    </div>
  ) : (
    <div data-testid={`cc-${entityType}`} data-locked={String(!!locked)} data-lock-icon={locked ? lockedIcon ?? '' : ''}
      data-lock-reason={lockedReason ?? ''} data-lock-info={lockInfo?.label ?? ''} className={additionalCardClasses ?? ''}
      data-little={String(!!bonusBadgeListLittleIntoImage)} data-test-base={testId ?? ''}
      data-stats={(statistics ?? []).map(i => `${i.key}=${i.value}`).join(',')}>
      <span>{card?.title ?? card?.name}</span>
      {onPreview && <button data-testid={`preview-${entityType}`} onClick={onPreview}>i</button>}
      {onSelect && <button data-testid={`select-${entityType}`} onClick={onSelect}>{selectLabel}</button>}
      {onAction && <button data-testid={`action-${entityType}`} onClick={onAction}>{actionLabel}</button>}
      {(actionsList ?? []).map(a => <button key={a.label} data-testid={a.testId} onClick={a.onAction}>{a.label}</button>)}
    </div>
  ),
}))

import StartMatchFlow from '../features/start-match/StartMatchFlow'
import { createMatch, joinMatch, startMatch } from '@/api/matches'
import { getStoryDetail } from '@/api/stories'

function makeGate(phase = 'ready') {
  return { phase, token: 'tok-cf', attempt: 0, retry: vi.fn(), onSuccess: vi.fn(), onError: vi.fn(), onExpire: vi.fn() }
}

const page = () => <MemoryRouter initialEntries={['/start-match/s1']}>
  <Routes>
    <Route path="/start-match/:storyId" element={<StartMatchFlow storyId="s1" story={STORY} />} />
    <Route path="/" element={<div>home-page</div>} />
    <Route path="/play/:storyId" element={<div>game-page</div>} />
  </Routes>
</MemoryRouter>

async function renderFlow() {
  const utils = render(page())
  await act(async () => {})
  return utils
}

const listCards = () => [...document.querySelectorAll('[data-testid="right"] [data-testid^="cc-"]')]
const order = () => listCards().map(el => el.dataset.testid)
const statsCard = () => screen.getByTestId('cc-bonuses')
const storyBlock = () => document.querySelector('.start-match-story')
const run = ms => act(async () => { await vi.advanceTimersByTimeAsync(ms) })

describe('StartMatchFlow v1.16.0 — the seven cards', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    gate.value = makeGate()
    getStoryDetail.mockResolvedValue(DETAIL)
  })
  afterEach(() => { delete window.matchMedia })

  it('in order: class, character, trait, difficulty, player, terms, the "Character" stats card (story, game type and bonuses1 gone)', async () => {
    await renderFlow()
    expect(order()).toEqual(['cc-class', 'cc-character', 'cc-trait', 'cc-difficulty', 'cc-login', 'cc-terms', 'cc-bonuses'])
    expect(screen.queryByTestId('cc-story')).toBeNull()
    expect(screen.queryByTestId('cc-gameType')).toBeNull()
    expect(listCards().slice(0, 4).map(el => el.querySelector('span').textContent)).toEqual(['Mage', 'Ranger', 'Brave', 'Normal'])
  })

  it('the stats card: every attribute, no trait cost, bigger icon-and-value badges, its (i) opens the full attributes page', async () => {
    await renderFlow()
    expect(statsCard()).toHaveTextContent('book.stats.title')
    expect(statsCard().dataset.stats).toBe('life=10,weight=4')
    expect(statsCard()).toHaveClass('pg-card--loadout-stats')
    expect(statsCard().dataset.little).toBe('true')
    expect(statsCard().dataset.testBase).toBe('match-start')
    fireEvent.click(screen.getByTestId('preview-bonuses'))
    const preview = screen.getAllByTestId('page-card').at(-1)
    expect(preview).toHaveTextContent('book.characterAttributesTitle')
    expect(preview.dataset.type).toBe('bonuses')
  })

  it('Start: offered once the check passed and the terms are accepted; locked without terms', async () => {
    await renderFlow()
    expect(screen.getByTestId('action-bonuses')).toHaveTextContent('book.start')
    expect(statsCard().dataset.locked).toBe('false')
    fireEvent.click(screen.getByTestId('select-terms'))
    expect(screen.getByTestId('select-terms')).toHaveTextContent('book.accept')
    expect(screen.queryByTestId('action-bonuses')).toBeNull()
    expect(statsCard().dataset.locked).toBe('true')
    expect(statsCard().dataset).toMatchObject({ lockReason: 'startMatch.acceptTermsFirst', lockInfo: 'book.locked' })
    fireEvent.click(screen.getByTestId('select-terms'))
    expect(screen.getByTestId('action-bonuses')).toBeInTheDocument()
  })

  it('while the antibot checks every card is locked "Checking" (no button at all); the left card says it', async () => {
    gate.value = makeGate('checking')
    await renderFlow()
    expect(listCards()).toHaveLength(7)
    listCards().forEach(card => {
      expect(card.dataset).toMatchObject({ locked: 'true', lockIcon: 'fas fa-spinner fa-spin',
        lockInfo: 'startMatch.phaseChecking' })
      expect(card.querySelector('button')).toBeNull()
    })
    // Back to the Home stays: leaving never clashes with the widget.
    expect(within(storyBlock()).getByTestId('page-back')).toBeInTheDocument()
    const note = within(storyBlock()).getByTestId('start-match-note')
    expect(note).toHaveTextContent('antibot.verifying')
    expect(note.querySelector('.start-match-antibot')).not.toHaveAttribute('hidden')
  })

  it('antibot error: Start locked "Locked"; the error and its retry in the left card text', async () => {
    gate.value = makeGate('error')
    await renderFlow()
    expect(statsCard().dataset.locked).toBe('true')
    expect(statsCard().dataset.lockInfo).toBe('book.locked')
    expect(statsCard().dataset.lockReason).toBe('antibot.error')
    const note = within(storyBlock()).getByTestId('start-match-note')
    expect(note).toHaveTextContent('antibot.error')
    fireEvent.click(within(note).getByTestId('antibot-retry'))
    expect(gate.value.retry).toHaveBeenCalledOnce()
  })

  it('the widget stays mounted (hidden once passed) in the story card, also under a preview', async () => {
    await renderFlow()
    expect(screen.getAllByTestId('turnstile')).toHaveLength(1)
    expect(document.querySelector('.start-match-antibot')).toHaveAttribute('hidden')
    fireEvent.click(screen.getByTestId('preview-bonuses'))
    expect(storyBlock()).toHaveAttribute('hidden')
    expect(storyBlock().contains(screen.getByTestId('turnstile'))).toBe(true)
    fireEvent.click(screen.getAllByTestId('page-back').at(-1))
    expect(storyBlock()).not.toHaveAttribute('hidden')
  })

  it('terms: the toggle and its (i) to the Terms book; the locked guest (Google off) opens its page', async () => {
    await renderFlow()
    fireEvent.click(screen.getByTestId('preview-terms'))
    expect(openPolicyBook).toHaveBeenCalledWith('terms')
    expect(screen.getByTestId('cc-login').dataset.lockInfo).toBe('book.guestLock')
    fireEvent.click(screen.getByTestId('preview-login'))
    expect(screen.getAllByTestId('page-card').at(-1)).toHaveTextContent('book.guest')
  })

  it('the Back arrow of the story card goes Home in the confirm phase', async () => {
    await renderFlow()
    fireEvent.click(within(storyBlock()).getByTestId('page-back'))
    expect(screen.getByText('home-page')).toBeInTheDocument()
  })

  it('an (i) fades in and out on the left; on phones the screen goes back to the very top', async () => {
    window.matchMedia = vi.fn(() => ({ matches: true }))
    const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
    const raf = vi.spyOn(window, 'requestAnimationFrame').mockImplementation(cb => { cb(); return 0 })
    try {
      await renderFlow()
      const book = () => screen.getByTestId('book')
      fireEvent.click(screen.getByTestId('preview-bonuses'))
      expect(book().dataset).toMatchObject({ key: '1', direction: 'fade' })
      expect(scrollTo).toHaveBeenCalledWith({ top: 0, behavior: 'instant' })
      fireEvent.click(screen.getAllByTestId('page-back').at(-1))
      expect(book().dataset).toMatchObject({ key: '2', direction: 'fade' })
    } finally {
      scrollTo.mockRestore()
      raf.mockRestore()
    }
  })
})

// v1.16.0 — the antibot lives in the story card: Start, a check run again or a failed check bring it back on the left.
describe('StartMatchFlow v1.16.0 — the story card back for the antibot', () => {
  const book = () => screen.getByTestId('book')
  const right = () => screen.getByTestId('right')
  const leftPages = () => within(screen.getByTestId('left')).getAllByTestId('page-card')
  const setGate = (rerender, phase) => { gate.value = makeGate(phase); rerender(page()) }

  beforeEach(() => {
    vi.clearAllMocks()
    gate.value = makeGate()
    getStoryDetail.mockResolvedValue(DETAIL)
    createMatch.mockResolvedValue({ uuid: 'm1' })
    vi.stubEnv('VITE_MATCH_START_DELAY', '3')
    Element.prototype.scrollIntoView = vi.fn()
  })
  afterEach(() => {
    vi.unstubAllEnvs()
    delete Element.prototype.scrollIntoView
  })

  it('Start with the attributes page open: the page closes (fade), the story card and its note show, the phases follow', async () => {
    await renderFlow()
    fireEvent.click(screen.getByTestId('preview-bonuses'))
    expect(storyBlock()).toHaveAttribute('hidden')
    fireEvent.click(screen.getByTestId('action-bonuses'))
    expect(storyBlock()).not.toHaveAttribute('hidden')
    expect(leftPages()).toHaveLength(1)
    expect(book().dataset).toMatchObject({ key: '2', direction: 'fade' })
    expect(screen.getAllByTestId('cc-phase')).toHaveLength(3)
  })

  it('Start with nothing open: no turn', async () => {
    await renderFlow()
    fireEvent.click(screen.getByTestId('action-bonuses'))
    expect(book().dataset.key).toBe('0')
  })

  it('the check running again with the picker open: the picker closes, the cards show locked "Checking"', async () => {
    getStoryDetail.mockResolvedValue({ ...DETAIL, classes: [...DETAIL.classes,
      { uuid: 'cl2', name: 'Thief', weightMax: 3, card: { title: 'Thief' } }] })
    const { rerender } = await renderFlow()
    fireEvent.click(screen.getByTestId('action-class'))
    expect(screen.getByTestId('picker-class')).toBeInTheDocument()
    setGate(rerender, 'checking')
    expect(screen.queryByTestId('picker-class')).toBeNull()
    expect(statsCard().dataset.lockInfo).toBe('startMatch.phaseChecking')
    expect(storyBlock()).not.toHaveAttribute('hidden')
    expect(book().dataset).toMatchObject({ key: '2', direction: 'fade' })
  })

  it('a failed check with a single option\'s detail open: the detail closes, the error and its retry show', async () => {
    const { rerender } = await renderFlow()
    fireEvent.click(screen.getByTestId('preview-class'))
    expect(within(right()).getByTestId('page-card')).toBeInTheDocument()
    setGate(rerender, 'error')
    expect(within(right()).queryByTestId('page-card')).toBeNull()
    expect(within(storyBlock()).getByTestId('antibot-retry')).toBeInTheDocument()
  })

  it('the check running again with a preview open: the preview closes; nothing open: no turn', async () => {
    const { rerender } = await renderFlow()
    fireEvent.click(screen.getByTestId('preview-bonuses'))
    setGate(rerender, 'checking')
    expect(storyBlock()).not.toHaveAttribute('hidden')
    expect(leftPages()).toHaveLength(1)
    expect(book().dataset.key).toBe('2')
    setGate(rerender, 'ready')
    setGate(rerender, 'error')
    expect(book().dataset.key).toBe('2')
  })

  it('once failed, a preview opened afterwards stays open (only the change of the check closes)', async () => {
    gate.value = makeGate('error')
    await renderFlow()
    fireEvent.click(screen.getByTestId('preview-bonuses'))
    expect(storyBlock()).toHaveAttribute('hidden')
    expect(leftPages()).toHaveLength(2)
  })
})

describe('StartMatchFlow v1.16.0 — after Start', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    gate.value = makeGate()
    getStoryDetail.mockResolvedValue(DETAIL)
    createMatch.mockResolvedValue({ uuid: 'm1' })
    joinMatch.mockResolvedValue({})
    startMatch.mockResolvedValue({})
    vi.stubEnv('VITE_MATCH_START_DELAY', '3')
    vi.useFakeTimers()
    Element.prototype.scrollIntoView = vi.fn()
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllEnvs()
    delete Element.prototype.scrollIntoView
  })

  it('the seven cards stay (same nodes), locked "Starting" with a spinner, no button; the three phases follow; no Back', async () => {
    await renderFlow()
    const before = listCards()
    fireEvent.click(screen.getByTestId('action-bonuses'))
    expect(order()).toEqual(['cc-class', 'cc-character', 'cc-trait', 'cc-difficulty', 'cc-login', 'cc-terms', 'cc-bonuses',
      'cc-phase', 'cc-phase', 'cc-phase'])
    listCards().slice(0, 7).forEach((card, i) => {
      expect(card).toBe(before[i])
      expect(card.dataset).toMatchObject({ locked: 'true', lockInfo: 'startMatch.phaseStarting', lockIcon: 'fas fa-spinner fa-spin' })
      expect(card.querySelector('button')).toBeNull()
    })
    expect(screen.getAllByTestId('cc-phase').map(el => el.textContent))
      .toEqual(['startMatch.phaseTitle.creating', 'startMatch.phaseTitle.joining', 'startMatch.phaseTitle.running'])
    expect(screen.getAllByTestId('cc-phase')[0].className).toContain('start-match-phase--creating')
    expect(within(storyBlock()).queryByTestId('page-back')).toBeNull()
    // Start is no turn: the phases are progress, not pages
    expect(screen.getByTestId('book').dataset.key).toBe('0')
  })

  it('a phase error: the failed card ⚠ "Failed" with Retry (match-retry), the error on the left, the seven with a lock', async () => {
    joinMatch.mockRejectedValueOnce(apiError('BOOM', 500))
    await renderFlow()
    fireEvent.click(screen.getByTestId('action-bonuses'))
    await run(6000)
    const [creating, joining, running] = screen.getAllByTestId('cc-phase')
    expect(creating.dataset.lockInfo).toBe('startMatch.phaseComplete')
    expect(joining.dataset).toMatchObject({ lockInfo: 'startMatch.phaseFailed', lockIcon: 'fas fa-exclamation-triangle',
      lockReason: 'BOOM' })
    expect(running.dataset.lockInfo).toBe('startMatch.phasePending')
    expect(within(joining).getByTestId('match-retry')).toHaveTextContent('startMatch.retry')
    expect(screen.getAllByTestId('match-retry')).toHaveLength(1)
    expect(within(storyBlock()).getByTestId('match-error')).toHaveTextContent('startMatch.errorBOOM')
    expect(listCards()[0].dataset).toMatchObject({ lockIcon: 'fas fa-lock', lockInfo: 'book.locked' })
    expect(document.querySelector('.start-match-footer, .start-match-status')).toBeNull()
  })

  it('retry of joining: no antibot, join again (ALREADY_JOINED is done), then start, then the game', async () => {
    joinMatch.mockRejectedValueOnce(new Error('timeout')).mockRejectedValueOnce(apiError('ALREADY_JOINED'))
    await renderFlow()
    fireEvent.click(screen.getByTestId('action-bonuses'))
    await run(6000)
    await act(async () => { fireEvent.click(screen.getByTestId('match-retry')) })
    expect(gate.value.retry).not.toHaveBeenCalled()
    expect(screen.queryByTestId('match-error')).toBeNull()
    expect(screen.getAllByTestId('cc-phase')[1].dataset.lockInfo).toMatch(/startMatch.phaseInProgress/)
    await run(6000)
    expect(createMatch).toHaveBeenCalledTimes(1)
    expect(joinMatch).toHaveBeenCalledTimes(2)
    expect(joinMatch.mock.calls[1][0]).toBe('m1')
    expect(startMatch).toHaveBeenCalledWith('m1', 'tok')
    expect(screen.getByText('game-page')).toBeInTheDocument()
  })

  it('retry of running: start again (MATCH_NOT_STARTABLE is done), no new create or join', async () => {
    startMatch.mockRejectedValueOnce(new Error('timeout')).mockRejectedValueOnce(apiError('MATCH_NOT_STARTABLE'))
    await renderFlow()
    fireEvent.click(screen.getByTestId('action-bonuses'))
    await run(9000)
    expect(screen.getAllByTestId('cc-phase')[2].dataset.lockInfo).toBe('startMatch.phaseFailed')
    await act(async () => { fireEvent.click(screen.getByTestId('match-retry')) })
    await run(3000)
    expect(createMatch).toHaveBeenCalledTimes(1)
    expect(joinMatch).toHaveBeenCalledTimes(1)
    expect(startMatch).toHaveBeenCalledTimes(2)
    expect(screen.getByText('game-page')).toBeInTheDocument()
  })

  it('retry of creating: a fresh antibot first, then from scratch with the new token', async () => {
    createMatch.mockRejectedValueOnce(apiError('TURNSTILE_VALIDATION_FAILED', 400))
    const { rerender } = await renderFlow()
    fireEvent.click(screen.getByTestId('action-bonuses'))
    await run(3000)
    expect(screen.getAllByTestId('cc-phase')[0].dataset.lockInfo).toBe('startMatch.phaseFailed')
    gate.value.retry = vi.fn(() => { gate.value = { ...gate.value, phase: 'checking' } })
    await act(async () => { fireEvent.click(screen.getByTestId('match-retry')) })
    expect(gate.value.retry).toHaveBeenCalledOnce()
    // waiting for the new check: the creating card spins, the seven too
    expect(screen.getAllByTestId('cc-phase')[0].dataset.lockInfo).toBe('startMatch.phaseInProgress')
    expect(listCards()[0].dataset.lockIcon).toBe('fas fa-spinner fa-spin')
    await run(5000)
    expect(createMatch).toHaveBeenCalledTimes(1)
    gate.value = { ...makeGate('ready'), token: 'tok-new' }
    rerender(page())
    await run(3000)
    expect(createMatch).toHaveBeenCalledTimes(2)
    expect(createMatch.mock.calls[1][0].turnstileToken).toBe('tok-new')
  })

  it('a second match on the story is said in words on the left', async () => {
    createMatch.mockRejectedValueOnce(apiError('ACTIVE_MATCH_ALREADY_EXISTS'))
    await renderFlow()
    fireEvent.click(screen.getByTestId('action-bonuses'))
    await run(3000)
    expect(screen.getByTestId('match-error')).toHaveTextContent('startMatch.errorActiveMatch')
  })

  it('the active phase card scrolls into view (nearest, smooth), each time the phase moves on', async () => {
    await renderFlow()
    fireEvent.click(screen.getByTestId('action-bonuses'))
    const calls = Element.prototype.scrollIntoView.mock
    expect(calls.contexts[0]).toHaveClass('start-match-phase--creating')
    expect(calls.calls[0][0]).toEqual({ block: 'nearest', behavior: 'smooth' })
    await run(3000)
    expect(calls.calls).toHaveLength(1)
    await run(3000)
    expect(calls.contexts.at(-1)).toHaveClass('start-match-phase--joining')
  })
})
