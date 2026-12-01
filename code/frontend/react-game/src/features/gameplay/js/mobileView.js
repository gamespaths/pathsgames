import { useEffect, useState } from 'react'

/**
 * mobileView.js — v1.14.0 one tree: on phones the same Book stacks its pages (left on top, right
 * below) and the document scrolls them; on desktop both helpers are no-ops.
 */
// Narrow screens, plus medium ones wider than tall and at most 500px high: a phone turned sideways.
export const MOBILE_MQ = '(max-width: 767px), (max-width: 991px) and (orientation: landscape) and (max-height: 500px)'
// Step 15 — desktop: the bookmarks hang down the book's right side (book.css), wider than the 3-column edge.
export const SIDE_TABS_MQ = '(min-width: 1121px)'
// v1.16.0 — a tablet width (a phone sideways in it is still a phone: check MOBILE_MQ too).
export const TABLET_MQ = '(min-width: 768px) and (max-width: 1120px)'

let turnBusy = false

/** True on the stacked mobile layout — the one place the media query is spelled out. */
export function isMobileViewport() {
  return typeof window !== 'undefined' && !!window.matchMedia?.(MOBILE_MQ).matches
}

function mediaQuery(query) {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function' ? window.matchMedia(query) ?? null : null
}

/** v1.16.0 — whether `query` matches, followed live (change event, else the old addListener); false without matchMedia. */
export function useMediaQuery(query) {
  const [matches, setMatches] = useState(() => !!mediaQuery(query)?.matches)
  useEffect(() => {
    const mq = mediaQuery(query)
    setMatches(!!mq?.matches)
    const onChange = e => setMatches(!!e.matches)
    // Several suites mock matchMedia as a bare { matches }: nothing to follow then.
    if (typeof mq?.addEventListener === 'function') {
      mq.addEventListener('change', onChange)
      return () => mq.removeEventListener('change', onChange)
    }
    if (typeof mq?.addListener === 'function') {
      mq.addListener(onChange)
      return () => mq.removeListener(onChange)
    }
    return undefined
  }, [query])
  return matches
}

/** v1.16.0 — isMobileViewport() as a hook: a component follows the phone layout when the screen turns or resizes. */
export function useMobileViewport() {
  return useMediaQuery(MOBILE_MQ)
}

/** True on the desktop layout whose tabs stand on the book's right side (their tooltips open on the left). */
export function isSideTabsViewport() {
  return typeof window !== 'undefined' && !!window.matchMedia?.(SIDE_TABS_MQ).matches
}

/** Step 16 — set by the mobile page turn while its sheet is up: the turn lands the scroll itself. */
export function setMobileTurnBusy(busy) {
  turnBusy = !!busy
}

export function mobileTurnBusy() {
  return turnBusy
}

/** Bring one stacked column into view; a no-op on desktop. Step 16: instant by default ('instant' beats Bootstrap's smooth :root), skipped under a turn. */
export function scrollMobileIntoView(selector, behavior = 'instant') {
  if (!isMobileViewport()) return
  requestAnimationFrame(() => {
    if (turnBusy) return
    const target = document.querySelector(selector)
    // v1.16.0 — a book showing its right page alone (page focus) lands at the very top.
    if (target?.closest?.('.book-wrapper--solo')) window.scrollTo({ top: 0, behavior })
    else target?.scrollIntoView?.({ behavior, block: 'start' })
  })
}

/** Step 15 — phones: back to the very top, the tabs on the book's edge in view; a no-op on desktop and under a turn. */
export function scrollBookToTop(behavior = 'instant') {
  if (!isMobileViewport()) return
  requestAnimationFrame(() => {
    if (turnBusy) return
    window.scrollTo({ top: 0, behavior })
  })
}
