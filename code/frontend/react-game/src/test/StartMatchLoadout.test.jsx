import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, act, within } from '@testing-library/react'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import { DETAIL, DETAIL_IT, STORY } from './fixtures/startMatch'

// v1.16.0 — the loadout part of the single start page (was StartBook, /story/:id): the detail load, the picker
// and its previews, the single-option detail, the class re-validation, the budgets and a language change.

const i18n = vi.hoisted(() => ({ lang: 'en' }))
vi.mock('../i18n/context', () => ({
  useTranslation: () => ({ t: (k) => k, lang: i18n.lang, setLang: vi.fn() }),
}))
vi.mock('@/features/guest-user/GuestUserContext', () => ({
  useGuestUser: () => ({ user: { userUuid: 'u1', accessToken: 'tok' } }),
}))
vi.mock('@/api/matches', () => ({ createMatch: vi.fn(), joinMatch: vi.fn(), startMatch: vi.fn() }))
vi.mock('../api/stories', () => ({ getStoryDetail: vi.fn() }))
vi.mock('@/context/PolicyBookContext', () => ({
  usePolicyBook: () => ({ policyBook: null, openPolicyBook: vi.fn(), closePolicyBook: vi.fn() }),
}))
vi.mock('@/hooks/useAntibot', async (orig) => ({
  ...(await orig()),
  default: () => ({ phase: 'ready', token: 'tok-cf', attempt: 0, retry: vi.fn() }),
}))
vi.mock('@/components/ui/TurnstileWidget', () => ({ default: () => <div data-testid="turnstile" /> }))
vi.mock('../components/book/Book', () => ({
  default: ({ left, right, pageKey, direction }) => (
    <div data-testid="book" data-key={pageKey} data-direction={direction ?? 'none'}>
      <div data-testid="left">{left}</div><div data-testid="right">{right}</div>
    </div>
  ),
}))
vi.mock('../components/layout/Card', () => ({
  default: ({ variant, card, loading, onClose, onAction, actionLabel, statItemsToPageContent, entityType,
    onSelect, selectLabel, selected, locked, lockInfo, lockedReason }) => (
    <div data-testid={variant === 'page' ? 'book-page' : `cc-${entityType}`} data-loading={String(!!loading)}
      data-stats={(statItemsToPageContent ?? []).map(i => i.key).join(',')}>
      {card?.title}
      {typeof card?.description === 'string' && <span>{card.description}</span>}
      {onClose && <button onClick={onClose}>page-back</button>}
      {onAction && <button data-testid={`action-${entityType}`} onClick={onAction}>{actionLabel}</button>}
      {onSelect && <button data-testid="page-select" data-selected={String(!!selected)} onClick={onSelect}>{selectLabel}</button>}
      {locked && <span data-testid="page-lock" data-tip={lockedReason}>{lockInfo?.label}</span>}
    </div>
  ),
}))
// ConfigView reports the current selection so the re-validation can be asserted.
vi.mock('../features/start-book/ConfigView', () => ({
  default: ({ config, onChangeClick, onInfoClick, lock }) => (
    <div data-testid="config-view" data-locked={String(!!lock)}>
      <span data-testid="sel-class">{config.class?.name ?? 'none'}</span>
      <span data-testid="sel-class-title">{config.class?.card?.title ?? 'none'}</span>
      <span data-testid="sel-character">{config.character?.name ?? 'none'}</span>
      <span data-testid="sel-traits">{(config.traits ?? []).map(t => t.name).join(',') || 'none'}</span>
      <button onClick={() => onChangeClick('class')}>change-class</button>
      <button onClick={() => onChangeClick('character')}>change-character</button>
      <button onClick={() => onChangeClick('trait')}>change-trait</button>
      <button onClick={() => onChangeClick('difficulty')}>change-difficulty</button>
      <button onClick={() => onInfoClick('class')}>info-class</button>
      <button onClick={() => onInfoClick('trait')}>info-trait</button>
    </div>
  ),
}))
vi.mock('../features/start-book/OptionPicker', async importOriginal => ({
  ...(await importOriginal()),
  default: ({ type, options, onSelect, onPreview }) => (
    <div data-testid={`selection-${type}`}>
      {options?.map((o, i) => <button key={i} onClick={() => onSelect(o)}>pick:{o.name}</button>)}
      <button onClick={() => onPreview(options[0], type, 'locked-why', [{ key: 'life' }])}>preview-first</button>
      <button onClick={() => onPreview(null, type)}>preview-none</button>
      {options?.map((o, i) => <button key={`p${i}`} onClick={() => onPreview(o, type, null, [])}>preview:{o.name}</button>)}
    </div>
  ),
}))

