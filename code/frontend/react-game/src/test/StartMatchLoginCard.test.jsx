import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'

// v1.2.0 — the login card: "Logged" for a Google user (its (i) opens the player page), Login for a guest with Google
// on; v1.16.0: the left page always shows the story card, Login opens the Google button there on demand.

vi.mock('@/i18n/context', () => ({ useTranslation: () => ({ t: (k) => k, lang: 'en', setLang: vi.fn() }) }))
const ctx = vi.hoisted(() => ({ value: {} }))
vi.mock('@/features/guest-user/GuestUserContext', () => ({ useGuestUser: () => ctx.value }))
vi.mock('@/api/matches', () => ({ createMatch: vi.fn(), joinMatch: vi.fn(), startMatch: vi.fn() }))
vi.mock('@/api/stories', () => ({ getStoryDetail: vi.fn() }))
vi.mock('@/components/ui/TurnstileWidget', () => ({ default: () => null }))
vi.mock('@/context/PolicyBookContext', () => ({
  usePolicyBook: () => ({ policyBook: null, openPolicyBook: vi.fn(), closePolicyBook: vi.fn() }),
}))
const player = vi.hoisted(() => ({ open: vi.fn() }))
vi.mock('@/features/guest-user/usePlayerPage', () => ({
  default: () => ({ openPlayerPage: player.open, closePlayerPage: vi.fn() }),
}))
vi.mock('@/hooks/useAntibot', async (orig) => ({ ...(await orig()), default: () => ({ phase: 'ready', token: 'tok-cf', retry: vi.fn() }) }))
vi.mock('@/components/book/Book', () => ({ default: ({ left, right }) => <div>{left}{right}</div> }))
vi.mock('@/features/guest-user/GoogleSignInButton', () => ({
  default: ({ autoStart, compact }) => <div data-testid="google-signin" data-auto={String(!!autoStart)} data-compact={String(!!compact)} />,
}))
vi.mock('@/components/layout/Card', () => ({
  default: ({ variant, entityType, card, onPreview, onAction, actionLabel, onSelect, selectLabel, locked, lockedIcon, lockInfo,
    additionalCardClasses, extraContent, onClose }) =>
    variant === 'page' ? <div data-testid="page-card" data-img={card?.urlImage ?? ''}>{card?.title}{extraContent}
      {onClose && <button data-testid={`page-back-${entityType ?? 'page'}`} onClick={onClose}>back</button>}</div> : (
      <div data-testid={`cc-${entityType}`} data-locked={String(!!locked)} data-lock-info={lockInfo?.label ?? ''}
        data-lock-icon={lockedIcon ?? ''} data-img={card?.urlImage ?? ''} className={additionalCardClasses ?? ''}>
        <span>{card?.title}</span>
        {onPreview && <button data-testid={`preview-${entityType}`} onClick={onPreview}>i</button>}
        {onAction && <button data-testid={`action-${entityType}`} onClick={onAction}>{actionLabel}</button>}
        {onSelect && <button data-testid={`select-${entityType}`} onClick={onSelect}>{selectLabel}</button>}
        {extraContent}
      </div>
    ),
}))

import StartMatchFlow from '../features/start-match/StartMatchFlow'
import { getStoryDetail } from '@/api/stories'
import { act } from '@testing-library/react'

const STORY = { uuid: 's1', title: 'The Lost Crown', card: { title: 'The Lost Crown', urlImage: 'story.jpg' } }
const DETAIL = { ...STORY, classes: [{ uuid: 'cl1', name: 'Mage', card: {} }],
  characterTemplates: [{ uuid: 'ch1', name: 'Ranger', card: {} }], traits: [] }

const tree = () => <MemoryRouter><StartMatchFlow story={STORY} storyId="s1" /></MemoryRouter>
async function renderFlow() {
  getStoryDetail.mockResolvedValue(DETAIL)
  const utils = render(tree())
  await act(async () => {})
  return utils
}
/** The left page shown: the story card unless a page covers it (it stays mounted, hidden). */
const shownLeft = () => screen.getAllByTestId('page-card').find(el => !el.closest('[hidden]'))

