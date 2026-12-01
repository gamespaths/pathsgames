import CardCreditsBar from './CardCreditsBar'
import { safeExternalUrl } from '@/utils/safeUrl'
import { useTranslation } from '../../i18n/context'
import BonusBadgeList from '../ui/BonusBadgeList'
import CardImage from './CardImage'
import SafeHtml from '../ui/SafeHtml'
import { getNonZeroStats, STAT_CATEGORY_ORDER } from '../../utils/bonusStats'
import { useState } from 'react'
import CardButtons from './CardButtons'
import CardBack from './CardBack'
import TipNote from '../ui/TipNote'
import { isTutorialStory } from '../../constants/features'
import { CREDIT_ICONS, creditNotes, creditText } from '../../utils/cardCredits'
import { usePolicyBook } from '../../context/PolicyBookContext'
import { usePlayState } from '../../features/gameplay/play/PlayContext'
import { usePageSide } from '../book/PageSide'
import { usePageFocus } from '../book/PageFocus'
import { useMobileViewport } from '../../features/gameplay/js/mobileView'
import { hasClickableAction } from './CardButtons'

/**
 * Card — unified card component (formerly GameCard + GameCardWrapper).
 * Layout: golden title bar (text + magnifier), full-width image,
 * parchment footer with action button.
 *
 * variant="little"  → compact grid card (pg-card--grid)
 * variant="medium"  → medium card
 * variant="big"     → tall portrait card (2:3 ratio)
 * variant="page"    → book reading page (parchment description, no footer)
 * Step 14 — every non-page variant has two faces: today's content on the front, CardBack behind.
 * Step 15 — `playId` names what the card plays: lifted while played, the other small cards dim and fall.
 * v1.16.0 — a page card on the right page of a phone repeats its buttons under the title (one shared state).
 *
 * Card is a "dumb" display component: callers pass card/name/icon/onSelect/
 * onAction/onPreview … directly. 
 */