import StartMatchFlow from '../features/start-match/StartMatchFlow'
import { getStoryDetail } from '../api/stories'
import { createMatch } from '@/api/matches'

// c1 is the class the warrior template requires; c2 is the one the brave trait forbids.
const CHOICES = {
  ...STORY,
  classes: [
    { uuid: 'c1', id: 1, name: 'Fighter', card: { title: 'Fighter' } },
    { uuid: 'c2', id: 2, name: 'Mage', card: { title: 'Mage' } },
  ],
  characterTemplates: [
    { uuid: 'ch1', id: 11, name: 'Warrior', idClassPermitted: 1, card: { title: 'Warrior' } },
    { uuid: 'ch2', id: 12, name: 'Wanderer', card: { title: 'Wanderer' } },
  ],
  traits: [{ uuid: 't1', id: 21, name: 'Brave', idClassProhibited: 2, costPositive: 1, life: 5, card: { title: 'Brave' } }],
  difficulties: [{ uuid: 'd1', name: 'Easy', traitCostPositiveBudget: 3, card: { title: 'Easy' } },
    { uuid: 'd2', name: 'Hard', traitCostPositiveBudget: 0, card: { title: 'Hard' } }],
}

const tree = (props) => (
  <MemoryRouter initialEntries={['/start-match/s1']}>
    <Routes>
      <Route path="/start-match/:storyId" element={<StartMatchFlow storyId="s1" {...props} />} />
      <Route path="/" element={<div>home-page</div>} />
    </Routes>
  </MemoryRouter>
)
async function wrap(props = { story: STORY }) {
  const utils = render(tree(props))
  await act(async () => {})
  return { ...utils, again: () => utils.rerender(tree(props)) }
}
const book = () => screen.getByTestId('book')
const leftPages = () => within(screen.getByTestId('left')).getAllByTestId('book-page')

describe('StartMatchFlow — the detail load (v1.16.0: the page loads it itself)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    i18n.lang = 'en'
    getStoryDetail.mockResolvedValue(CHOICES)
  })

  it('while the detail loads: the Home\'s story card left, the loading page right', async () => {
    getStoryDetail.mockReturnValue(new Promise(() => {}))
    await wrap()
    const pages = screen.getAllByTestId('book-page')
    expect(pages[0]).toHaveTextContent('The Lost Crown')
    expect(pages[0].dataset.loading).toBe('false')
    expect(pages[1]).toHaveTextContent('game.loadingCard.title')
    expect(pages[1].dataset.loading).toBe('true')
  })

  it('a direct load (no story) asks the detail by its id, the loading page on both sides meanwhile; no redirect', async () => {
    getStoryDetail.mockReturnValue(new Promise(() => {}))
    await wrap({})
    expect(getStoryDetail).toHaveBeenCalledWith('s1', 'en')
    expect(screen.getAllByTestId('book-page').every(p => p.dataset.loading === 'true')).toBe(true)
    expect(screen.queryByText('home-page')).toBeNull()
  })

  it('then the cards; the detail\'s first options are the loadout', async () => {
    await wrap({})
    expect(screen.getByTestId('config-view')).toBeInTheDocument()
    expect(screen.getByTestId('sel-class')).toHaveTextContent('Fighter')
    expect(screen.getByTestId('sel-traits')).toHaveTextContent('Brave')
    expect(book().dataset).toMatchObject({ key: '0', direction: 'none' })
  })

  it('neither a story nor an id: the error page, which goes home', async () => {
    render(<MemoryRouter initialEntries={['/start-match/']}><Routes>
      <Route path="/start-match/" element={<StartMatchFlow />} />
      <Route path="/" element={<div>home-page</div>} /></Routes></MemoryRouter>)
    await act(async () => {})
    expect(screen.getAllByText('errors.storyNotFound').length).toBeGreaterThan(0)
    expect(getStoryDetail).not.toHaveBeenCalled()
    fireEvent.click(screen.getAllByText('page-back').at(-1))
    expect(screen.getByText('home-page')).toBeInTheDocument()
  })

  it('a failing or empty detail of a direct load: the error page, the error picture left, Close goes home', async () => {
    getStoryDetail.mockRejectedValue(new Error('404'))
    await wrap({})
    expect(screen.getAllByText('errors.storyNotFound').length).toBeGreaterThan(0)
    expect(screen.getAllByText('errors.title').length).toBeGreaterThan(0)
    fireEvent.click(screen.getAllByText('page-back').at(-1))
    expect(screen.getByText('home-page')).toBeInTheDocument()
  })

  it('an empty detail without a story is an error too; with the Home\'s story that summary is enough', async () => {
    getStoryDetail.mockResolvedValue(null)
    const first = await wrap({})
    expect(screen.getAllByText('errors.storyNotFound').length).toBeGreaterThan(0)
    first.unmount()
    getStoryDetail.mockRejectedValue(new Error('down'))
    await wrap({ story: { ...STORY, classes: [{ uuid: 'c9', name: 'Bard', card: {} }] } })
    expect(screen.getByTestId('sel-class')).toHaveTextContent('Bard')
  })
})

