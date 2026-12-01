import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'

vi.mock('../i18n/context', () => ({
  useTranslation: () => ({ t: (k) => k, lang: 'en', setLang: vi.fn() }),
}))

import CardButtons from '../components/layout/CardButtons'
import Card from '../components/layout/Card'

describe('CardButtons action spinner', () => {
  it('shows the in-progress spinner while the action runs, then clears it once it settles', async () => {
    // A pending action: the spinner must show; on resolve the button must return.
    let resolve
    const onAction = vi.fn(() => new Promise(r => { resolve = r }))
    render(<CardButtons name="Sleep" onAction={onAction} actionLabel="sleep-now" />)

    fireEvent.click(screen.getByText('sleep-now'))
    expect(onAction).toHaveBeenCalled()
    // While the promise is pending, the action button is replaced by the spinner.
    expect(screen.getByText('card.actionInProgress')).toBeInTheDocument()
    expect(screen.queryByText('sleep-now')).not.toBeInTheDocument()

    // Settling the action must clear the spinner and restore the action button —
    // otherwise a card that stays mounted (e.g. GoToSleepCard at energy <= 1)
    // would spin forever.
    resolve()
    await waitFor(() => expect(screen.queryByText('card.actionInProgress')).not.toBeInTheDocument())
    expect(screen.getByText('sleep-now')).toBeInTheDocument()
  })

  it('clears the spinner even when the action rejects', async () => {
    const onAction = vi.fn(() => Promise.reject(new Error('boom')))
    render(<CardButtons name="Sleep" onAction={onAction} actionLabel="sleep-now" />)

    fireEvent.click(screen.getByText('sleep-now'))
    await waitFor(() => expect(screen.getByText('sleep-now')).toBeInTheDocument())
    expect(screen.queryByText('card.actionInProgress')).not.toBeInTheDocument()
  })
})

describe('CardButtons actionsList', () => {
  it('renders one button per entry, in order, after the main action', () => {
    render(
      <CardButtons name="Stats" onAction={vi.fn()} actionLabel="map" actionIcon="fa-map"
        actionsList={[
          { label: 'bag', icon: 'fa-suitcase', onAction: vi.fn() },
          { label: 'quests', icon: 'fa-scroll', onAction: vi.fn() },
        ]} />
    )
    const labels = [...document.querySelectorAll('.gc-footer__btn-label')].map(e => e.textContent)
    expect(labels).toEqual(['map', 'bag', 'quests'])
    expect(screen.getByText('bag').parentElement.querySelector('i')?.className).toContain('fa-suitcase')
  })

  it('fires the handler of the clicked entry only', () => {
    const first = vi.fn()
    const second = vi.fn()
    render(
      <CardButtons name="Stats" onAction={vi.fn()} actionLabel="map"
        actionsList={[
          { label: 'bag', icon: 'fa-suitcase', onAction: first },
          { label: 'quests', icon: 'fa-scroll', onAction: second },
        ]} />
    )
    fireEvent.click(screen.getByText('quests'))
    expect(second).toHaveBeenCalled()
    expect(first).not.toHaveBeenCalled()
  })

  it('shares the in-progress spinner: a running secondary action hides every button', async () => {
    let resolve
    render(
      <CardButtons name="Stats" onAction={vi.fn()} actionLabel="map"
        actionsList={[{ label: 'bag', icon: 'fa-suitcase', onAction: () => new Promise(r => { resolve = r }) }]} />
    )
    fireEvent.click(screen.getByText('bag'))
    expect(screen.getByText('card.actionInProgress')).toBeInTheDocument()
    expect(screen.queryByText('bag')).not.toBeInTheDocument()

    resolve()
    await waitFor(() => expect(screen.getByText('bag')).toBeInTheDocument())
  })

  it('renders nothing extra for an empty list or for entries without a handler', () => {
    const { rerender } = render(<CardButtons name="Stats" onAction={vi.fn()} actionLabel="map" />)
    expect(document.querySelectorAll('.gc-footer__btn')).toHaveLength(1)

    rerender(
      <CardButtons name="Stats" onAction={vi.fn()} actionLabel="map"
        actionsList={[{ label: 'dead', icon: 'fa-ban' }]} />
    )
    expect(document.querySelectorAll('.gc-footer__btn')).toHaveLength(1)
    expect(screen.queryByText('dead')).not.toBeInTheDocument()
  })
})