export default function Card({
  /* variant */
  variant = 'little',

  /* primary data */
  card,
  story = null,

  /* overrides / standalone props */
  label,
  urlImage: urlImageProp,
  imageAlt = '',
  icon: iconProp,
  name: nameProp,
//  value = '',
  linkCopyright: linkProp,

  /* state */
  disabled,
  selected,
  locked, lockedIcon='fas fa-lock ',
  lockedReason,lockInfo,
  showLinkCopyright = false,

  /* actions */
  onSelect,
  selectLabel = 'Select',
  selectIcon = null, // Step 40 — replaces the default hand glyph of the select button
  onAction,
  actionLabel = 'Change',
  actionIcon = 'fa-sync-alt',
  actionOnlyIfPreview = false, actionLabelChildren=null,
  onPreview, hidePreview = false,
  infoLabel, infoIconClassName, infoLabelClassName,

  // Extra footer buttons beside the main action: [{ label, icon, onAction }], in order.
  actionsList=[],actionListClass=null,

  /* extra overlay content */
  childrenIntoImage,
  children,

  statistics, flagShowFullStatistics=false,
  /* Badges that ride in the TITLE whatever flagShowFullStatistics does with `statistics`. */
  titleStatistics=null,
  /* v0.35.2 — keep the badges whose value is zero. Off by default, because a zero stat is
     usually noise; a bag is the exception, where "0 items, 0/30" is the whole news. */
  bonusBadgeShowZeros=false,
  bonusBadgeListLittleTitle=true, bonusBadgeListLittleIntoImage=false, bonusBadgeListLittleDesc=false,
  flagInformationCard=false,
  previewIconOnly=false, // v1.16.0: the (i) always as the small icon button (as on the terms card)

  /* page variant (variant="page" — the book reading page) */
  loading, onClose, onForward, entity, entityType,
  extraContent=null, extraContentClassName=null, statItemsToPageContent=null, descriptionTag=false,
  titleTag: TitleTag = 'h2', // step 14: the Home's intro page is the page's h1
  afterDescription = null, // step 14: shown right under the description text (the Home's anti-bot result)
  positionBonusBadge = 'overlay', /* 'desc' | 'overlay' | 'extra' */
  additionalCardClasses,
  testId, // base of the footer buttons' data-testid (see CardButtons)
  playId = null, // step 15: e.g. `movement:<uuid>`; its main action (or "Do") plays the card
  pageFocus = true, // v1.16.0: false = its arrows never hide the left page on phones (the map's own location)
}) {
  //if (lockInfo) { console.log(card.title,"lockInfo",lockInfo);} 
  const { t } = useTranslation()
  const isPage = variant === 'page'
  const [previewOpened, setPreviewOpened] = useState(false);
  // v1.16.0 — lifted from CardButtons: both bars of a page card show one spinner and run one call.
  const [actionStarted, setActionStarted] = useState(false)
  const playClass = playClassOf(usePlayState(), playId, isPage)
  const side = usePageSide()
  // v1.16.0 — a big card of the right page with a page arrow: phones show that page alone (Book).
  usePageFocus(pageFocus && isPage && side === 'right' && Boolean(onClose || onForward))

  function onPreviewClick(e) {
    e.stopPropagation();
    if (onPreview) {
      setPreviewOpened(true);
      onPreview();
    }
  }

  const urlImage      = urlImageProp ?? card?.urlImage ?? card?.alternativeImage ?? null
  const icon          = iconProp      ?? card?.awesomeIcon ?? 'fas fa-info'
  const name          = nameProp      ?? card?.title     ?? card?.name ?? card?.title ?? entity?.name ?? "-"
  const linkCopyright = safeExternalUrl(linkProp ?? card?.linkCopyright ?? null)
  const pageDesc  = card?.description ?? entity?.description ?? null
  const isDisabled = disabled || locked
  const isBig      = variant === 'big'
  const isSmall    = variant === 'small'
  const styleDetail = card?.styleDetail ?? ''
  const sizedImageStyle = isBig
    ? (card?.styleImageLarge ?? '')
    : variant === 'medium'
      ? (card?.styleImageMedium ?? '')
      : (card?.styleImageLittle ?? '')
  const imageClassName = [styleDetail, sizedImageStyle].filter(Boolean).join(' ')
  const statItemsReal = statItemsToPageContent ?? getNonZeroStats(entity, entityType, t).map(s => ({
    key: s.key,
    label: STAT_CATEGORY_ORDER.includes(s.key)
      ? t(`book.stats.totals.${s.key}`)
      : t(`book.stats.${s.key}`) ,
    value: s.value,
  }))
  const bonusBadgeNode = isPage && statItemsReal != null && statItemsReal.length > 0
    ? <BonusBadgeList items={statItemsReal} className="book-page-stats" lockedReason={lockedReason}
        littleVersion={bonusBadgeListLittleDesc} showZeros={bonusBadgeShowZeros} />
    : null

  /* ── copyright view link (PolicyBook credits) ── */
  const viewLink = linkCopyright && showLinkCopyright && !isDisabled && (
    <a
      href={linkCopyright}
      target="_blank"
      rel="noopener noreferrer"
      className="credits-view-btn"
      onClick={e => e.stopPropagation()}
    >
      <i className="fas fa-external-link-alt me-1" />{ card?.description ?? t('card.viewOriginal')}
    </a>
  )

  /* ── entityType badge (shown on hover, non-page cards) ── */
  const typeBadgeLabel = entityType
    ? (() => { const k = `book.${entityType}`; const tr = t(k); return tr === k ? entityType : tr })()
    : null

  /* ── Step 40 tip: page cards only, a type without a text shows nothing ── */
  const tipKey = entityType ? `tips.${entityType}` : null
  const tipText = isPage && tipKey ? (() => { const tr = t(tipKey); return tr === tipKey ? null : tr })() : null
  const tipCardKey = `${entityType ?? ''}|${card?.uuid ?? card?.title ?? ''}`
  const [tipState, setTipState] = useState({ key: tipCardKey, open: null, kind: 'tip', focus: 0 })
  const tipSameCard = tipState.key === tipCardKey
  // Step 42 — the tip area also shows the story / image credit the footer link opened.
  const { openPolicyBook } = usePolicyBook()
  const notes = isPage ? creditNotes(card, story, t) : {}
  const noteKind = tipSameCard ? tipState.kind : 'tip'
  const credit = noteKind === 'tip' ? null : notes[noteKind]
  const noteText = noteKind === 'tip' ? tipText : credit?.text
  const tipOpen = !!noteText && (tipSameCard && tipState.open !== null ? tipState.open : isTutorialStory(story))
  const openNote = kind => setTipState(s => ({ key: tipCardKey, open: true, kind,
    focus: (s.key === tipCardKey ? s.focus : 0) + 1 }))
  const openTip = () => openNote('tip')
  const hideTip = () => setTipState({ key: tipCardKey, open: false, kind: noteKind, focus: 0 })
  const noteLink = credit?.url ? { href: credit.url, label: creditText(t, 'card.openLink'),
    onOpen: credit.policy ? () => openPolicyBook(credit.policy) : null } : null

  const buttonProps = {
    isPage, name: name ?? label, onPreviewClick,
    locked, lockedReason, lockInfo, lockedIcon,
    onSelect, selected, selectLabel, selectIcon,
    onAction, actionLabel, actionIcon, actionOnlyIfPreview, actionLabelChildren,
    onPreview, previewOpened, hidePreview, flagInformationCard, previewIconOnly,
    infoLabel, infoIconClassName, infoLabelClassName,
    actionsList, actionListClass, testId, playId, playImage: urlImage,
    actionStarted, setActionStarted,
  }
  // Only a big card of the right page (shown below on phones) with something to press: never a lock or an (i) alone.
  const topButtons = isPage && side === 'right' && hasClickableAction(buttonProps)

  const cardClasses = isPage? " book-page-content " : [
    'pg-card',
    isBig ? 'card-big' : isSmall ? 'pg-card--small' : 'pg-card--grid',
    //isDisabled ? 'config-card-disabled' : '',
    selected    ? 'config-card-selected' : '',
  ].filter(Boolean).join(' ')
  
  const content = (
    <>
      {isPage && loading && (
        <div className="book-page-loading">
          <i className="fas fa-spinner fa-spin fa-5x" style={{ color: 'var(--color-gold-shine)' }} />
        </div>
      )}
      { /* Title  */}
      {!isPage && <div className="gc-title">
        <div className="gc-title__text">{name}</div>
        {!flagShowFullStatistics && statistics && statistics.length > 0 &&
          <BonusBadgeList className="mt-0 mb-0 config-total-bonus float-right" items={statistics}
            littleVersion={bonusBadgeListLittleTitle} showZeros={bonusBadgeShowZeros} />
        }
        {titleStatistics && titleStatistics.length > 0 &&
          <BonusBadgeList className="mt-0 mb-0 config-total-bonus float-right" items={titleStatistics}
            littleVersion={bonusBadgeListLittleTitle} showZeros={bonusBadgeShowZeros} />
        }
        {typeBadgeLabel && <span className="gc-type-badge">{typeBadgeLabel}</span>}
      </div>}
      { isPage && <TitleTag className="book-page-title">
          { onClose && <button className="float-left book-page-nav book-page-nav--back" onClick={onClose} aria-label={t('card.back')} data-tip={t('card.back')} data-testid="page-back">
          <i className="fas fa-arrow-left" />
        </button>}
        
        { onForward && <button className="float-right book-page-nav book-page-nav--forward" onClick={onForward} aria-label={t('card.forward')} data-tip={t('card.forward')} data-testid="page-forward">
          <i className="fas fa-arrow-right" />
        </button>}
        <SafeHtml key={card?.uuid ?? card?.title ?? String(name ?? '')} value={name} />
      </TitleTag>}
      {topButtons && <PhoneOnly><CardButtons {...buttonProps} position="top" /></PhoneOnly>}

      {/* ── children Into Image ── */}
      { (childrenIntoImage || (statistics!=null && statistics.length > 0) )&& (
        <div  className="gc-img-content">
          {childrenIntoImage && <div className="gc-img__overlay">
            {childrenIntoImage}
          </div>}
          {flagShowFullStatistics && statistics && statistics.length > 0 &&
            <BonusBadgeList className={"gc-img__overlay config-total-bonus" + (bonusBadgeListLittleIntoImage ? " config-total-bonus-little" : "")}
              items={statistics} littleVersion={bonusBadgeListLittleIntoImage}
              showZeros={bonusBadgeShowZeros} />
          }
        </div>
      )}

      {/* ── image or icon placeholder ── */}
      {isPage && positionBonusBadge === 'overlay' ? (
        <div className="book-page-img-wrapper">
          <CardImage
            src={urlImage} placeholderIcon={icon} renderPlaceholder={false}
            alt={imageAlt || name}
            imgClassName={'book-page-img ' + (card?.styleImageLarge ?? '')}
          />
          {bonusBadgeNode && <div className="book-page-img-badge-overlay">{bonusBadgeNode}</div>}
        </div>
      ) : (
        <CardImage
          src={urlImage} placeholderIcon={icon} renderPlaceholder={!isPage}
          referrerPolicy={card?.referrerPolicy}
          alt={imageAlt || name}
          imgClassName={
            !isPage ? ['gc-img', imageClassName].filter(Boolean).join(' ')
              : 'book-page-img ' + (card?.styleImageLarge ?? '')
          }
        />
      )}

      {children}
      
      {/* pageDesc */ }
      {isPage && (pageDesc || tipOpen || afterDescription || (positionBonusBadge === 'desc' && statItemsReal!=null && statItemsReal.length > 0)) && (
        <div className="book-page-desc">
          {positionBonusBadge === 'desc' && bonusBadgeNode}
          <SafeHtml key={card?.uuid ?? card?.title ?? String(pageDesc ?? '')} value={pageDesc} halfBlankLines />
          {afterDescription}
          {tipOpen && <TipNote text={noteText} hideLabel={t('card.hideTip')} onHide={hideTip}
            focusKey={tipSameCard ? tipState.focus : 0} icon={CREDIT_ICONS[noteKind]} link={noteLink}
            singleLine={noteKind !== 'tip'} />}
        </div>
      )}
      
      {/* ── footer: info (i) + action button ── */}
      {(extraContent || (positionBonusBadge === 'extra' && bonusBadgeNode)) &&
        <div className={`book-page-extra ${extraContentClassName ?? ''}`}>
          {extraContent}
          {positionBonusBadge === 'extra' && bonusBadgeNode}
        </div>
      }

      <CardButtons {...buttonProps} />

      {viewLink}

      {/* The bar decides for itself: it needs an author or an image credit, and a page that
          hides its artwork still credits the story. */}
      {isPage && <CardCreditsBar card={card} story={story} typeBadgeLabel={typeBadgeLabel}
        tip={tipText ? { label: t('card.tip'), onOpen: openTip } : null} onOpenCredit={openNote} />}
    </>
  )

  return (
    <div className={`${cardClasses} ${additionalCardClasses ?? ''}${playClass}`}>
      {isPage ? content : (
        <>
          <div className="pg-card__face pg-card__front">{content}</div>
          <CardBack className="pg-card__face pg-card__back" />
        </>
      )}
    </div>
  )
}

/** v1.16.0 — its children on the phone layout only, followed live (the hook mounts only where a top bar may show). */
function PhoneOnly({ children }) {
  return useMobileViewport() ? children : null
}

/** Step 15 — the play class of a card: the played one lifts then hides; a small-card play dims then drops the others. */
export function playClassOf(play, playId, isPage) {
  if (!play) return ''
  if (playId && play.playId === playId && isPage === !play.small) return play.phase === 'land' ? ' is-played' : ' is-playing'
  if (play.small && !isPage) return play.phase === 'land' ? ' is-discarded' : ' is-dimmed'
  return ''
}
