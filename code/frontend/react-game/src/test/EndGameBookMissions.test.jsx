import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent, renderHook, act } from '@testing-library/react'
import { MemoryRouter, Routes, Route } from 'react-router-dom'

vi.mock('../i18n/context', () => ({ useTranslation: () => ({ t: (k) => k }) }))
vi.mock('@/i18n/context', () => ({ useTranslation: () => ({ t: (k) => k }) }))
vi.mock('../components/book/Book', () => ({
  default: ({ left, right, pageKey, direction, wrapperClass }) => (
    <div data-testid="book" data-key={pageKey} data-direction={direction ?? 'none'} className={wrapperClass}>{left}{right}</div>
  ),
}))
// One mock for every Card: the title, a back arrow and an (i), so the flow is driven by clicks.
vi.mock('@/components/layout/Card', () => ({
  default: ({ card, variant, entityType, onClose, onPreview, onAction, locked }) => (
    <div data-testid={variant === 'page' ? 'page' : 'card'} data-type={entityType}
      data-locked={String(!!locked)}>
      <span>{card?.title ?? card?.name}</span>
      {onClose && <button onClick={onClose}>back:{card?.title ?? card?.name}</button>}
      {onPreview && <button onClick={onPreview}>info:{card?.title ?? card?.name}</button>}
      {onAction && <button onClick={onAction}>action:{card?.title}</button>}
    </div>
  ),
}))

import EndGameBook, { useEndGamePages } from '../features/gameplay/EndGameBook'

const STORY = { title: 'Epic Quest', card: { title: 'Epic Quest' } }
const END_CARD = { title: 'Victory!' }
const MISSIONS = [
  { uuid: 'm-1', name: 'Find the key', status: 'COMPLETED', steps: [
    { uuid: 's-1', name: 'Reach the hills', done: true },
    { uuid: 's-2', name: 'Climb the peak', done: false },
  ] },
  { uuid: 'm-2', name: 'Save the king', status: 'ACTIVE', steps: [] },
]

function wrap(props = {}) {
  return render(
    <MemoryRouter>
      <EndGameBook story={STORY} endGameCard={END_CARD} onClose={vi.fn()} missions={MISSIONS}
        {...props} />
    </MemoryRouter>
  )
}

