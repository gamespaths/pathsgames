import { createContext, useContext, useLayoutEffect } from 'react'

/* PageFocus — v1.16.0: the Book counts the right-page big cards with a page arrow (phones then hide the left page)
   and the blocks that keep the left page shown; null outside a Book, where both hooks do nothing. */
export const PageFocusContext = createContext(null)

/** Counted while `active`: a big card of the right page with a back or forward arrow. */
export function usePageFocus(active) {
  useFocusCount('focus', active)
}

/** While `active` the left page never hides (the start-match antibot widget or its error). */
export function usePageFocusBlock(active) {
  useFocusCount('block', active)
}

/** usePageFocusBlock as an element, for a page that renders its Book itself. */
export function PageFocusBlock({ active = true }) {
  usePageFocusBlock(active)
  return null
}

// Before paint: the left page hides in the same frame the card shows.
function useFocusCount(kind, active) {
  const register = useContext(PageFocusContext)?.register
  useLayoutEffect(() => (active && register ? register(kind) : undefined), [register, kind, active])
}
