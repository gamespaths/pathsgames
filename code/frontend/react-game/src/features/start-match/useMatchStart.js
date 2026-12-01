import { useCallback, useEffect, useRef, useState } from 'react'
import { createMatch, joinMatch, startMatch } from '@/api/matches'
import { isRateLimited, rateLimitMessage, retryAfterSeconds } from '@/utils/rateLimit'

/* useMatchStart — v1.16.0: the phases after Start (was inside StartMatchFlow): countdown, create, join, start; a
   retry resumes from the failed phase (creating: a fresh antibot first, the token is single-use). */

const DEFAULT_DELAY_SECONDS = 20

/** The phase cards, one per API call, in order; 'starting' counts down on the first one. */
export const PHASES = Object.freeze(['creating', 'joining', 'running'])

// The answer of a repeated call that means it already happened: the phase counts as done.
export const DONE_CODES = Object.freeze({ joining: 'ALREADY_JOINED', running: 'MATCH_NOT_STARTABLE' })

/** The configured wait (`VITE_MATCH_START_DELAY`, seconds), else the 20 s default. */
export function delaySeconds() {
  const raw = Number(import.meta.env.VITE_MATCH_START_DELAY)
  return Number.isFinite(raw) && raw > 0 ? raw : DEFAULT_DELAY_SECONDS
}

/** Index of the phase card the flow is on: -1 before Start, past the last once created, the failed one on an error. */
export function activePhaseIndex(phase, failedPhase = null) {
  if (phase === 'error') return PHASES.indexOf(failedPhase)
  const i = PHASES.indexOf(phase)
  if (i >= 0) return i
  if (phase === 'starting' || phase === 'antibot') return 0
  return phase === 'created' ? PHASES.length : -1
}

/** The API error code of a failed call, else null. */
export function apiErrorOf(e) {
  return e?.response?.data?.error ?? null
}

/** Awaits `call`; a failure answering `code` counts as done (null), any other is thrown again. */
export async function doneOn(call, code) {
  try {
    return await call
  } catch (e) {
    if (code && apiErrorOf(e) === code) return null
    throw e
  }
}

/** The words of a failed phase: a second match on the story and a 429 in plain words, else the code or message. */
export function startErrorText(e, t) {
  const apiError = apiErrorOf(e)
  if (apiError === 'ACTIVE_MATCH_ALREADY_EXISTS') return t('startMatch.errorActiveMatch')
  if (isRateLimited(e)) return rateLimitMessage(t, 'startMatch.errorRateLimited', retryAfterSeconds(e))
  return apiError || e?.message || ''
}

/** The loadout sent on create and on join (step 23: every selected trait). */
export function loadoutOf(config) {
  const traits = Array.isArray(config?.traits) ? config.traits : (config?.trait ? [config.trait] : [])
  return {
    characterTemplateUuid: config?.character?.uuid ?? null,
    classUuid: config?.class?.uuid ?? null,
    traitUuids: traits.map(tr => tr?.uuid).filter(Boolean),
  }
}

/** The phases: confirm → starting → creating → joining → running → created, or error; `antibot` waits for a new token. */
export default function useMatchStart({ story, config, user, gate, t }) {
  const [phase, setPhase] = useState('confirm')
  const [countdown, setCountdown] = useState(delaySeconds)
  const [match, setMatch] = useState(null)
  const [failedPhase, setFailedPhase] = useState(null)
  const [errorMsg, setErrorMsg] = useState('')
  // Read at call time: an auto-refreshed token or a new user never restarts a countdown.
  const live = useRef(null)
  live.current = { story, config, user, t, token: gate.token }

  const waitWithCountdown = useCallback(seconds => new Promise(resolve => {
    let remaining = seconds
    setCountdown(remaining)
    const id = setInterval(() => {
      remaining -= 1
      setCountdown(remaining > 0 ? remaining : 0)
      if (remaining <= 0) {
        clearInterval(id)
        resolve()
      }
    }, 1000)
  }), [])

  const runFrom = useCallback(async (from, created = null) => {
    const { story: st, config: cfg, user: u, t: tr } = live.current
    const loadout = loadoutOf(cfg)
    let step = from
    let current = created
    try {
      if (step === 'creating') {
        setPhase('creating')
        current = await createMatch({
          storyUuid: st.uuid,
          difficultyUuid: cfg.difficulty?.uuid ?? null,
          name: st.title ?? st.name ?? null,
          ...loadout,
          singlePlayer: 1,
          turnstileToken: live.current.token,
        }, u?.accessToken, u?.csrfToken)
        setMatch(current)
        await waitWithCountdown(delaySeconds())
        step = 'joining'
      }
      if (step === 'joining') {
        setPhase('joining')
        await doneOn(joinMatch(current.uuid, loadout, u?.accessToken), DONE_CODES.joining)
        await waitWithCountdown(delaySeconds())
        step = 'running'
      }
      setPhase('running')
      await doneOn(startMatch(current.uuid, u?.accessToken), DONE_CODES.running)
      await waitWithCountdown(delaySeconds())
      setPhase('created')
    } catch (e) {
      setErrorMsg(startErrorText(e, tr))
      setFailedPhase(step)
      setPhase('error')
    }
  }, [waitWithCountdown])
  const runRef = useRef(runFrom)
  runRef.current = runFrom

  // 'starting' counts down, then creates the match.
  useEffect(() => {
    if (phase !== 'starting') return undefined
    let remaining = delaySeconds()
    setCountdown(remaining)
    const id = setInterval(() => {
      remaining -= 1
      setCountdown(remaining > 0 ? remaining : 0)
      if (remaining <= 0) {
        clearInterval(id)
        void runRef.current('creating')
      }
    }, 1000)
    return () => clearInterval(id)
  }, [phase])

  // A retry from scratch starts once the fresh antibot check passed.
  useEffect(() => {
    if (phase === 'antibot' && gate.phase === 'ready') setPhase('starting')
  }, [phase, gate.phase])

  const start = useCallback(() => setPhase(p => (p === 'confirm' ? 'starting' : p)), [])

  /** Resumes from the failed phase: creating (or no match yet) re-challenges first; joining and running call again. */
  function retry() {
    const from = failedPhase
    setErrorMsg('')
    setFailedPhase(null)
    if (from === 'creating' || !match) {
      setPhase('antibot')
      gate.retry()
      return
    }
    void runFrom(from, match)
  }

  return { phase, countdown, match, failedPhase, errorMsg, started: phase !== 'confirm', start, retry }
}