describe('StartMatchFlow v1.2.0 — login card', () => {
  const openPlayer = player.open
  beforeEach(() => vi.clearAllMocks())

  it('a Google user: name, picture, an (i) that opens /player; the story stays on the left page', async () => {
    ctx.value = { isGoogleUser: true, googleEnabled: true,
      user: { userUuid: 'u1', accessToken: 'tok', displayName: 'Mario Rossi', pictureUrl: 'p=s96-c' } }
    await renderFlow()
    const login = screen.getByTestId('cc-login')
    expect(login).toHaveTextContent('Mario Rossi')
    expect(login.dataset.img).toBe('p=s256-c')
    expect(login.dataset.locked).toBe('false')
    expect(login.className).toBe('pg-card--logged')
    expect(screen.queryByTestId('select-login')).toBeNull()
    expect(shownLeft()).toHaveTextContent('The Lost Crown')
    fireEvent.click(screen.getByTestId('preview-login'))
    expect(openPlayer).toHaveBeenCalled()
    expect(screen.queryByTestId('account-hint')).toBeNull()
  })

  it('v1.16.0 — a guest with Google on: the hint and Login; the story card on the left, no Google button until Login', async () => {
    ctx.value = { isGoogleUser: false, googleEnabled: true, user: { userUuid: 'u1', accessToken: 'tok' } }
    const { rerender } = await renderFlow()
    const login = screen.getByTestId('cc-login')
    expect(login).toHaveTextContent('book.guest')
    expect(login.dataset.locked).toBe('false')
    expect(screen.getByTestId('account-hint')).toHaveTextContent('startMatch.accountHint')
    expect(login.dataset.img).toBe('')
    expect(login.className).toBe('pg-card--login-guest')
    expect(screen.queryByTestId('preview-login')).toBeNull()
    expect(screen.getByTestId('select-login')).toHaveTextContent('book.login')
    // no unasked guest page: the story card, and Google is not loaded
    expect(shownLeft()).toHaveTextContent('The Lost Crown')
    expect(screen.queryByTestId('google-signin')).toBeNull()
    // Login: the guest page on the left, with the story artwork and the Google button started at once
    fireEvent.click(screen.getByTestId('select-login'))
    expect(openPlayer).not.toHaveBeenCalled()
    expect(shownLeft()).toHaveTextContent('book.guest')
    expect(shownLeft().dataset.img).toBe('story.jpg')
    expect(screen.getAllByTestId('google-signin')).toHaveLength(1)
    expect(shownLeft().querySelector('[data-testid="google-signin"]').dataset.auto).toBe('true')
    expect(screen.queryByRole('alert')).toBeNull()
    // the login is done: the page closes, the card is "Logged"
    ctx.value = { ...ctx.value, isGoogleUser: true, user: { userUuid: 'u1', accessToken: 'tok', displayName: 'Mario' } }
    rerender(tree())
    expect(shownLeft()).toHaveTextContent('The Lost Crown')
    expect(screen.queryByTestId('google-signin')).toBeNull()
    expect(screen.getByTestId('cc-login').className).toBe('pg-card--logged')
  })

  it('the guest page\'s back arrow closes it without a login', async () => {
    ctx.value = { isGoogleUser: false, googleEnabled: true, user: { userUuid: 'u1', accessToken: 'tok' } }
    await renderFlow()
    fireEvent.click(screen.getByTestId('select-login'))
    fireEvent.click(screen.getByTestId('page-back-login'))
    expect(shownLeft()).toHaveTextContent('The Lost Crown')
    expect(screen.queryByTestId('google-signin')).toBeNull()
  })

  it('v1.14.0 — on mobile the guest page opens in the top card with its Google button (no modal)', async () => {
    const getOrCreateInstance = vi.fn()
    window.bootstrap = { Modal: { getOrCreateInstance } }
    const mm = window.matchMedia
    window.matchMedia = vi.fn(() => ({ matches: true }))
    try {
      ctx.value = { isGoogleUser: false, googleEnabled: true, user: { userUuid: 'u1', accessToken: 'tok' } }
      await renderFlow()
      fireEvent.click(screen.getByTestId('select-login'))
      expect(getOrCreateInstance).not.toHaveBeenCalled()
      expect(shownLeft().querySelector('[data-testid="google-signin"]').dataset.auto).toBe('true')
    } finally {
      window.matchMedia = mm
      delete window.bootstrap
    }
  })

  it('v1.8.0 — a refused Google login is said on the guest page', async () => {
    ctx.value = { isGoogleUser: false, googleEnabled: true, authError: 'EMAIL_DOMAIN_NOT_ALLOWED',
      user: { userUuid: 'u1', accessToken: 'tok' } }
    await renderFlow()
    expect(screen.queryByRole('alert')).toBeNull()
    fireEvent.click(screen.getByTestId('select-login'))
    // the mocked t answers the key itself: an untranslated code reads as the generic failure
    expect(screen.getByRole('alert')).toHaveTextContent('auth.errors.GOOGLE_LOGIN_FAILED')
  })

  it('a guest with Google off keeps the locked card', async () => {
    ctx.value = { isGoogleUser: false, googleEnabled: false, user: { userUuid: 'u1', accessToken: 'tok' } }
    await renderFlow()
    expect(screen.getByTestId('cc-login').dataset.lockInfo).toBe('book.guestLock')
    expect(screen.queryByTestId('select-login')).toBeNull()
    expect(screen.queryByTestId('account-hint')).toBeNull()
  })
})
