import { useTranslation } from '@/i18n/context'
import ItemCard from './ItemCard'
import { isItemUsable } from '@/utils/statBadges'
import { isBagOverloaded } from '@/utils/gamebook'
import { lockedIconFor } from '@/constants/lockReasons'
import Card from '@/components/layout/Card'
import DealtList from '@/components/layout/DealtList'

/**
 * ItemsCards — Step 34. The backpack page: one ItemCard per inventory row, on the RIGHT
 * page of the book.
 *
 * It owns no data of its own. The rows come from `playerStats.items`, which match-info
 * already carries with the resolved card of every item — so opening the backpack costs no
 * request, and what it shows can never disagree with the board that served it.
 *
 * Using an item answers the execute-event payload, so `onDone` is the board's own event
 * handler: an item that carries a SADNESS effect trips the Step 30 overflow exactly as an
 * event would, and the handler already knows how to narrate that.
 *
 * Nothing but the rows lives here: the bag's title, its capacity and the way back are on
 * the LEFT page (ItemsCard, page variant), so this page has no fixed header of its own.
 */
export default function ItemsCards({
  playerStats, story, onPreview, previewSide = 'right',
  matchUuid, accessToken, onDone, onDropped, onError,
}) {
  const { t } = useTranslation()
  const items = Array.isArray(playerStats?.items) ? playerStats.items : []
  // v0.35.2 — what the player can act on comes first; everything else keeps the order the
  // backend sent, because Array.sort is stable and the comparator only reads the one flag.
  // `isItemUsable` is the very predicate ItemCard locks itself with, so the two halves of
  // the list are exactly the unlocked cards and the padlocked ones — never interleaved.
  // The order WITHIN each half is the backend's, which for the /info payload that feeds
  // this page is not sorted at all: acquisition order in practice, and not guaranteed.
  const rows = [...items].sort((a, b) => Number(isItemUsable(b)) - Number(isItemUsable(a)))
  // v1.16.0 — an overloaded bag (the red tab) heads the list with a card saying why the character cannot move.
  const overweightIcon = lockedIconFor('OVERWEIGHT')
  const overweightCard = isBagOverloaded(playerStats) ? (
    <Card key="overweight" card={{ title: t('game.items.title'), awesomeIcon: overweightIcon }} entityType="overweight"
      story={story} locked lockedIcon={overweightIcon}
      lockInfo={{ kind: 'overweight', label: t('game.movement.reason.OVERWEIGHT') }}
      additionalCardClasses="pg-card--overweight" testId="items-overweight"
      extraContent={<p className="items-overweight-hint" data-testid="items-overweight-text">
        <i className="fas fa-exclamation-circle items-overweight-hint__icon me-1" aria-hidden="true" />{t('game.items.overweight')}</p>} />
  ) : null

  return (
    <div className="config-view-wrap config-view--config">
      <DealtList className="config-cards-area selection-list">
        {overweightCard}
        {rows.length === 0
          ? <p className="game-empty">{/*t('game.items.empty') it items empty don't show messages */}</p>
          : rows.map(item => (
            <ItemCard key={item.uuid} item={item} story={story}
              onPreview={onPreview} previewSide={previewSide}
              playerStats={playerStats} matchUuid={matchUuid} accessToken={accessToken}
              onDone={onDone} onDropped={onDropped} onError={onError} />
          ))}
      </DealtList>
    </div>
  )
}