describe('CardButtons preview (i) button overrides', () => {
  it('defaults to the fa-info icon and card.info label', () => {
    render(<CardButtons name="Stats" flagInformationCard onPreview={vi.fn()} onPreviewClick={vi.fn()} />)
    const btn = screen.getByRole('button', { name: 'card.info' })
    expect(btn.textContent).toContain('card.info')
    expect(btn.querySelector('i')?.className).toContain('fas fa-info')
  })

  it('uses infoLabel, infoIconClassName and infoLabelClassName overrides in the preview button', () => {
    render(
      <CardButtons name="Stats" flagInformationCard onPreview={vi.fn()} onPreviewClick={vi.fn()}
        infoLabel="Status" infoIconClassName="fas fa-info-circle font-size-medium"
        infoLabelClassName="font-size-medium" />
    )
    const btn = screen.getByRole('button', { name: 'Status' })
    expect(btn.textContent).toContain('Status')
    expect(btn.textContent).not.toContain('card.info')
    const iconClass = btn.querySelector('i')?.className
    expect(iconClass).toContain('fas fa-info-circle')
    expect(iconClass).toContain('font-size-medium')
    expect(iconClass).not.toMatch(/fas fa-info(?!-)/)
    const label = btn.querySelector('.gc-footer__btn-label')
    expect(label?.className).toContain('font-size-medium')
  })

  it('fires onPreviewClick when the overridden preview button is clicked', () => {
    const onPreviewClick = vi.fn()
    render(
      <CardButtons name="Stats" flagInformationCard onPreview={vi.fn()} onPreviewClick={onPreviewClick}
        infoLabel="Game Status" infoIconClassName="fas fa-info-circle" />
    )
    fireEvent.click(screen.getByRole('button', { name: 'Game Status' }))
    expect(onPreviewClick).toHaveBeenCalled()
  })
})

describe('CardButtons — secondary actions beside the (i)', () => {
  const BIN = { label: '', icon: 'fa-trash', onAction: vi.fn(), ariaLabel: 'drop-it' }

  it('shows them on an information face, next to the preview button', () => {
    render(<CardButtons flagInformationCard onPreview={vi.fn()} onPreviewClick={vi.fn()}
      name="Potion" actionsList={[BIN]} />)

    expect(screen.getByLabelText('drop-it')).toBeInTheDocument()
    expect(screen.getByLabelText('card.info')).toBeInTheDocument()
  })

  it('shows them on a LOCKED face too — a row that cannot be used can still be thrown away', () => {
    render(<CardButtons locked lockInfo="carry-only" name="Rock" lockedIcon="fas fa-box"
      onPreview={vi.fn()} onPreviewClick={vi.fn()} actionsList={[BIN]} />)

    expect(screen.getByText('carry-only')).toBeInTheDocument()
    expect(screen.getByLabelText('drop-it')).toBeInTheDocument()
  })

  // A lock may carry its own label, which wins over the class name and the card name.
  it('shows the lock label over the class name and the card name', () => {
    render(<CardButtons locked lockInfo={{ kind: 'budget', label: 'Traits cost', className: 'Mage' }}
                        name="Greedy" lockedIcon="fas fa-lock" lockedReason="over budget" />)
    const lock = screen.getByLabelText('over budget')
    expect(lock).toHaveAttribute('data-tip', 'over budget')
    expect(lock).not.toHaveAttribute('title')
    expect(lock.textContent).toContain('Traits cost')
    expect(lock.textContent).not.toContain('Mage')
    expect(lock.textContent).not.toContain('Greedy')
  })

  it('runs the handler and clears the spinner once it settles', async () => {
    let resolve
    const onAction = vi.fn(() => new Promise(r => { resolve = r }))
    render(<CardButtons flagInformationCard onPreview={vi.fn()} onPreviewClick={vi.fn()}
      actionsList={[{ ...BIN, onAction }]} />)

    fireEvent.click(screen.getByLabelText('drop-it'))
    expect(onAction).toHaveBeenCalled()
    // While the drop is in flight the button steps aside, so it cannot be clicked twice.
    expect(screen.queryByLabelText('drop-it')).toBeNull()

    resolve()
    await waitFor(() => expect(screen.getByLabelText('drop-it')).toBeInTheDocument())
  })

  it('renders nothing extra when the card hands over no secondary action', () => {
    render(<CardButtons flagInformationCard onPreview={vi.fn()} onPreviewClick={vi.fn()} actionsList={[]} />)
    expect(screen.queryByLabelText('drop-it')).toBeNull()
  })
})

