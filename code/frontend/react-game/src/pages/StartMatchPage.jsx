import { useParams, useLocation } from 'react-router-dom'
import StartMatchFlow from '@/features/start-match/StartMatchFlow'

/**
 * StartMatchPage — route shell for `/start-match/:storyId`. v1.16.0: the single start page (loadout, antibot,
 * terms, Start): the Home's Play hands the story summary in the router state, a direct load fetches it itself.
 */
export default function StartMatchPage() {
  const { storyId } = useParams()
  const { state } = useLocation()
  return <StartMatchFlow key={storyId} storyId={storyId} story={state?.story ?? null} />
}