describe('EndGameBook — ending first, missions beside it (v1.16.0)', () => {
  it('opens on the ending: the end card on the left, the missions grid on the right', () => {
    wrap()
    expect(screen.getByTestId('page').querySelector('span').textContent).toBe('Victory!')
    expect(screen.getAllByTestId('card').map(n => n.querySelector('span').textContent))
      .toEqual(['Save the king', 'Find the key'])
    expect(screen.queryByText('game.missions.title')).toBeNull()
    expect(screen.queryByText('Epic Quest')).toBeNull()
    // The end card has no back arrow: the only way out is its home action.
    expect(screen.queryByText('back:Victory!')).toBeNull()
  })

  it('opens one mission down to its steps, and back to the ending', () => {
    wrap()
    fireEvent.click(screen.getByText('info:Find the key'))
    // The mission reads on the left page, its steps — open one first — on the right.
    expect(screen.getByTestId('page').textContent).toContain('Find the key')
    expect(screen.getAllByTestId('card').map(n => n.querySelector('span').textContent))
      .toEqual(['Climb the peak', 'Reach the hills'])
    expect(screen.queryByText('Victory!')).toBeNull()

    fireEvent.click(screen.getByText('back:Find the key'))
    expect(screen.getByTestId('page').textContent).toContain('Victory!')
    expect(screen.getAllByTestId('card')).toHaveLength(2)
  })

  it('reads a step through its (i) on the right page, and closes it back to the steps', () => {
    wrap()
    fireEvent.click(screen.getByText('info:Find the key'))
    fireEvent.click(screen.getByText('info:Climb the peak'))
    const pages = screen.getAllByTestId('page')
    expect(pages).toHaveLength(2)
    expect(pages[1].textContent).toContain('Climb the peak')
    // Step 40 — a step reads as its own type: its own footer label and its own tip.
    expect(pages[1].dataset.type).toBe('missionStep')

    fireEvent.click(screen.getByText('back:Climb the peak'))
    expect(screen.getAllByTestId('page')).toHaveLength(1)
    expect(screen.getAllByTestId('card')).toHaveLength(2)
  })

  it('a step (i) without a card reads nothing and stays on the steps', () => {
    const { result } = renderHook(() => useEndGamePages({ story: STORY, endGameCard: END_CARD, missions: MISSIONS }),
      { wrapper: MemoryRouter })
    act(() => { result.current.right.props.onOpenMission({ mission: MISSIONS[0], card: { title: 'Find the key' } }) })
    act(() => { result.current.right.props.onPreview({ card: null, type: 'missionStep' }) })
    expect(result.current.right.props.mission).toBe(MISSIONS[0])
    expect(result.current.left.props.statItemsToPageContent).toEqual([])
  })

  it('leaves for the home page through the end-game card action (step 15: in the app, no reload)', () => {
    render(
      <MemoryRouter initialEntries={['/play/s1']}>
        <Routes>
          <Route path="/play/:storyId" element={<EndGameBook story={STORY} endGameCard={END_CARD} missions={MISSIONS} />} />
          <Route path="/" element={<div data-testid="home-page" />} />
        </Routes>
      </MemoryRouter>,
    )
    fireEvent.click(screen.getByText('action:Victory!'))
    expect(screen.getByTestId('home-page')).toBeInTheDocument()
  })

  it('step 15 — the hook goes home through `onHome` (GameBook passes its close), nothing without it', () => {
    const onHome = vi.fn()
    const { result, rerender } = renderHook(props => useEndGamePages({ story: STORY, endGameCard: END_CARD, missions: [],
      ...props }), { initialProps: { onHome } })
    act(() => { result.current.left.props.onAction() })
    expect(onHome).toHaveBeenCalledOnce()
    rerender({ onHome: null })
    expect(() => act(() => { result.current.left.props.onAction() })).not.toThrow()
  })

  it('shows the story card on the right when the match has no missions', () => {
    wrap({ missions: [] })
    expect(screen.getAllByTestId('page').map(n => n.querySelector('span').textContent))
      .toEqual(['Victory!', 'Epic Quest'])
    expect(screen.queryAllByTestId('card')).toHaveLength(0)
    wrap({ missions: null })
    expect(screen.queryByText('game.missions.empty')).toBeNull()
  })

  it('the hook without missions reads the story card on the right', () => {
    const { result } = renderHook(() => useEndGamePages({ story: STORY, endGameCard: END_CARD }))
    expect(result.current.right.props).toMatchObject({ card: STORY.card, entityType: 'story' })
  })

  it('a story without a card reads an empty story page, not a loading one', () => {
    const { result } = renderHook(() => useEndGamePages({ story: null, endGameCard: END_CARD }))
    expect(result.current.right.props).toMatchObject({ card: null, loading: false })
  })
})

// Step 15 — the end game pages turn: ending → steps forward, steps → ending back, a step (i) fades.
describe('useEndGamePages — page turns', () => {
  const book = () => screen.getByTestId('book')

  it('turns forward into a mission, fades a step in and out, turns back to the ending', () => {
    wrap()
    expect(book().dataset).toMatchObject({ key: '0', direction: 'none' })
    expect(book()).toHaveClass('book-wrapper', 'end-game-wrapper')
    fireEvent.click(screen.getByText('info:Find the key'))
    expect(book().dataset).toMatchObject({ key: '1', direction: 'forward' })
    expect(book()).not.toHaveClass('end-game-wrapper')
    fireEvent.click(screen.getByText('info:Climb the peak'))
    expect(book().dataset).toMatchObject({ key: '2', direction: 'fade' })
    fireEvent.click(screen.getByText('back:Climb the peak'))
    expect(book().dataset).toMatchObject({ key: '3', direction: 'fade' })
    fireEvent.click(screen.getByText('back:Find the key'))
    expect(book().dataset).toMatchObject({ key: '4', direction: 'back' })
    expect(book()).toHaveClass('end-game-wrapper')
  })

  it('enter() goes back to the ending with ONE forward turn (GameBook calls it at the game end)', () => {
    const { result } = renderHook(() => useEndGamePages({ story: STORY, endGameCard: END_CARD, missions: MISSIONS }),
      { wrapper: MemoryRouter })
    act(() => { result.current.right.props.onOpenMission({ mission: MISSIONS[0], card: { title: 'Find the key' } }) })
    act(() => { result.current.right.props.onPreview({ card: { title: 'Climb the peak' }, type: 'missionStep' }) })
    expect(result.current.wrapperClass).toBe('book-wrapper')
    act(() => { result.current.enter() })
    expect(result.current.wrapperClass).toBe('book-wrapper end-game-wrapper')
    expect(result.current.left.props.card).toBe(END_CARD)
    expect(result.current).toMatchObject({ pageKey: 3, direction: 'forward' })
  })
})
