import { describe, it, expect } from 'vitest'
import { applyOptionChoice, buildInitialConfig, remapConfig } from '../features/start-book/loadoutConfig'

// v1.16.0 — the loadout of the single start page (was inside StartBook): first pick, a choice applied, a reload.

// c1 is the class the warrior template requires; c2 is the one the brave trait forbids.
const STORY = {
  classes: [
    { uuid: 'c1', id: 1, name: 'Fighter' },
    { uuid: 'c2', id: 2, name: 'Mage' },
  ],
  characterTemplates: [
    { uuid: 'ch1', id: 11, name: 'Warrior', idClassPermitted: 1 },
    { uuid: 'ch2', id: 12, name: 'Wanderer' },
  ],
  traits: [{ uuid: 't1', id: 21, name: 'Brave', idClassProhibited: 2 }],
  difficulties: [{ uuid: 'd1', name: 'Easy' }],
}
const names = config => ({ class: config.class?.name ?? null, character: config.character?.name ?? null,
  traits: (config.traits ?? []).map(tr => tr.name) })

describe('buildInitialConfig', () => {
  it('the first class, character, difficulty and pickable trait', () => {
    expect(names(buildInitialConfig(STORY))).toEqual({ class: 'Fighter', character: 'Warrior', traits: ['Brave'] })
    expect(buildInitialConfig(STORY).difficulty.uuid).toBe('d1')
  })

  it('nothing to pick from: all empty', () => {
    expect(buildInitialConfig(null)).toEqual({ character: null, class: null, traits: [], difficulty: null })
  })

  it('a hidden trait is never preselected (v0.35.2); one the difficulty cannot pay for neither (step 23)', () => {
    const hidden = { ...STORY, traits: [{ uuid: 't0', name: 'Cursed', hideOnStartMatch: true }, STORY.traits[0]] }
    expect(names(buildInitialConfig(hidden)).traits).toEqual(['Brave'])
    const costly = { ...STORY, traits: [{ uuid: 't2', name: 'Greedy', costPositive: 3 }],
      difficulties: [{ uuid: 'd2', name: 'Hard', traitCostPositiveBudget: 2 }] }
    expect(buildInitialConfig(costly).traits).toEqual([])
  })
})

describe('applyOptionChoice', () => {
  const start = buildInitialConfig(STORY)

  it('a new class re-picks an incompatible character and drops an incompatible trait', () => {
    expect(names(applyOptionChoice(start, 'class', STORY.classes[1], STORY)))
      .toEqual({ class: 'Mage', character: 'Wanderer', traits: [] })
  })

  it('no compatible character left: none; none selected: none; a compatible one is kept', () => {
    const onlyWarrior = { ...STORY, characterTemplates: [STORY.characterTemplates[0]] }
    expect(applyOptionChoice(start, 'class', STORY.classes[1], onlyWarrior).character).toBeNull()
    expect(applyOptionChoice({ ...start, character: null }, 'class', STORY.classes[1], STORY).character).toBeNull()
    const wanderer = { ...start, character: STORY.characterTemplates[1] }
    expect(applyOptionChoice(wanderer, 'class', STORY.classes[1], STORY).character.name).toBe('Wanderer')
    // a story without lists does not break
    expect(applyOptionChoice({ ...start, traits: undefined }, 'class', STORY.classes[1], {}).traits).toEqual([])
  })

  it('traits toggle within the budget; one over the budget is refused (the same loadout back)', () => {
    const off = applyOptionChoice(start, 'trait', STORY.traits[0], STORY)
    expect(off.traits).toEqual([])
    expect(applyOptionChoice(off, 'trait', STORY.traits[0], STORY).traits.map(tr => tr.name)).toEqual(['Brave'])
    const tight = { ...start, traits: [], difficulty: { uuid: 'd2', traitCostPositiveBudget: 1 } }
    const greedy = { uuid: 't2', name: 'Greedy', costPositive: 3 }
    expect(applyOptionChoice(tight, 'trait', greedy, STORY)).toBe(tight)
    expect(applyOptionChoice({ ...tight, traits: undefined }, 'trait', greedy, STORY)).toEqual({ ...tight, traits: undefined })
  })

  it('a stricter difficulty drops the traits it cannot pay for; other types are just set', () => {
    const both = { ...start, traits: [{ uuid: 't1', name: 'Brave', costPositive: 2 }, { uuid: 't2', name: 'Greedy', costPositive: 3 }],
      difficulty: { uuid: 'd1', traitCostPositiveBudget: 5 } }
    const hard = applyOptionChoice(both, 'difficulty', { uuid: 'd2', traitCostPositiveBudget: 2 }, STORY)
    expect(hard.traits.map(tr => tr.name)).toEqual(['Brave'])
    expect(applyOptionChoice(start, 'character', STORY.characterTemplates[1], STORY).character.name).toBe('Wanderer')
  })
})

describe('remapConfig — v1.16.0: a language change keeps the choices', () => {
  it('each entity found again by uuid in the new detail; a missing one is kept as it was', () => {
    const config = { class: { uuid: 'c2', name: 'Mage' }, character: { uuid: 'gone', name: 'Old' },
      traits: [{ uuid: 't1', name: 'Brave' }, null], difficulty: null, extra: 1 }
    const it = { classes: [{ uuid: 'c2', name: 'Mago' }], characterTemplates: [], traits: [{ uuid: 't1', name: 'Coraggioso' }] }
    expect(remapConfig(config, it)).toEqual({ class: { uuid: 'c2', name: 'Mago' }, character: { uuid: 'gone', name: 'Old' },
      traits: [{ uuid: 't1', name: 'Coraggioso' }, null], difficulty: null, extra: 1 })
    expect(remapConfig({ class: null }, {}).traits).toEqual([])
  })

  it('no config or no story: unchanged', () => {
    const config = { class: null }
    expect(remapConfig(config, null)).toBe(config)
    expect(remapConfig(null, {})).toBeNull()
  })
})
