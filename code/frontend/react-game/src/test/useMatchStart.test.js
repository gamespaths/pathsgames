import { describe, it, expect, vi, afterEach } from 'vitest'

vi.mock('@/api/matches', () => ({ createMatch: vi.fn(), joinMatch: vi.fn(), startMatch: vi.fn() }))
import {
  DONE_CODES, PHASES, activePhaseIndex, apiErrorOf, delaySeconds, doneOn, loadoutOf, startErrorText,
} from '../features/start-match/useMatchStart'

// v1.16.0 — the helpers of the phase machine after Start (the hook itself runs in the StartMatch* suites).

const t = key => (key === 'startMatch.errorRateLimited' ? 'wait {time}' : key)

afterEach(() => vi.unstubAllEnvs())

describe('useMatchStart helpers', () => {
  it('the three phase cards and the codes that mean "already done"', () => {
    expect(PHASES).toEqual(['creating', 'joining', 'running'])
    expect(DONE_CODES).toEqual({ joining: 'ALREADY_JOINED', running: 'MATCH_NOT_STARTABLE' })
  })

  it('delaySeconds: the env value when > 0, else 20', () => {
    vi.stubEnv('VITE_MATCH_START_DELAY', '5')
    expect(delaySeconds()).toBe(5)
    vi.stubEnv('VITE_MATCH_START_DELAY', 'nope')
    expect(delaySeconds()).toBe(20)
    vi.stubEnv('VITE_MATCH_START_DELAY', '0')
    expect(delaySeconds()).toBe(20)
  })

  it('activePhaseIndex: -1 before Start, 0 while counting down or re-checking, past the end once created; the failed one', () => {
    expect(activePhaseIndex('confirm')).toBe(-1)
    expect(activePhaseIndex('starting')).toBe(0)
    expect(activePhaseIndex('antibot')).toBe(0)
    expect(activePhaseIndex('creating')).toBe(0)
    expect(activePhaseIndex('joining')).toBe(1)
    expect(activePhaseIndex('running')).toBe(2)
    expect(activePhaseIndex('created')).toBe(3)
    expect(activePhaseIndex('error', 'joining')).toBe(1)
    expect(activePhaseIndex('error', null)).toBe(-1)
  })

  it('apiErrorOf and doneOn: the expected code counts as done, any other failure is thrown again', async () => {
    const refused = code => Promise.reject({ response: { data: { error: code } } })
    expect(apiErrorOf({ response: { data: { error: 'X' } } })).toBe('X')
    expect(apiErrorOf(new Error('net'))).toBeNull()
    await expect(doneOn(Promise.resolve('ok'), 'ALREADY_JOINED')).resolves.toBe('ok')
    await expect(doneOn(refused('ALREADY_JOINED'), 'ALREADY_JOINED')).resolves.toBeNull()
    await expect(doneOn(refused('NOT_FOUND'), 'ALREADY_JOINED')).rejects.toEqual({ response: { data: { error: 'NOT_FOUND' } } })
    await expect(doneOn(refused(null), null)).rejects.toBeTruthy()
  })

  it('startErrorText: the active match and a 429 in words, else the code, the message or nothing', () => {
    expect(startErrorText({ response: { data: { error: 'ACTIVE_MATCH_ALREADY_EXISTS' } } }, t)).toBe('startMatch.errorActiveMatch')
    expect(startErrorText({ response: { status: 429, data: { retryAfterSeconds: 7200 } } }, t)).toBe('wait 2 h')
    expect(startErrorText({ response: { data: { error: 'INVALID_INPUT' } } }, t)).toBe('INVALID_INPUT')
    expect(startErrorText(new Error('Network Error'), t)).toBe('Network Error')
    expect(startErrorText(null, t)).toBe('')
  })

  it('loadoutOf: uuids of character, class and every trait (a single legacy trait too)', () => {
    expect(loadoutOf({ character: { uuid: 'ch' }, class: { uuid: 'cl' }, traits: [{ uuid: 'a' }, null, { uuid: 'b' }] }))
      .toEqual({ characterTemplateUuid: 'ch', classUuid: 'cl', traitUuids: ['a', 'b'] })
    expect(loadoutOf({ trait: { uuid: 'x' } })).toEqual({ characterTemplateUuid: null, classUuid: null, traitUuids: ['x'] })
    expect(loadoutOf(null)).toEqual({ characterTemplateUuid: null, classUuid: null, traitUuids: [] })
  })
})

describe('useMatchStart — the hook', () => {
  it('start() only leaves confirm; the create payload falls back (no difficulty, the story name, no user)', async () => {
    const { renderHook, act } = await import('@testing-library/react')
    const { default: useMatchStart } = await import('../features/start-match/useMatchStart')
    const api = await import('@/api/matches')
    vi.useFakeTimers()
    vi.stubEnv('VITE_MATCH_START_DELAY', '1')
    try {
      api.createMatch.mockResolvedValue({ uuid: 'm' })
      api.joinMatch.mockResolvedValue({})
      api.startMatch.mockResolvedValue({})
      const gate = { phase: 'ready', token: 'g', retry: vi.fn() }
      const props = { story: { uuid: 's', name: 'N' }, config: { traits: [] }, user: null, gate, t }
      const { result, rerender } = renderHook(p => useMatchStart(p), { initialProps: props })
      expect(result.current.started).toBe(false)
      act(() => { result.current.start() })
      act(() => { result.current.start() })
      expect(result.current.phase).toBe('starting')
      await act(async () => { await vi.advanceTimersByTimeAsync(1000) })
      expect(api.createMatch).toHaveBeenCalledWith(expect.objectContaining({ difficultyUuid: null, name: 'N', turnstileToken: 'g' }),
        undefined, undefined)
      await act(async () => { await vi.advanceTimersByTimeAsync(3000) })
      expect(result.current.phase).toBe('created')
      expect(result.current.match).toEqual({ uuid: 'm' })
      // a story with neither title nor name: no name
      api.createMatch.mockClear()
      const second = renderHook(p => useMatchStart(p), { initialProps: { ...props, story: { uuid: 's' } } })
      act(() => { second.result.current.start() })
      await act(async () => { await vi.advanceTimersByTimeAsync(1000) })
      expect(api.createMatch.mock.calls[0][0].name).toBeNull()
      rerender(props)
    } finally {
      vi.useRealTimers()
    }
  })
})
