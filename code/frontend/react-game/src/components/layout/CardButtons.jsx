import { useState } from 'react'
import { useTranslation } from '../../i18n/context'
import { usePlay } from '../../features/gameplay/play/PlayContext'

/**
 * CardButtons — the footer action area of a Card: the (i) preview button plus
 * the contextual select / change / end-game button, or the locked "coming soon"
 * label. Rendered by Card with the relevant props + `onPreviewClick`/`name`.
 * Step 15 — with a `playId` inside a game book, the main action and the select button play the card.
 * v1.16.0 — `position="top"`: the copy under a phone page card's title (test ids `-top`); `actionStarted` may be shared.
 */

/** v1.16.0 — whether the bar has something to press besides the (i): select, the main action or a secondary button. */
export function hasClickableAction({ locked, onSelect, onAction, actionOnlyIfPreview, previewOpened, actionStarted,
  flagInformationCard, actionsList }) {
  const secondary = (Array.isArray(actionsList) ? actionsList : []).some(a => a?.onAction)
  if (locked) return secondary
  if (onSelect) return true
  if (onAction && (actionStarted || !actionOnlyIfPreview || previewOpened)) return true
  return !!flagInformationCard && secondary
}

export default function CardButtons({
  isPage, name,
  locked, lockedReason, lockInfo, lockedIcon,
  onSelect, selected, selectLabel, selectIcon = null,
  onAction, actionLabel, actionIcon, actionOnlyIfPreview, actionLabelChildren=null,
  onPreview, onPreviewClick, previewOpened, hidePreview,
  // Secondary footer buttons, rendered after the main action one, in order:
  // [{ label, icon, onAction }]. The main action keeps its own props above.
  actionsList=[],actionListClass=null,
  flagInformationCard, previewIconOnly = false,
  // Optional overrides for the (i) preview button. `infoLabel` replaces the
  // default `card.info` text; `infoIconClassName` replaces the default
  // `fas fa-info` icon (e.g. an alternative (i) glyph like `fas fa-info-circle`);
  // `infoLabelClassName` is appended to the label span class (default blank).
  infoLabel, infoIconClassName, infoLabelClassName = "",
  // Optional test id base: buttons get `<testId>-info`, `-select`, `-action`; secondary ones `a.testId`.
  testId,
  playId = null,
  playImage = null, // v1.15.0: the picture the played card leaves on the face-up pile
  position = 'bottom', // v1.16.0: 'top' is the phone copy under the title
  actionStarted: sharedStarted, setActionStarted: setSharedStarted, // v1.16.0: Card's, shared by both bars
}) {
  const [ownStarted, setOwnStarted] = useState(false)
  const shared = typeof setSharedStarted === 'function'
  const actionStarted = shared ? !!sharedStarted : ownStarted
  const setActionStarted = shared ? setSharedStarted : setOwnStarted
  const top = position === 'top'
  const { t } = useTranslation()
  const play = usePlay()
  const playing = Boolean(playId && play)
  // The clicked card's root, read inside the click: the small card or the reading page.
  const beginPlay = e => {
    if (playing) play.begin(playId, e?.currentTarget?.closest?.('.pg-card, .book-page-content') ?? null,
      { title: name, image: playImage })
  }
  // A play still lifting when the call settles failed (API error, STALE_MATCH): it is put down.
  const endPlay = () => { if (playing) play.cancel() }
  const handleSelect = playing
    ? async e => { beginPlay(e); try { await onSelect(e) } catch { /* handled by the select */ } finally { endPlay() } }
    : onSelect
  // An entry without a handler has no button to click: drop it rather than render a dead one.
  const secondaryActions = (Array.isArray(actionsList) ? actionsList : []).filter(a => a?.onAction)
    /*<div className="gc-footer"><div className="gc-actions">*/
  const divStyle = (isPage ? 'book-page-buttons' : 'gc-footer') + (top ? ' book-page-buttons--top' : '')

  const previewLabel = infoLabel ?? t('card.info')
  const previewIconClassName = infoIconClassName ?? 'fas fa-info'
  const tid = (suffix) => (testId ? `${testId}${top ? '-top' : ''}-${suffix}` : undefined)

  function getPreviewButton(flagShowLabel = false, iconClassName = "", alone = false, buttonClassName = "mr-0") {
    return <button
        className={`gc-footer__btn ${alone ? 'gc-footer__btn--icon' : ' '} ${buttonClassName} `}
        onClick={onPreviewClick}
        aria-label={previewLabel}
        data-tip={flagShowLabel ? undefined : previewLabel}
        data-testid={tid('info')}
        >
        <i className={`${previewIconClassName} ${iconClassName}`} />
        {flagShowLabel && <span className={`gc-footer__btn-label font-size-medium ${infoLabelClassName}`}>{previewLabel}</span>}
        {!flagShowLabel && !alone && <span className="gc-footer__btn-label">&nbsp;</span>}
    </button>
  }
  // The secondary buttons, in one place: the branch with a main action shows them under it,
  // and the locked / information faces show them beside the (i) — which is how an item row
  // gets its bin while the bag is over its capacity.
  function secondaryButtons() {
    return secondaryActions.map((a, i) =>
      <button key={i} className="gc-footer__btn" aria-label={a.ariaLabel ?? a.label ?? undefined}
        data-testid={a.testId && top ? `${a.testId}-top` : a.testId}
        onClick={async () => {
          setActionStarted(true)
          try { await a.onAction() } catch { /* handled by the action */ } finally { setActionStarted(false) }
        }}>
        <i className={`fas ${a.icon} me-1`} />
        <span className={`gc-footer__btn-label font-size-medium ${infoLabelClassName}`}>{a.label}</span>
      </button>)
  }

  const gcActionClass= "gc-actions " + (actionListClass ?? (actionsList.length===0 ? null:
    (actionsList.length+2) % 3 ==0 ? "display-grid3" : "display-grid2"))

  if (locked) {
    //console.log("locked",locked,lockedReason,lockInfo);
    return (<div className={divStyle}><div className={gcActionClass}>
      {onPreview && !hidePreview && getPreviewButton(false, "mr-1", true)}
      <span
        className="gc-footer__cards-buttons"
        data-tip={lockedReason || undefined}
        aria-label={lockedReason || undefined}
      >
        {/* Lock text: its own label, else the class it names, else the card's own name. */}
        <i className={`${lockedIcon} me-1`} />{lockInfo?.label ?? lockInfo?.className ?? (typeof lockInfo === 'string' ? lockInfo : null) ?? name}
        {actionLabelChildren} 
      </span>
      {!actionStarted && secondaryButtons()}
    </div></div>)
  }
  if (onSelect) {
    //console.log("onSelect",onSelect,selected,selectLabel);
    return (<div className={divStyle}><div className={gcActionClass}>
      {onPreview && !hidePreview && getPreviewButton(false, "mr-1", true)}
      <button
        className={`gc-footer__btn${selected ? ' gc-footer__btn--selected' : ''}`}
        onClick={handleSelect}
        data-testid={tid('select')}
      >
        <i className={`fas ${selected ? 'fa-check' : (selectIcon ?? 'fa-hand-pointer')} me-1`} />
        <span className="gc-footer__btn-label">{selectLabel}</span>
      </button>
    </div></div>)
  }
  if (onAction && actionStarted){
    return (<div className={divStyle}><div className={gcActionClass}>
        <span className="gc-footer__cards-buttons ">
            <i className={`fas fa-spinner fa-spin me-1`} />{t('card.actionInProgress')}
        </span>
    </div></div>)
  }
  if (onAction && (!actionOnlyIfPreview || previewOpened)) {
    //console.log("onAction",onAction,actionLabel,actionIcon,actionOnlyIfPreview);
    return (<div className={divStyle}><div className={gcActionClass}>
      {flagInformationCard && (previewIconOnly ? getPreviewButton(false, "mr-1", true)
        : getPreviewButton(!previewOpened, " me-1", previewOpened))}
      {(!actionOnlyIfPreview || previewOpened) && !actionStarted &&
        <button className="gc-footer__btn" data-testid={tid('action')} onClick={async (e) => {
          beginPlay(e)
          // Show the in-progress spinner, then clear it once the action settles
          // so a card that stays mounted (e.g. GoToSleepCard while energy is
          // still <= 1) returns to its actionable state instead of spinning
          // forever. Cards that unmount on success (movement, end-game) simply
          // never run the reset — which is harmless.
          setActionStarted(true)
          // The action handler (handleSleep/handleMove/…) surfaces its own
          // errors; here we only guarantee the spinner is cleared either way.
          try { await onAction() } catch { /* handled by the action */ } finally { setActionStarted(false); endPlay() }
        }}>
          <i className={`fas ${actionIcon} me-1`} />
          <span className={`gc-footer__btn-label font-size-medium ${infoLabelClassName}`}>{actionLabel}</span>
          {actionLabelChildren}
        </button>}
      {!actionStarted && secondaryButtons()}
    </div></div>)
  }
  //console.log("flagInformationCard",flagInformationCard);
  if (flagInformationCard) {
    return (<div className={divStyle}><div className={gcActionClass}>
        {previewIconOnly ? getPreviewButton(false, "mr-1", true) : getPreviewButton(true, "my-1", false)}
        {!actionStarted && secondaryButtons()}
    </div></div>)
  }
  //console.log("onPreview",onPreview);
  if (onPreview && !hidePreview) { 
    return (<div className={divStyle}><div className={gcActionClass}>
        {getPreviewButton(true, "my-1", true) }
    </div></div>)
  }
  return null
}
