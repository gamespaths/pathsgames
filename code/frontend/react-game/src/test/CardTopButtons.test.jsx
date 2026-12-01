import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen, fireEvent, act, waitFor } from '@testing-library/react'

// v1.16.0 (step 16, 6.14) — a big card of the right page repeats its buttons under the title on phones, only with
// something to press; both bars share one in-progress state; the top test ids end in `-top`.

vi.mock('../i18n/context', () => ({
  useTranslation: () => ({ t: (k) => k, lang: 'en', setLang: vi.fn() }),
}))
vi.mock('../components/layout/CardCreditsBar', () => ({ default: () => null }))

import Card from '../components/layout/Card'
import CardButtons, { hasClickableAction } from '../components/layout/CardButtons'
import BookPageLeft from '../components/book/BookPageLeft'
import BookPageRight from '../components/book/BookPageRight'
import { PageSideContext, usePageSide } from '../components/book/PageSide'
import { MOBILE_MQ } from '../features/gameplay/js/mobileView'

/** Phones on (or off), followed live: `flip(matches)` fires the change event. */
function phone(matches = true) {
  const listeners = new Set()
  const state = { matches }
  window.matchMedia = vi.fn(q => ({
    get matches() { return q === MOBILE_MQ && state.matches },
    addEventListener: (_, fn) => listeners.add(fn),
    removeEventListener: (_, fn) => listeners.delete(fn),
  }))
  return { flip: next => { state.matches = next; listeners.forEach(fn => fn({ matches: next })) } }
}

const right = ui => render(<BookPageRight>{ui}</BookPageRight>)
const top = () => document.querySelector('.book-page-buttons--top')
const bars = () => document.querySelectorAll('.book-page-buttons')

afterEach(() => { delete window.matchMedia })

describe('PageSide', () => {
  it('BookPageLeft and BookPageRight say which page a card is on; outside a book: null', () => {
    const Side = () => <span data-testid="side">{String(usePageSide())}</span>
    const { unmount } = render(<><BookPageLeft><Side /></BookPageLeft><BookPageRight><Side /></BookPageRight><Side /></>)
    expect(screen.getAllByTestId('side').map(el => el.textContent)).toEqual(['left', 'right', 'null'])
    unmount()
  })
})

describe('hasClickableAction', () => {
  const second = [{ label: 'Bin', onAction: vi.fn() }]
  it('select, an action (shown or running) or a secondary button; never a lock or an (i) alone', () => {
    expect(hasClickableAction({ onSelect: vi.fn() })).toBe(true)
    expect(hasClickableAction({ onAction: vi.fn() })).toBe(true)
    expect(hasClickableAction({ onAction: vi.fn(), actionOnlyIfPreview: true })).toBe(false)
    expect(hasClickableAction({ onAction: vi.fn(), actionOnlyIfPreview: true, previewOpened: true })).toBe(true)
    expect(hasClickableAction({ onAction: vi.fn(), actionOnlyIfPreview: true, actionStarted: true })).toBe(true)
    expect(hasClickableAction({ locked: true, onAction: vi.fn() })).toBe(false)
    expect(hasClickableAction({ locked: true, actionsList: second })).toBe(true)
    expect(hasClickableAction({ flagInformationCard: true })).toBe(false)
    expect(hasClickableAction({ flagInformationCard: true, actionsList: second })).toBe(true)
    expect(hasClickableAction({ flagInformationCard: true, actionsList: [{ label: 'dead' }] })).toBe(false)
    expect(hasClickableAction({ onPreview: vi.fn(), actionsList: 'nope' })).toBe(false)
  })
})

describe('CardButtons position="top"', () => {
  it('its own class and the `-top` test ids (info, action, select, secondary)', () => {
    const { unmount } = render(<CardButtons isPage position="top" testId="x" onAction={vi.fn()} actionLabel="Go"
      flagInformationCard onPreview={vi.fn()} actionsList={[{ label: 'More', icon: 'fa-plus', onAction: vi.fn(), testId: 'more' }]} />)
    expect(top()).toHaveClass('book-page-buttons')
    expect(screen.getByTestId('x-top-action')).toHaveTextContent('Go')
    expect(screen.getByTestId('x-top-info')).toBeInTheDocument()
    expect(screen.getByTestId('more-top')).toBeInTheDocument()
    unmount()
    render(<CardButtons isPage position="top" testId="x" onSelect={vi.fn()} selectLabel="Pick" />)
    expect(screen.getByTestId('x-top-select')).toHaveTextContent('Pick')
  })

  it('the bottom bar keeps today\'s ids; a secondary button without a test id has none', () => {
    render(<CardButtons isPage testId="x" onAction={vi.fn()} actionLabel="Go" actionsList={[{ label: 'More', onAction: vi.fn() }]} />)
    expect(screen.getByTestId('x-action')).toBeInTheDocument()
    expect(document.querySelector('.book-page-buttons--top')).toBeNull()
    expect(screen.getByText('More').closest('button')).not.toHaveAttribute('data-testid')
  })

  it('a shared state: the spinner comes from the props, the setter is called (no own state)', async () => {
    const setActionStarted = vi.fn()
    const { rerender } = render(<CardButtons isPage onAction={() => Promise.resolve()} actionLabel="Go"
      actionStarted={false} setActionStarted={setActionStarted} />)
    await act(async () => { fireEvent.click(screen.getByText('Go')) })
    expect(setActionStarted.mock.calls.map(c => c[0])).toEqual([true, false])
    // the parent decides: still false here, so the button stays
    expect(screen.getByText('Go')).toBeInTheDocument()
    rerender(<CardButtons isPage onAction={vi.fn()} actionLabel="Go" actionStarted setActionStarted={setActionStarted} />)
    expect(screen.getByText('card.actionInProgress')).toBeInTheDocument()
  })
})