describe('StartMatchFlow — the picker and the previews', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    i18n.lang = 'en'
    getStoryDetail.mockResolvedValue(CHOICES)
  })
  afterEach(() => { delete window.matchMedia })

  it('"Change" turns forward to the picker, the selected option previewed left; a pick turns back', async () => {
    await wrap()
    fireEvent.click(screen.getByText('change-class'))
    expect(book().dataset).toMatchObject({ key: '1', direction: 'forward' })
    expect(screen.getByTestId('selection-class')).toBeInTheDocument()
    expect(document.querySelector('.start-match-story')).toHaveAttribute('hidden')
    expect(leftPages().at(-1)).toHaveTextContent('Fighter')
    fireEvent.click(screen.getByText('pick:Mage'))
    expect(book().dataset).toMatchObject({ key: '2', direction: 'back' })
    expect(screen.getByTestId('sel-class')).toHaveTextContent('Mage')
    expect(document.querySelector('.start-match-story')).not.toHaveAttribute('hidden')
  })

  it('the preview\'s back arrow closes the picker (back)', async () => {
    await wrap({ story: STORY })
    fireEvent.click(screen.getByText('change-class'))
    fireEvent.click(within(leftPages().at(-1)).getByText('page-back'))
    expect(book().dataset).toMatchObject({ key: '2', direction: 'back' })
    expect(screen.getByTestId('config-view')).toBeInTheDocument()
  })

  it('the story card\'s Back closes an open picker instead of going home', async () => {
    getStoryDetail.mockResolvedValue({ ...CHOICES, traits: [] })
    await wrap()
    fireEvent.click(screen.getByText('change-trait'))
    expect(document.querySelector('.start-match-story')).not.toHaveAttribute('hidden')
    fireEvent.click(within(document.querySelector('.start-match-story')).getByText('page-back'))
    expect(screen.getByTestId('config-view')).toBeInTheDocument()
    expect(screen.queryByText('home-page')).toBeNull()
  })

  it('a picker preview swaps the left page (fade, phones back to the top); none clears it', async () => {
    window.matchMedia = vi.fn(() => ({ matches: true }))
    const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
    const raf = vi.spyOn(window, 'requestAnimationFrame').mockImplementation(cb => { cb(); return 0 })
    try {
      await wrap()
      fireEvent.click(screen.getByText('change-class'))
      fireEvent.click(screen.getByText('preview-first'))
      expect(book().dataset).toMatchObject({ key: '2', direction: 'fade' })
      expect(leftPages().at(-1).dataset.stats).toBe('life')
      expect(scrollTo).toHaveBeenCalledWith({ top: 0, behavior: 'instant' })
      fireEvent.click(screen.getByText('preview-none'))
      expect(document.querySelector('.start-match-story')).not.toHaveAttribute('hidden')
      expect(screen.getByTestId('selection-class')).toBeInTheDocument()
    } finally {
      scrollTo.mockRestore()
      raf.mockRestore()
    }
  })

  it('the trait picker previews the first selected trait, its cost ahead of its stats; traits toggle, the list stays', async () => {
    await wrap()
    fireEvent.click(screen.getByText('change-trait'))
    expect(leftPages().at(-1)).toHaveTextContent('Brave')
    expect(leftPages().at(-1).dataset.stats).toBe('costPositive,life')
    fireEvent.click(screen.getByText('pick:Brave'))
    expect(screen.getByTestId('selection-trait')).toBeInTheDocument()
    expect(book().dataset.key).toBe('1')
    fireEvent.click(within(leftPages().at(-1)).getByText('page-back'))
    expect(screen.getByTestId('sel-traits')).toHaveTextContent('none')
  })

  it('a single option\'s (i): its detail fades in on the right page, its back fades out; nothing selected: nothing', async () => {
    await wrap()
    fireEvent.click(screen.getByText('info-class'))
    expect(book().dataset).toMatchObject({ key: '1', direction: 'fade' })
    expect(screen.queryByTestId('config-view')).toBeNull()
    const detail = within(screen.getByTestId('right')).getByTestId('book-page')
    expect(detail).toHaveTextContent('Fighter')
    expect(detail.closest('.card-preview-overlay')).not.toBeNull()
    // the story card's Back closes the detail too
    fireEvent.click(within(document.querySelector('.start-match-story')).getByText('page-back'))
    expect(book().dataset).toMatchObject({ key: '2', direction: 'fade' })
    expect(screen.getByTestId('config-view')).toBeInTheDocument()
  })

  it('the (i) of a type with nothing selected leaves the cards in place', async () => {
    getStoryDetail.mockResolvedValue({ ...CHOICES, traits: [] })
    await wrap()
    fireEvent.click(screen.getByText('info-trait'))
    expect(screen.getByTestId('config-view')).toBeInTheDocument()
    expect(book().dataset.key).toBe('0')
  })

  it('class re-validation and difficulty budgets apply through the picker (loadoutConfig)', async () => {
    await wrap()
    fireEvent.click(screen.getByText('change-class'))
    fireEvent.click(screen.getByText('pick:Mage'))
    expect(screen.getByTestId('sel-character')).toHaveTextContent('Wanderer')
    expect(screen.getByTestId('sel-traits')).toHaveTextContent('none')
    fireEvent.click(screen.getByText('change-class'))
    fireEvent.click(screen.getByText('pick:Fighter'))
    fireEvent.click(screen.getByText('change-trait'))
    fireEvent.click(screen.getByText('pick:Brave'))
    fireEvent.click(within(leftPages().at(-1)).getByText('page-back'))
    expect(screen.getByTestId('sel-traits')).toHaveTextContent('Brave')
    fireEvent.click(screen.getByText('change-difficulty'))
    fireEvent.click(screen.getByText('pick:Hard'))
    expect(screen.getByTestId('sel-traits')).toHaveTextContent('none')
  })

  // v1.16.0 — the picker's (i) on the left page: "Select" on a free option, nothing on the chosen one, a lock with its reason.
  it('a not chosen option previewed left offers "Select", which picks it and turns back; the chosen one offers nothing', async () => {
    await wrap()
    fireEvent.click(screen.getByText('change-class'))
    // the option chosen now (opened by "Change"): no button
    expect(screen.queryByTestId('page-select')).toBeNull()
    fireEvent.click(screen.getByText('preview:Mage'))
    const select = within(leftPages().at(-1)).getByTestId('page-select')
    expect(select).toHaveTextContent('book.select')
    expect(screen.queryByTestId('page-lock')).toBeNull()
    fireEvent.click(select)
    expect(screen.getByTestId('sel-class')).toHaveTextContent('Mage')
    expect(screen.getByTestId('config-view')).toBeInTheDocument()
    expect(book().dataset.direction).toBe('back')
  })

  it('a locked option previewed left shows the lock with its reason, no "Select"', async () => {
    await wrap()
    fireEvent.click(screen.getByText('change-class'))
    fireEvent.click(screen.getByText('pick:Mage'))
    fireEvent.click(screen.getByText('change-character'))
    fireEvent.click(screen.getByText('preview:Warrior'))
    const lock = within(leftPages().at(-1)).getByTestId('page-lock')
    expect(lock).toHaveTextContent('book.notAllowedRequires')
    expect(lock).toHaveAttribute('data-tip', 'book.notAllowedRequires')
    expect(screen.queryByTestId('page-select')).toBeNull()
    // the free one picks
    fireEvent.click(screen.getByText('preview:Wanderer'))
    expect(screen.queryByTestId('page-select')).toBeNull() // already the chosen one
  })

  it('traits: "Remove" on a chosen one, "Select" once removed, the left card and the list stay; over the budget a lock', async () => {
    await wrap()
    fireEvent.click(screen.getByText('change-trait'))
    const remove = within(leftPages().at(-1)).getByTestId('page-select')
    expect(remove).toHaveTextContent('book.remove')
    expect(remove).toHaveAttribute('data-selected', 'true')
    fireEvent.click(remove)
    expect(screen.getByTestId('selection-trait')).toBeInTheDocument()
    expect(leftPages().at(-1)).toHaveTextContent('Brave')
    const add = within(leftPages().at(-1)).getByTestId('page-select')
    expect(add).toHaveTextContent('book.select')
    expect(add).toHaveAttribute('data-selected', 'false')
    fireEvent.click(add)
    expect(within(leftPages().at(-1)).getByTestId('page-select')).toHaveTextContent('book.remove')
    fireEvent.click(within(leftPages().at(-1)).getByText('page-back'))
    expect(screen.getByTestId('sel-traits')).toHaveTextContent('Brave')
    // Hard has no budget for a positive cost: Brave is dropped and locked by the budget
    fireEvent.click(screen.getByText('change-difficulty'))
    fireEvent.click(screen.getByText('pick:Hard'))
    fireEvent.click(screen.getByText('change-trait'))
    fireEvent.click(screen.getByText('preview:Brave'))
    expect(within(leftPages().at(-1)).getByTestId('page-lock')).toHaveTextContent('book.traitBudgetExceeded')
    expect(screen.queryByTestId('page-select')).toBeNull()
  })

  it('other left pages (the attributes page) get no choice button', async () => {
    await wrap()
    fireEvent.click(screen.getByText('change-class'))
    fireEvent.click(screen.getByText('preview-none'))
    expect(screen.queryByTestId('page-select')).toBeNull()
    expect(screen.queryByTestId('page-lock')).toBeNull()
  })

  it('hidden traits are never offered nor preselected', async () => {
    getStoryDetail.mockResolvedValue({ ...CHOICES, traits: [{ uuid: 't0', name: 'Cursed', hideOnStartMatch: true, card: {} },
      CHOICES.traits[0]] })
    await wrap()
    expect(screen.getByTestId('sel-traits').textContent).toBe('Brave')
    fireEvent.click(screen.getByText('change-trait'))
    expect(screen.queryByText('pick:Cursed')).toBeNull()
  })
})

