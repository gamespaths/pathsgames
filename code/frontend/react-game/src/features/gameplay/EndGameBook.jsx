import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from '../../i18n/context'
import Book from '../../components/book/Book'
import Card from '../../components/layout/Card'
import MissionCards from './cards/MissionCards'
import MissionStepsCards from './cards/MissionStepsCards'
import useBookTurn from '@/hooks/useBookTurn'

/**
 * useEndGamePages — the pages shown once the player has triggered the end-game event and the
 * backend has acknowledged with `status: ENDED`.
 *
 * v1.16.0 — the ENDING opens first: the end-game card (gameData.endGameCard) on the left with
 * the "Close" action back to the home page, the missions grid on the right. A mission's (i)
 * turns to the mission card on the left (its back arrow returns to the ending) and its steps
 * on the right; a step (i) reads in place of the steps and fades.
 *
 * A match with no missions shows the story card on the right: an empty grid says nothing.
 * Phones stack the pages in their order, so the end card is on top. The book's home tab goes home.
 */
export function useEndGamePages({ story, endGameCard, missions = [], onHome = null }) {
  const { t } = useTranslation()
  const rows = Array.isArray(missions) ? missions : []
  const { pageKey, direction, turnTo } = useBookTurn()

  // The mission opened from the grid: its card reads on the left, its steps on the right.
  const [selected, setSelected] = useState(null)
  // A step (i): the card reads on the right page, in place of the steps.
  const [preview, setPreview] = useState(null)

  const storyCard = story?.card ?? null

  // Step 15 — "Back to home" goes home in the app (the book changes; it was a reload).
  function goToHome() {
    onHome?.()
  }

  /** The game ended: back to the ending, with ONE forward turn from the board. */
  function enter() {
    setSelected(null)
    setPreview(null)
    turnTo('forward')
  }
  function openMission({ mission, card, stats = [] }) {
    setPreview(null)
    setSelected({ mission, card, stats })
    turnTo('forward')
  }
  function openPreview({ card, type, stats }) {
    setPreview(card ? { card, type, stats } : null)
    turnTo('fade')
  }
  function closePreview() {
    setPreview(null)
    turnTo('fade')
  }
  function backToEnding() {
    setPreview(null)
    setSelected(null)
    turnTo('back')
  }

  let left
  let right
  if (selected) {
    left = <Card variant="page" card={selected.card} entityType="missions" loading={false}
      story={story} onClose={backToEnding} bonusBadgeShowZeros
      statItemsToPageContent={selected.stats} hidePreview />
    right = preview
      ? <Card variant="page" card={preview.card} entityType={preview.type}
          loading={false} story={story} onClose={closePreview}
          statItemsToPageContent={preview.stats} />
      : <MissionStepsCards mission={selected.mission} story={story}
          onPreview={openPreview} previewSide="right" />
  } else {
    left = <Card variant="page" card={endGameCard} loading={endGameCard === undefined} story={story}
      onAction={() => goToHome()} actionLabel={t('game.endGameClose')} actionIcon='fa-home' entityType="exit" />
    right = rows.length
      ? <MissionCards missions={rows} story={story} onOpenMission={openMission} previewSide="right" />
      : <Card variant="page" card={storyCard} loading={storyCard === undefined} story={story} entityType="story" />
  }

  // The ending's marker class (tests, styles); a mission's pages keep the plain wrapper.
  const wrapperClass = selected ? 'book-wrapper' : 'book-wrapper end-game-wrapper'
  return { left, right, wrapperClass, pageKey, direction, enter }
}

/** EndGameBook — the end-game pages in a Book of their own (GameBook uses the hook in its Book). */
export default function EndGameBook({ story, endGameCard, missions = [] }) {
  const navigate = useNavigate()
  const pages = useEndGamePages({ story, endGameCard, missions, onHome: () => navigate('/') })
  return (
    <Book
      coverTitle={story?.title}
      wrapperClass={pages.wrapperClass}
      left={pages.left}
      right={pages.right}
      pageKey={pages.pageKey}
      direction={pages.direction}
    />
  )
}