describe('Card — the top bar on phones (6.14)', () => {
  it('a right-page big card with an action: a second bar right after the title, with `-top` ids', () => {
    phone()
    right(<Card variant="page" card={{ title: 'Sleep' }} onAction={vi.fn()} actionLabel="Sleep now" testId="sleep" />)
    expect(bars()).toHaveLength(2)
    expect(top().previousElementSibling).toHaveClass('book-page-title')
    expect(screen.getByTestId('sleep-top-action')).toHaveTextContent('Sleep now')
    expect(screen.getByTestId('sleep-action')).toBeInTheDocument()
  })

  it('select and secondary buttons count; a lock alone or an (i) alone never repeats', () => {
    phone()
    const { unmount } = right(<>
      <Card variant="page" card={{ title: 'A' }} onSelect={vi.fn()} selectLabel="Pick" testId="a" />
      <Card variant="page" card={{ title: 'B' }} locked lockInfo={{ label: 'Locked' }} testId="b"
        actionsList={[{ label: 'Bin', icon: 'fa-trash', onAction: vi.fn(), testId: 'bin' }]} />
    </>)
    expect(screen.getByTestId('a-top-select')).toBeInTheDocument()
    expect(screen.getByTestId('bin-top')).toBeInTheDocument()
    expect(screen.getByTestId('bin')).toBeInTheDocument()
    unmount()
    right(<>
      <Card variant="page" card={{ title: 'C' }} locked lockInfo={{ label: 'Locked' }} onPreview={vi.fn()} />
      <Card variant="page" card={{ title: 'D' }} flagInformationCard onPreview={vi.fn()} />
      <Card variant="page" card={{ title: 'E' }} onPreview={vi.fn()} />
    </>)
    expect(top()).toBeNull()
  })

  it('never on the left page, on desktop, on small cards or outside a book', () => {
    phone()
    const { unmount } = render(<BookPageLeft><Card variant="page" card={{ title: 'L' }} onAction={vi.fn()} actionLabel="Go" /></BookPageLeft>)
    expect(top()).toBeNull()
    unmount()
    const small = right(<Card card={{ title: 'S' }} onAction={vi.fn()} actionLabel="Go" />)
    expect(document.querySelectorAll('.gc-footer')).toHaveLength(1)
    small.unmount()
    const outside = render(<Card variant="page" card={{ title: 'O' }} onAction={vi.fn()} actionLabel="Go" />)
    expect(top()).toBeNull()
    outside.unmount()
    phone(false)
    right(<Card variant="page" card={{ title: 'D' }} onAction={vi.fn()} actionLabel="Go" />)
    expect(top()).toBeNull()
  })

  it('follows the screen live: the bar comes and goes with the phone layout', () => {
    const screenSize = phone(false)
    right(<Card variant="page" card={{ title: 'Sleep' }} onAction={vi.fn()} actionLabel="Go" />)
    expect(top()).toBeNull()
    act(() => { screenSize.flip(true) })
    expect(top()).not.toBeNull()
    act(() => { screenSize.flip(false) })
    expect(top()).toBeNull()
  })

  it('one shared state: a tap on the top bar spins both bars and the action runs once (a second tap finds no button)', async () => {
    phone()
    let finish
    const onAction = vi.fn(() => new Promise(resolve => { finish = resolve }))
    right(<Card variant="page" card={{ title: 'Sleep' }} onAction={onAction} actionLabel="Go" testId="sleep" />)
    const topButton = screen.getByTestId('sleep-top-action')
    fireEvent.click(topButton)
    fireEvent.click(topButton)
    expect(screen.queryByTestId('sleep-action')).toBeNull()
    expect(screen.getAllByText('card.actionInProgress')).toHaveLength(2)
    expect(onAction).toHaveBeenCalledOnce()
    await act(async () => { finish() })
    await waitFor(() => expect(screen.getByTestId('sleep-action')).toBeInTheDocument())
    expect(screen.getByTestId('sleep-top-action')).toBeInTheDocument()
  })

  it('a secondary button of one bar hides the secondary buttons of both while it runs', async () => {
    phone()
    let finish
    const bin = vi.fn(() => new Promise(resolve => { finish = resolve }))
    right(<Card variant="page" card={{ title: 'Bag' }} flagInformationCard onPreview={vi.fn()}
      actionsList={[{ label: 'Bin', icon: 'fa-trash', onAction: bin, testId: 'bin' }]} />)
    fireEvent.click(screen.getByTestId('bin'))
    expect(screen.queryByTestId('bin-top')).toBeNull()
    expect(screen.queryByTestId('bin')).toBeNull()
    await act(async () => { finish() })
    expect(screen.getByTestId('bin-top')).toBeInTheDocument()
    expect(bin).toHaveBeenCalledOnce()
  })

  it('a page with no description still shows its afterDescription (v1.16.0: the start page antibot)', () => {
    render(<PageSideContext.Provider value="left">
      <Card variant="page" card={{ title: 'Story' }} afterDescription={<p data-testid="after">check</p>} />
    </PageSideContext.Provider>)
    expect(screen.getByTestId('after').closest('.book-page-desc')).not.toBeNull()
  })
})
