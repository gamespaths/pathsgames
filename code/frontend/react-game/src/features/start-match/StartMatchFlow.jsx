import { useState, useEffect, useLayoutEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from '@/i18n/context'
import { useGuestUser } from '@/features/guest-user/GuestUserContext'
import usePlayerPage from '@/features/guest-user/usePlayerPage'
import GoogleSignInButton from '@/features/guest-user/GoogleSignInButton'
import { authErrorText } from '@/features/guest-user/UserAccountPanel'
import { usePolicyBook } from '@/context/PolicyBookContext'
import { useAnimationSettings } from '@/context/AnimationContext'
import Book from '@/components/book/Book'
import { PageFocusBlock } from '@/components/book/PageFocus'
import Card from '@/components/layout/Card'
import LoadingCard from '@/components/layout/LoadingCard'
import ErrorCard from '@/components/layout/ErrorCard'
import DealtList from '@/components/layout/DealtList'
import FadeIn, { previewKey } from '@/components/layout/FadeIn'
import TurnstileWidget from '@/components/ui/TurnstileWidget'
import AntibotSuccess from '@/components/ui/AntibotSuccess'
import useAntibot, { useAntibotSuccess } from '@/hooks/useAntibot'
import useBookTurn from '@/hooks/useBookTurn'
import { TURNSTILE_APPEARANCE } from '@/utils/turnstile'
import { getStoryDetail } from '@/api/stories'
import {
  buildCharacterAttributesCard, buildErrorCard, buildGoogleLoginCard, buildLoginCard, buildPhaseCard,
  buildStatisticsCard, buildTermsCard,
} from '@/utils/loadoutCards'
import { buildConfigStatistics, getNonZeroStats } from '@/utils/bonusStats'
import { traitBudgetItems, traitCostItems } from '@/utils/traitBudget'
import { mobileTurnBusy, scrollBookToTop } from '@/features/gameplay/js/mobileView'
import ConfigView from '@/features/start-book/ConfigView'
import OptionPicker, { isOptionSelected, optionLockInfo, optionLockMessage } from '@/features/start-book/OptionPicker'
import { getOptionsForType, selectedEntityForType } from '@/features/start-book/startBookOptions'
import { applyOptionChoice, buildInitialConfig, remapConfig } from '@/features/start-book/loadoutConfig'
import useMatchStart, { PHASES, activePhaseIndex } from './useMatchStart'

/* StartMatchFlow — v1.16.0: the single start page (detail load, loadout picker, antibot, seven cards, Start); after
   Start the seven stay locked ("Starting") and the three phase cards follow (useMatchStart). */

const PHASE_STATUS_ICON = Object.freeze({
  pending: 'fas fa-hourglass-half',
  inProgress: 'fas fa-spinner fa-spin',
  complete: 'fas fa-check',
  failed: 'fas fa-exclamation-triangle',
})

/** The antibot note in the story card's text (its widget, its error), else null. */
function antibotNote() {
  return document.querySelector('.start-match-story .start-match-note')
}

/** `el` into view: smooth unless reduced motion, skipped while a phone page turn lands the scroll itself. */
function scrollSoftly(el, block, reduced) {
  if (mobileTurnBusy()) return
  el?.scrollIntoView?.({ block, behavior: reduced ? 'auto' : 'smooth' })
}

export default function StartMatchFlow({ storyId = null, story: hint = null }) {
  const navigate = useNavigate()
  const { t, lang } = useTranslation()
  const anim = useAnimationSettings()
  const { openPolicyBook } = usePolicyBook()
  const { user, isGoogleUser, googleEnabled, authError } = useGuestUser()
  const { openPlayerPage } = usePlayerPage()
  // Always challenge (cookie:false): the backend consumes a fresh single-use token on match creation.
  const gate = useAntibot({ cookie: false })
  const successShown = useAntibotSuccess(gate.phase)
  const { pageKey, direction, turnTo } = useBookTurn()
  const uuid = storyId ?? hint?.uuid ?? null

  const [detail, setDetail] = useState(null)
  const [loadingDetail, setLoadingDetail] = useState(true)
  const [failed, setFailed] = useState(false)
  const [config, setConfig] = useState(() => buildInitialConfig(hint))
  const [selectionType, setSelectionType] = useState(null) // the picker on the right page
  const [detailType, setDetailType] = useState(null) // a single option's detail on the right page
  const [preview, setPreview] = useState(null) // { card, entity?, type, lockedReason?, statItemsToPageContent?, loginPage? }
  const [termsAccepted, setTermsAccepted] = useState(true)
  const activeStory = detail ?? hint
  const flow = useMatchStart({ story: activeStory, config, user, gate, t })
  const { phase, started } = flow
  const startedRef = useRef(started)
  startedRef.current = started
  const loadedRef = useRef(false)
  const rightRef = useRef(null)

  // The detail: the loading page on the first load only; a language change remaps before Start, nothing after it.
  useEffect(() => {
    if (!uuid) {
      setFailed(true)
      setLoadingDetail(false)
      return undefined
    }
    if (startedRef.current) return undefined
    let cancelled = false
    const first = !loadedRef.current
    const apply = data => {
      if (cancelled) return
      if (!first) {
        if (data && !startedRef.current) {
          setDetail(data)
          setConfig(prev => remapConfig(prev, data))
        }
        return
      }
      // The Home's summary is enough to start; a direct load has nothing to show.
      const source = data ?? hint
      if (!source) {
        setFailed(true)
        return
      }
      setDetail(source)
      setConfig(buildInitialConfig(source))
    }
    getStoryDetail(uuid, lang)
      .then(apply, () => apply(null))
      .finally(() => {
        if (cancelled) return
        loadedRef.current = true
        setLoadingDetail(false)
      })
    return () => { cancelled = true }
  }, [uuid, lang]) // eslint-disable-line react-hooks/exhaustive-deps

  // v1.8.0 — the Google login page is done once the guest became a Google user: the story card again.
  const loginPageOpen = Boolean(preview?.loginPage)
  useEffect(() => {
    if (!isGoogleUser || !loginPageOpen) return
    setPreview(null)
    turnTo('fade')
  }, [isGoogleUser, loginPageOpen, turnTo])

  // Created: into the game, replacing this entry (Back from the game lands on the Home).
  useEffect(() => {
    if (phase !== 'created') return
    navigate(`/play/${uuid}`, { replace: true, state: { matchUuid: flow.match?.uuid } })
  }, [phase]) // eslint-disable-line react-hooks/exhaustive-deps

  // The active phase card in view (desktop: the cards' scroller, phones: the window); it is dealt only once on screen.
  // A retry's re-challenge brings the antibot note up instead, its pass the creating card back.
  const activeIndex = activePhaseIndex(phase, flow.failedPhase)
  const scrollTarget = phase === 'antibot' ? 'antibot' : PHASES[activeIndex] ?? null
  useEffect(() => {
    if (!scrollTarget) return
    if (scrollTarget === 'antibot') scrollSoftly(antibotNote(), 'center', anim.reduced)
    else scrollSoftly(rightRef.current?.querySelector(`.start-match-phase--${scrollTarget}`), 'nearest', anim.reduced)
  }, [scrollTarget, anim.reduced])

  // A check that runs again or fails needs the story card (its widget, its error): any open sub-page closes, before paint.
  useLayoutEffect(() => {
    if (gate.phase === 'ready' || !(preview || selectionType || detailType)) return
    setPreview(null)
    setSelectionType(null)
    setDetailType(null)
    turnTo('fade')
  }, [gate.phase]) // eslint-disable-line react-hooks/exhaustive-deps

  if (loadingDetail || failed) {
    const left = hint?.card
      ? <Card variant="page" card={hint.card} loading={false} story={hint} entityType="story" />
      : failed
        ? <Card variant="page" card={buildErrorCard(t)} entityType="error" loading={false} />
        : <LoadingCard story={null} />
    const right = failed
      ? <ErrorCard message={t('errors.storyNotFound')} onClose={() => navigate('/')} />
      : <LoadingCard story={hint} />
    return <Book left={left} right={right} pageKey={pageKey} direction={direction} coverTitle={hint?.title} />
  }

  /** The (i) lens: the page on the left (phones: the top card, the screen back to the very top), faded in. */
  function openPreview(next) {
    setPreview(next)
    turnTo('fade')
    if (next) scrollBookToTop()
  }

  /** Any back or close: out of the picker, the single-option detail or the preview, back to the cards. */
  function closeSubPage() {
    const picker = Boolean(selectionType)
    setPreview(null)
    setSelectionType(null)
    setDetailType(null)
    turnTo(picker ? 'back' : 'fade')
  }

  /** Start: an open preview (the attributes or the login page) closes first, the story card holds the antibot. */
  function handleStart() {
    if (preview || selectionType || detailType) closeSubPage()
    flow.start()
  }

  /** A trait's page badges: its budgeted cost first, then its stats (the picker's order). */
  function traitPageStats(trait) {
    return traitCostItems(trait, t, config.difficulty).concat(getNonZeroStats(trait, 'trait', t))
  }

  // "Change" (or its (i)): the picker on the right, the selected option previewed on the left (traits: the first).
  function handleChangeFromConfig(type) {
    setSelectionType(type)
    turnTo('forward')
    const entity = selectedEntityForType(type, config)
    setPreview(entity
      ? { card: entity.card, entity, type, statItemsToPageContent: type === 'trait' ? traitPageStats(entity) : undefined }
      : null)
  }

  // The (i) of a single option: its detail on the right page, in place of the cards.
  function handleInfoFromConfig(type) {
    if (!selectedEntityForType(type, config)) return
    setDetailType(type)
    turnTo('fade')
  }

  function handlePickerPreview(entity, type, lockedReason, statItemsToPageContent) {
    openPreview(entity ? { card: entity.card, entity, type, lockedReason, statItemsToPageContent } : null)
  }

  // Step 23 — traits toggle and the list stays open; any other pick closes the picker.
  function handleSelect(opt) {
    const type = selectionType
    setConfig(prev => applyOptionChoice(prev, type, opt, activeStory))
    if (type === 'trait') return
    setSelectionType(null)
    setPreview(null)
    turnTo('back')
  }

  /** v1.16.0 — the picker's option on the left page: "Select" (traits: "Remove" once chosen), its lock with the reason. */
  function previewChoiceProps() {
    if (!selectionType || !preview?.entity || preview.type !== selectionType) return {}
    const option = preview.entity
    const selected = selectionType === 'trait' ? config.traits : config[selectionType]
    const chosen = isOptionSelected(selectionType, option, selected)
    if (chosen && selectionType !== 'trait') return {}
    const lock = chosen ? null : optionLockInfo({ type: selectionType, option, selected, config, story: activeStory, t })
    if (lock) {
      const reason = optionLockMessage(lock, t)
      return { locked: true, lockInfo: { ...lock, label: reason }, lockedReason: reason }
    }
    return { onSelect: () => handleSelect(option), selected: chosen,
      selectLabel: t(chosen ? 'book.remove' : 'book.select') }
  }

  const statistics = buildConfigStatistics(config, t)
  const statisticsCard = buildStatisticsCard(t, statistics, activeStory)
  const selectedTraits = Array.isArray(config.traits) ? config.traits : []
  const budgetItems = traitBudgetItems(config.difficulty, selectedTraits, t)
  const attributesStats = statistics.concat(budgetItems)

  // After Start the seven cards stay (same keys, no new deal), locked: a spinner while starting, a lock on an error.
  const startedLock = started ? {
    locked: true,
    lockedIcon: phase === 'error' ? 'fas fa-lock' : 'fas fa-spinner fa-spin',
    lockInfo: { kind: 'phase', label: t(phase === 'error' ? 'book.locked' : 'startMatch.phaseStarting') },
    onPreview: undefined, onAction: undefined, onSelect: undefined, flagInformationCard: false,
  } : null
  // Before Start, while the antibot checks: the same lock ("Checking"), nothing pressed against the running widget.
  const checkingLock = !started && gate.phase === 'checking' ? {
    locked: true, lockedIcon: 'fas fa-spinner fa-spin',
    lockInfo: { kind: 'phase', label: t('startMatch.phaseChecking') },
    onPreview: undefined, onAction: undefined, onSelect: undefined, flagInformationCard: false,
  } : null
  const cardLock = startedLock ?? checkingLock

  // Start: hidden while the antibot checks, "Locked" after an antibot error and until the terms are accepted.
  let startProps = {}
  if (gate.phase === 'error') {
    startProps = { locked: true, lockInfo: { kind: 'start', label: t('book.locked') }, lockedReason: t('antibot.error') }
  } else if (gate.phase === 'ready' && !termsAccepted) {
    startProps = { locked: true, lockInfo: { kind: 'start', label: t('book.locked') },
      lockedReason: t('startMatch.acceptTermsFirst') }
  } else if (gate.phase === 'ready') {
    startProps = { onAction: handleStart, actionLabel: t('book.start'), actionIcon: 'fa-play' }
  }

  // The player card: Google user "Logged", guest Login (v1.16.0: Google button on the left, on demand), else locked.
  const authErrorMessage = authErrorText(t, authError)
  const googleLoginPanel = (
    <>
      <GoogleSignInButton autoStart />
      {authErrorMessage && (
        <p className="user-account-panel__error" role="alert">
          <i className="fas fa-exclamation-triangle me-1" />{authErrorMessage}</p>
      )}
    </>
  )
  const storyCard = activeStory?.card ?? {}
  const guestPageCard = { ...buildLoginCard(t), urlImage: storyCard.urlImage ?? null,
    styleImageLarge: storyCard.styleImageLarge, copyrightText: storyCard.copyrightText,
    linkCopyright: storyCard.linkCopyright }
  let loginCard
  if (isGoogleUser) {
    loginCard = <Card key="login" card={buildGoogleLoginCard(t, user)} entityType="login" label={t('book.login')}
      story={activeStory} onPreview={() => openPlayerPage()} flagInformationCard additionalCardClasses="pg-card--logged"
      {...cardLock} />
  } else if (googleEnabled) {
    loginCard = <Card key="login" card={{ ...buildLoginCard(t), urlImage: null }} entityType="login"
      label={t('book.login')} story={activeStory}
      onSelect={() => openPreview({ card: guestPageCard, type: 'login', loginPage: true })}
      selectLabel={t('book.login')} selectIcon="fa-sign-in-alt" additionalCardClasses="pg-card--login-guest"
      extraContent={<p className="start-match-account-hint" data-testid="account-hint">
        <i className="fas fa-user-check me-1" />{t('startMatch.accountHint')}</p>}
      {...cardLock} />
  } else {
    loginCard = <Card key="login" card={buildLoginCard(t)} entityType="login" label={t('book.login')}
      story={activeStory} locked lockInfo={{ kind: 'login', label: t('book.guestLock') }}
      onPreview={() => openPreview({ card: buildLoginCard(t), type: 'login' })} {...cardLock} />
  }

  const phaseStatus = i => (phase === 'error' && PHASES[i] === flow.failedPhase ? 'failed'
    : i < activeIndex ? 'complete' : i === activeIndex ? 'inProgress' : 'pending')
  const phaseLabel = status => (status === 'inProgress' && flow.countdown > 0
    ? `${t('startMatch.phaseInProgress')} (${flow.countdown})`
    : t(`startMatch.phase${status.charAt(0).toUpperCase()}${status.slice(1)}`))

  const cards = (
    <DealtList className="selection-list">
      <ConfigView config={config} story={activeStory} lock={cardLock}
        onChangeClick={handleChangeFromConfig} onInfoClick={handleInfoFromConfig} />
      {loginCard}
      <Card key="terms" card={buildTermsCard(t)} entityType="terms" label={t('book.terms')} story={activeStory}
        onPreview={() => openPolicyBook('terms')}
        onSelect={() => setTermsAccepted(v => !v)}
        selectLabel={termsAccepted ? t('book.accepted') : t('book.accept')}
        selected={termsAccepted} testId="terms" {...cardLock} />
      <Card key="stats" card={statisticsCard} entityType="bonuses" story={activeStory}
        statistics={statistics} flagShowFullStatistics bonusBadgeListLittleIntoImage flagInformationCard previewIconOnly
        additionalCardClasses="pg-card--loadout-stats"
        onPreview={() => openPreview({ card: buildCharacterAttributesCard(t), type: 'bonuses',
          statItemsToPageContent: attributesStats })}
        testId="match-start" {...startProps} {...cardLock} />
      {started && PHASES.map((p, i) => {
        const status = phaseStatus(i)
        const failedCard = status === 'failed'
        return (
          <Card key={p} card={buildPhaseCard(p, t(`startMatch.phaseTitle.${p}`))} entityType="phase" story={activeStory}
            locked lockedIcon={PHASE_STATUS_ICON[status]} lockInfo={{ kind: 'phase', label: phaseLabel(status) }}
            lockedReason={failedCard ? flow.errorMsg || undefined : undefined}
            actionsList={failedCard
              ? [{ label: t('startMatch.retry'), icon: 'fa-sync-alt', onAction: flow.retry, testId: 'match-retry' }]
              : []}
            actionListClass={failedCard ? 'display-grid2' : null}
            additionalCardClasses={`pg-card--phase pg-card--phase-${status} start-match-phase--${p}`} />
        )
      })}
    </DealtList>
  )

  let right
  if (detailType) {
    const entity = selectedEntityForType(detailType, config)
    right = (
      <div className="card-preview-overlay">
        <Card variant="page" card={entity?.card} entity={entity} entityType={detailType} loading={false}
          story={activeStory} onClose={closeSubPage} />
      </div>
    )
  } else if (selectionType) {
    right = (
      <OptionPicker type={selectionType} options={getOptionsForType(selectionType, activeStory)}
        selected={selectionType === 'trait' ? config.traits : config[selectionType]}
        story={activeStory} config={config} onSelect={handleSelect} onBack={closeSubPage}
        onPreview={handlePickerPreview} />
    )
  } else {
    right = <div className="start-match-right" ref={rightRef}><div className="start-match-cards">{cards}</div></div>
  }

  // Left card text: antibot (its widget always mounted: an unmount stops the token refresh), success line, start error.
  const note = (
    <div className="start-match-note" data-testid="start-match-note">
      {gate.phase === 'checking' && (
        <div className="turnstile-checking"><i className="fas fa-spinner fa-spin me-2" />{t('antibot.verifying')}</div>
      )}
      {gate.phase === 'error' && (
        <div className="start-match-note__error" role="alert">
          <p><i className="fas fa-exclamation-triangle me-2" />{t('antibot.error')}</p>
          <button type="button" className="btn-start-game" onClick={gate.retry} data-testid="antibot-retry">
            <i className="fas fa-sync-alt me-2" />{t('startMatch.retry')}
          </button>
        </div>
      )}
      <div className="start-match-antibot" hidden={gate.phase === 'ready'}>
        <TurnstileWidget key={gate.attempt} appearance={TURNSTILE_APPEARANCE.config}
          onSuccess={gate.onSuccess} onError={gate.onError} onExpire={gate.onExpire}
          onBeforeInteractive={() => scrollSoftly(antibotNote(), 'center', anim.reduced)} />
      </div>
      {successShown && <AntibotSuccess />}
      {phase === 'error' && (
        <div className="start-match-note__error" role="alert" data-testid="match-error">
          <p><i className="fas fa-exclamation-triangle me-2" />{t('startMatch.error')}</p>
          {flow.errorMsg && <p className="start-match-error-detail">{flow.errorMsg}</p>}
        </div>
      )}
    </div>
  )

  // Back: out of the picker or detail, else Home; none from Start on (the navbar still leaves).
  const onStoryBack = started ? undefined : (selectionType || detailType) ? closeSubPage : () => navigate('/')
  // The story card stays mounted (hidden) under a preview or the login page: the widget lives in its text.
  const left = (
    <>
      {/* v1.16.0 — phones keep the story card shown while it holds the antibot widget or its error (no page focus). */}
      <PageFocusBlock active={gate.phase !== 'ready'} />
      <div className="start-match-story" hidden={!!preview}>
        <Card variant="page" card={activeStory.card} story={activeStory} entityType="story" loading={false}
          onClose={onStoryBack} afterDescription={note} />
      </div>
      {preview && (
        <FadeIn key={previewKey({ type: preview.type, card: preview.card })}>
          <Card variant="page" loading={false} card={preview.card} entity={preview.entity} entityType={preview.type}
            story={activeStory} onClose={closeSubPage} lockedReason={preview.lockedReason}
            statItemsToPageContent={preview.statItemsToPageContent}
            extraContent={preview.loginPage ? googleLoginPanel : null}
            testId="picker-preview" {...previewChoiceProps()} />
        </FadeIn>
      )}
    </>
  )

  return (
    <Book coverTitle={activeStory?.title} stageClass="start-match-stage" wrapperClass="book-wrapper start-match-wrapper"
      pageKey={pageKey} direction={direction} left={left} right={right} />
  )
}
