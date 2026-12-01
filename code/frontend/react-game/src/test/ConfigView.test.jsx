import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'

vi.mock('../i18n/context', () => ({
  useTranslation: () => ({ t: (k) => k, lang: 'en', setLang: vi.fn() }),
}))
// Card is "dumb": ConfigView passes entityType + handlers directly. Mock Card so
// `entityType` is the test id and onAction/onPreview stay wired.
vi.mock('../components/layout/Card', () => ({
  default: ({ entityType, card, onAction, onPreview, flagInformationCard, locked, lockInfo }) => (
    <button
      data-testid={`cc-${entityType}`}
      data-action={String(!!onAction)}
      data-info={String(!!flagInformationCard)}
      data-locked={String(!!locked)}
      data-lock={lockInfo?.label ?? ''}
      onClick={() => { onAction?.(); onPreview?.() }}
    >{card?.title}</button>
  ),
}))

import ConfigView from '../features/start-book/ConfigView'

const config = { character: { card: { title: 'Hero' } }, class: { card: { title: 'Fighter' } }, traits: [],
  difficulty: { card: { title: 'Easy' } } }

// Every type offers two options, so every selectable card carries "Change".
const STORY_WITH_CHOICES = { classes: [{}, {}], characterTemplates: [{}, {}], traits: [{}, {}], difficulties: [{}, {}] }

function setup(props = {}) {
  const handlers = { onChangeClick: vi.fn(), onInfoClick: vi.fn() }
  render(<div data-testid="list"><ConfigView config={config} story={STORY_WITH_CHOICES} {...handlers} {...props} /></div>)
  return handlers
}

describe('ConfigView — v1.16.0: the four loadout cards of the start page', () => {
  beforeEach(() => vi.clearAllMocks())

  it('class, character, trait, difficulty, straight in the caller\'s list (no wrapper, no bonuses, no Start)', () => {
    setup()
    const order = [...screen.getByTestId('list').children].map(el => el.dataset.testid)
    expect(order).toEqual(['cc-class', 'cc-character', 'cc-trait', 'cc-difficulty'])
    expect(screen.queryByTestId('cc-bonuses')).toBeNull()
    expect(document.querySelector('.config-view-wrap, .page-footer')).toBeNull()
  })

  it('no trait selected: the "no traits" card', () => {
    setup()
    expect(screen.getByTestId('cc-trait')).toHaveTextContent('book.noTraitsTitle')
  })

  it('wires selectable cards (action + lens) to onChangeClick', () => {
    const { onChangeClick } = setup()
    for (const type of ['class', 'character', 'trait', 'difficulty']) {
      expect(screen.getByTestId(`cc-${type}`)).toHaveAttribute('data-action', 'true')
      fireEvent.click(screen.getByTestId(`cc-${type}`))
      expect(onChangeClick).toHaveBeenCalledWith(type)
    }
  })

  // A type with a single option has nothing to change: the card loses "Change" and its (i)
  // asks the book for the detail (onInfoClick) instead of the selection list.
  it('single-option cards drop the action and wire the (i) to onInfoClick', () => {
    const { onChangeClick, onInfoClick } = setup({
      story: { classes: [{}], characterTemplates: [{}], traits: [{}], difficulties: [{}, {}] },
    })
    for (const type of ['class', 'character', 'trait']) {
      const card = screen.getByTestId(`cc-${type}`)
      expect(card).toHaveAttribute('data-action', 'false')
      expect(card).toHaveAttribute('data-info', 'true')
      fireEvent.click(card)
      expect(onInfoClick).toHaveBeenCalledWith(type)
    }
    expect(onChangeClick).not.toHaveBeenCalled()
    const difficulty = screen.getByTestId('cc-difficulty')
    expect(difficulty).toHaveAttribute('data-action', 'true')
    fireEvent.click(difficulty)
    expect(onChangeClick).toHaveBeenCalledWith('difficulty')
  })

  it('hidden traits do not count as a choice', () => {
    const { onInfoClick } = setup({
      story: { ...STORY_WITH_CHOICES, traits: [{ uuid: 't1' }, { uuid: 't2', hideOnStartMatch: true }] },
    })
    fireEvent.click(screen.getByTestId('cc-trait'))
    expect(onInfoClick).toHaveBeenCalledWith('trait')
  })

  it('a single-option card without onInfoClick does not crash on (i); missing lists and config do not either', () => {
    setup({ story: {}, onInfoClick: undefined, config: { traits: undefined } })
    fireEvent.click(screen.getByTestId('cc-class'))
    expect(screen.getAllByRole('button')).toHaveLength(4)
  })

  it('after Start: every card takes the lock props and loses its handlers', () => {
    const lock = { locked: true, lockInfo: { label: 'startMatch.phaseStarting' }, onAction: undefined, onPreview: undefined,
      flagInformationCard: false }
    const { onChangeClick, onInfoClick } = setup({ lock })
    for (const type of ['class', 'character', 'trait', 'difficulty']) {
      const card = screen.getByTestId(`cc-${type}`)
      expect(card).toHaveAttribute('data-locked', 'true')
      expect(card).toHaveAttribute('data-lock', 'startMatch.phaseStarting')
      expect(card).toHaveAttribute('data-action', 'false')
      fireEvent.click(card)
    }
    expect(onChangeClick).not.toHaveBeenCalled()
    expect(onInfoClick).not.toHaveBeenCalled()
  })
})