describe('StartMatchFlow — a language change (v1.16.0)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    i18n.lang = 'en'
    getStoryDetail.mockImplementation((uuid, lang) => Promise.resolve(lang === 'it' ? DETAIL_IT : DETAIL))
    createMatch.mockResolvedValue({ uuid: 'm1' })
  })

  it('before Start: the detail again in the new language, the same choices (no reset), no loading page', async () => {
    const { again } = await wrap()
    expect(screen.getByTestId('sel-class-title')).toHaveTextContent('Mage')
    i18n.lang = 'it'
    again()
    expect(screen.getByTestId('config-view')).toBeInTheDocument()
    expect(screen.queryByText('game.loadingCard.title')).toBeNull()
    await act(async () => {})
    expect(getStoryDetail).toHaveBeenLastCalledWith('s1', 'it')
    expect(screen.getByTestId('sel-class-title')).toHaveTextContent('Mago')
    expect(screen.getByTestId('sel-traits')).toHaveTextContent('Brave')
  })

  it('a failing reload keeps what is shown', async () => {
    const { again } = await wrap()
    getStoryDetail.mockRejectedValue(new Error('down'))
    i18n.lang = 'it'
    again()
    await act(async () => {})
    expect(screen.getByTestId('sel-class-title')).toHaveTextContent('Mage')
  })

  it('after Start: no reload, no reset, the phase cards stay', async () => {
    const { again } = await wrap()
    fireEvent.click(screen.getByTestId('action-bonuses'))
    expect(screen.getByTestId('config-view').dataset.locked).toBe('true')
    expect(screen.getAllByTestId('cc-phase')).toHaveLength(3)
    i18n.lang = 'it'
    again()
    await act(async () => {})
    expect(getStoryDetail).toHaveBeenCalledTimes(1)
    expect(screen.getByTestId('sel-class-title')).toHaveTextContent('Mage')
    expect(screen.getAllByTestId('cc-phase')).toHaveLength(3)
  })
})
