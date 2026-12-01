import { Navigate, useLocation, useParams } from 'react-router-dom'
import { REDIRECT_STATE } from '@/components/book/bookSwap'

/** StoryPage — v1.16.0: `/story/:storyId` is only an old link now, redirected to the single start page. */
export default function StoryPage() {
  const { storyId } = useParams()
  const { state } = useLocation()
  const story = state?.story ?? null
  return <Navigate to={`/start-match/${storyId}`} replace state={story ? { ...REDIRECT_STATE, story } : REDIRECT_STATE} />
}
