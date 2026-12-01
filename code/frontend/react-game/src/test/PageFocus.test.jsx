import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest'
import { render, screen, fireEvent, act } from '@testing-library/react'
import { useState } from 'react'
import { MemoryRouter } from 'react-router-dom'

// v1.16.0 (step 16) — phone page focus: a big card with a page arrow on the right page hides the left page
// (book-wrapper--solo), unless blocked, under a policy chapter or with VITE_PHONE_PAGE_FOCUS off.

vi.mock('../i18n/context', () => ({
  useTranslation: () => ({ t: (k) => k, lang: 'en', setLang: vi.fn() }),
}))
vi.mock('../api/stories', () => ({ getStoriesCatalog: vi.fn(() => Promise.resolve([])) }))

import { PageFocusContext, PageFocusBlock, usePageFocus, usePageFocusBlock } from '../components/book/PageFocus'
import { PageSideContext } from '../components/book/PageSide'
import { PHONE_PAGE_FOCUS, readPhonePageFocus } from '../constants/features'
import Book from '../components/book/Book'
import Card from '../components/layout/Card'
import { PolicyBookProvider, usePolicyBook } from '../context/PolicyBookContext'
import { MOBILE_MQ, scrollMobileIntoView, setMobileTurnBusy } from '../features/gameplay/js/mobileView'

/** A fake Book: `register` counts per kind; its cleanup is a spy too. */
function fakeBook() {
  const unregister = vi.fn()
  const register = vi.fn(() => unregister)
  const wrap = (ui, side = null) => (
    <PageFocusContext.Provider value={{ register }}>
      <PageSideContext.Provider value={side}>{ui}</PageSideContext.Provider>
    </PageFocusContext.Provider>
  )
  return { register, unregister, wrap }
}

function Focus({ active = true }) { usePageFocus(active); return null }
function Block({ active = true }) { usePageFocusBlock(active); return null }

const wrapper = (container) => container.querySelector('.book-stage > .book-shell > .book-wrapper')
const solo = (container) => wrapper(container).classList.contains('book-wrapper--solo')

/** Phones on: rAF runs at once and window.scrollTo is a spy. */
function phone(matches = true) {
  window.matchMedia = vi.fn(q => ({ matches: q === MOBILE_MQ && matches }))
  vi.spyOn(window, 'requestAnimationFrame').mockImplementation(cb => { cb(); return 0 })
  return vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
}

afterEach(() => {
  delete window.matchMedia
  setMobileTurnBusy(false)
  vi.restoreAllMocks()
  vi.unstubAllEnvs()
})

describe('VITE_PHONE_PAGE_FOCUS', () => {
  it('on when the key is missing or empty (also without an env object)', () => {
    expect(readPhonePageFocus({})).toBe(true)
    expect(readPhonePageFocus({ VITE_PHONE_PAGE_FOCUS: '' })).toBe(true)
    expect(readPhonePageFocus(null)).toBe(true)
    expect(PHONE_PAGE_FOCUS).toBe(true)
  })

  it('off only with an explicit false word; anything else is on', () => {
    for (const off of ['false', '0', 'off', 'no', ' FALSE ']) expect(readPhonePageFocus({ VITE_PHONE_PAGE_FOCUS: off })).toBe(false)
    for (const on of ['true', '1', 'yes']) expect(readPhonePageFocus({ VITE_PHONE_PAGE_FOCUS: on })).toBe(true)
  })

  it('reads the build env by default', () => {
    expect(readPhonePageFocus()).toBe(true)
    vi.stubEnv('VITE_PHONE_PAGE_FOCUS', 'false')
    expect(readPhonePageFocus()).toBe(false)
  })
})

describe('PageFocus hooks', () => {
  it('usePageFocus registers a focus while active and unregisters on cleanup', () => {
    const { register, unregister, wrap } = fakeBook()
    const { rerender, unmount } = render(wrap(<Focus />))
    expect(register).toHaveBeenCalledTimes(1)
    expect(register).toHaveBeenCalledWith('focus')
    rerender(wrap(<Focus active={false} />))
    expect(unregister).toHaveBeenCalledTimes(1)
    rerender(wrap(<Focus />))
    expect(register).toHaveBeenCalledTimes(2)
    unmount()
    expect(unregister).toHaveBeenCalledTimes(2)
  })

  it('inactive: nothing registered', () => {
    const { register, wrap } = fakeBook()
    render(wrap(<><Focus active={false} /><Block active={false} /><PageFocusBlock active={false} /></>))
    expect(register).not.toHaveBeenCalled()
  })

  it('usePageFocusBlock and PageFocusBlock (active by default) register a block', () => {
    const { register, unregister, wrap } = fakeBook()
    const { unmount } = render(wrap(<><Block /><PageFocusBlock /></>))
    expect(register.mock.calls).toEqual([['block'], ['block']])
    unmount()
    expect(unregister).toHaveBeenCalledTimes(2)
  })

  it('outside a Book both hooks do nothing', () => {
    expect(() => render(<><Focus /><Block /><PageFocusBlock /></>).unmount()).not.toThrow()
  })
})

