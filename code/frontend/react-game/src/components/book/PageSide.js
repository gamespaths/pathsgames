import { createContext, useContext } from 'react'

/* PageSide — v1.16.0: which page of the book a card sits on ('left' | 'right'; null outside a book). */
export const PageSideContext = createContext(null)

export function usePageSide() {
  return useContext(PageSideContext)
}
