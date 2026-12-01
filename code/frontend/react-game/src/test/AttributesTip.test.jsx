import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import en from '../i18n/en.json'
import it_ from '../i18n/it.json'

/* v1.16.0 — the tip of the Attributes page opened by the (i) of the start-match Character card. */
vi.mock('../i18n/context', () => ({
  useTranslation: () => ({ t: k => (k === 'tips.bonuses' ? en.tips.bonuses : k), lang: 'en', setLang: vi.fn() }),
}))
import Card from '../components/layout/Card'
import { buildCharacterAttributesCard } from '../utils/loadoutCards'

beforeEach(() => { Element.prototype.scrollIntoView = vi.fn() })

describe('Attributes page tip (tips.bonuses)', () => {
  it('exists in EN and IT, two sentences each', () => {
    for (const text of [en.tips.bonuses, it_.tips.bonuses]) {
      expect(text).toBeTruthy()
      expect(text.split(/(?<=\.)\s+/).filter(Boolean)).toHaveLength(2)
    }
    expect(it_.tips.bonuses).toContain('personaggio che hai scelto')
  })

  it('the Attributes page (entityType bonuses) shows the tip link and opens it; the small card never does', () => {
    const card = buildCharacterAttributesCard(k => k)
    const { unmount } = render(<Card variant="page" card={card} entityType="bonuses" loading={false} />)
    fireEvent.click(screen.getByText('card.tip'))
    expect(screen.getByTestId('tip-note').textContent).toContain('values that define the character you chose')
    unmount()
    render(<Card card={card} entityType="bonuses" />)
    expect(screen.queryByText('card.tip')).toBeNull()
  })
})