describe('CardButtons test ids', () => {
  it('derives info / action / secondary ids from testId', () => {
    render(<CardButtons name="Move" onAction={vi.fn()} actionLabel="go" testId="movement"
      flagInformationCard onPreview={vi.fn()} onPreviewClick={vi.fn()}
      actionsList={[{ label: 'map', icon: 'fa-map', onAction: vi.fn(), testId: 'bookmark-map' }]} />)
    expect(screen.getByTestId('movement-info')).toBeInTheDocument()
    expect(screen.getByTestId('movement-action')).toHaveTextContent('go')
    expect(screen.getByTestId('bookmark-map')).toHaveTextContent('map')
  })

  it('derives the select id and sets no id without testId', () => {
    const { unmount } = render(<CardButtons name="Terms" onSelect={vi.fn()} selectLabel="accept" testId="terms" />)
    expect(screen.getByTestId('terms-select')).toHaveTextContent('accept')
    unmount()
    render(<CardButtons name="Terms" onSelect={vi.fn()} selectLabel="accept" />)
    expect(document.querySelector('[data-testid]')).toBeNull()
  })
})

describe('CardButtons — step 14: inside the card front', () => {
  it.each([
    ['action', { onAction: vi.fn(), actionLabel: 'Go' }, 'x-action'],
    ['select', { onSelect: vi.fn(), selectLabel: 'Pick' }, 'x-select'],
    ['info', { onPreview: vi.fn(), flagInformationCard: true }, 'x-info'],
  ])('the %s button keeps its test id, in the front, never in the back', (_, props, id) => {
    const { container } = render(<Card card={{ title: 'T' }} testId="x" {...props} />)
    expect(container.querySelector('.pg-card__front .gc-footer')).toContainElement(screen.getByTestId(id))
    expect(container.querySelector('.pg-card__back button')).toBeNull()
  })
})


describe('CardButtons — v1.16.0 previewIconOnly', () => {
  it('with an action: the (i) is the small icon button, no label', () => {
    render(<CardButtons name="c" onPreviewClick={() => {}} onPreview={() => {}} flagInformationCard previewIconOnly
      onAction={() => {}} actionLabel="Start" actionIcon="fa-play" testId="s" />)
    const info = screen.getByTestId('s-info')
    expect(info.className).toContain('gc-footer__btn--icon')
    expect(info.querySelector('.gc-footer__btn-label')).toBeNull()
  })
  it('information card without an action: the small icon too; without the flag the labelled (i) stays', () => {
    const { unmount } = render(<CardButtons name="c" onPreviewClick={() => {}} onPreview={() => {}}
      flagInformationCard previewIconOnly testId="s" />)
    expect(screen.getByTestId('s-info').className).toContain('gc-footer__btn--icon')
    unmount()
    render(<CardButtons name="c" onPreviewClick={() => {}} onPreview={() => {}} flagInformationCard testId="s" />)
    expect(screen.getByTestId('s-info').className).not.toContain('gc-footer__btn--icon')
  })
  it('Card passes previewIconOnly down to its buttons', () => {
    render(<Card card={{ title: 'Stats' }} onPreview={() => {}} flagInformationCard previewIconOnly testId="k" />)
    expect(screen.getByTestId('k-info').className).toContain('gc-footer__btn--icon')
  })
})