describe('Card — counts for the page focus', () => {
  const page = (props) => <Card variant="page" card={{ title: 'P' }} loading={false} {...props} />

  it('a page card of the right page with a back or forward arrow', () => {
    for (const arrows of [{ onClose: vi.fn() }, { onForward: vi.fn() }, { onClose: vi.fn(), onForward: vi.fn() }]) {
      const { register, wrap } = fakeBook()
      const { unmount } = render(wrap(page(arrows), 'right'))
      expect(register).toHaveBeenCalledWith('focus')
      unmount()
    }
  })

  it('never on the left page, outside a book, without an arrow, as a small card or opted out', () => {
    const cases = [
      [page({ onClose: vi.fn() }), 'left'],
      [page({ onClose: vi.fn() }), null],
      [page({ onAction: vi.fn(), onPreview: vi.fn() }), 'right'],
      [<Card variant="big" card={{ title: 'B' }} onClose={vi.fn()} onForward={vi.fn()} />, 'right'],
      [<Card card={{ title: 'L' }} onClose={vi.fn()} />, 'right'],
      [page({ onForward: vi.fn(), pageFocus: false }), 'right'],
    ]
    for (const [ui, side] of cases) {
      const { register, wrap } = fakeBook()
      const { unmount } = render(wrap(ui, side))
      expect(register).not.toHaveBeenCalled()
      unmount()
    }
  })
})

/** The right page holds a focus card while `on`; `blocked` adds a block on the left page. */
function Harness({ pageFocus, initial = true, blocked = false }) {
  const [on, setOn] = useState(initial)
  const [block, setBlock] = useState(blocked)
  return (
    <>
      <button data-testid="toggle" onClick={() => setOn(v => !v)}>toggle</button>
      <button data-testid="unblock" onClick={() => setBlock(false)}>unblock</button>
      <Book pageFocus={pageFocus} homeTab={false}
        left={<>{block && <PageFocusBlock />}<span>left</span></>}
        right={on ? <Focus /> : <span>list</span>} />
    </>
  )
}

describe('Book — book-wrapper--solo', () => {
  it('on while a focus card is registered, off once it goes; the wrapper class is kept', () => {
    const { container } = render(<Harness />)
    expect(solo(container)).toBe(true)
    expect(wrapper(container)).toHaveClass('book-wrapper')
    fireEvent.click(screen.getByTestId('toggle'))
    expect(solo(container)).toBe(false)
    fireEvent.click(screen.getByTestId('toggle'))
    expect(solo(container)).toBe(true)
  })

  it('never with the flag off', () => {
    const { container } = render(<Harness pageFocus={false} />)
    expect(solo(container)).toBe(false)
  })

  it('never while a block is registered; on once it goes', () => {
    const { container } = render(<Harness blocked />)
    expect(solo(container)).toBe(false)
    fireEvent.click(screen.getByTestId('unblock'))
    expect(solo(container)).toBe(true)
  })

  it('custom wrapper classes keep theirs', () => {
    const { container } = render(<Book wrapperClass="book-wrapper end-game-wrapper" left={null} right={<Focus />} />)
    expect(wrapper(container).className).toBe('book-wrapper end-game-wrapper book-wrapper--solo')
  })

  it('never under a policy chapter (its covered content stays mounted); back after it closes', async () => {
    function Opener() {
      const { openPolicyBook } = usePolicyBook()
      return <button data-testid="open-chapter" onClick={() => openPolicyBook('privacy')}>open</button>
    }
    const { container } = render(
      <PolicyBookProvider><MemoryRouter><Opener /><Harness /></MemoryRouter></PolicyBookProvider>,
    )
    expect(solo(container)).toBe(true)
    await act(async () => { fireEvent.click(screen.getByTestId('open-chapter')) })
    expect(container.querySelector('.book-content--chapter')).toBeInTheDocument()
    expect(solo(container)).toBe(false)
    fireEvent.click(screen.getAllByTestId('page-back')[0])
    expect(container.querySelector('.book-content--chapter')).toBeNull()
    expect(solo(container)).toBe(true)
  })

  it('phones: to the very top when the left page hides and when it comes back, not on a still mount', () => {
    const scrollTo = phone()
    render(<Harness initial={false} />)
    expect(scrollTo).not.toHaveBeenCalled()
    fireEvent.click(screen.getByTestId('toggle'))
    expect(scrollTo).toHaveBeenCalledTimes(1)
    expect(scrollTo).toHaveBeenLastCalledWith({ top: 0, behavior: 'instant' })
    fireEvent.click(screen.getByTestId('toggle'))
    expect(scrollTo).toHaveBeenCalledTimes(2)
  })

  it('no jump under a phone turn, nor on desktop', () => {
    const scrollTo = phone()
    render(<Harness initial={false} />)
    setMobileTurnBusy(true)
    fireEvent.click(screen.getByTestId('toggle'))
    expect(scrollTo).not.toHaveBeenCalled()
    setMobileTurnBusy(false)
    window.matchMedia = vi.fn(() => ({ matches: false }))
    fireEvent.click(screen.getByTestId('toggle'))
    expect(scrollTo).not.toHaveBeenCalled()
  })
})

describe('scrollMobileIntoView — a book in page focus', () => {
  let root
  beforeEach(() => {
    root = document.createElement('div')
    root.className = 'book-wrapper'
    root.innerHTML = '<div class="book-page book-page-right"></div>'
    document.body.appendChild(root)
  })
  afterEach(() => root.remove())

  it('lands at the very top instead of scrolling to the right page', () => {
    const scrollTo = phone()
    root.classList.add('book-wrapper--solo')
    const target = root.querySelector('.book-page-right')
    target.scrollIntoView = vi.fn()
    scrollMobileIntoView('.book-page-right')
    expect(scrollTo).toHaveBeenCalledWith({ top: 0, behavior: 'instant' })
    expect(target.scrollIntoView).not.toHaveBeenCalled()
  })

  it('without the focus the right page scrolls into view as before', () => {
    const scrollTo = phone()
    const target = root.querySelector('.book-page-right')
    target.scrollIntoView = vi.fn()
    scrollMobileIntoView('.book-page-right', 'smooth')
    expect(target.scrollIntoView).toHaveBeenCalledWith({ behavior: 'smooth', block: 'start' })
    expect(scrollTo).not.toHaveBeenCalled()
  })
})
