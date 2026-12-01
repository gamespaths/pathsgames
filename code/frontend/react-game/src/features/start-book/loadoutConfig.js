import { buildClassesById, getOptionLockInfo } from '../../utils/bonusStats'
import { canAddTrait, fitTraitsToBudget, isTraitHiddenOnStartMatch, selectableTraits, toggleTrait } from '../../utils/traitBudget'

/* loadoutConfig — v1.16.0: the loadout of the start-match page (was inside StartBook): the first one,
   a picked option applied, and the same loadout read again from a reloaded detail (language change). */

/** The first loadout of a story: its first class, character and difficulty, and a first trait it can pay for. */
export function buildInitialConfig(story) {
  // v0.35.2 — the preselected trait must be one the player could have chosen (a hidden one is refused on join).
  const pickable = selectableTraits(story?.traits)
  const difficulty = story?.difficulties?.[0] ?? null
  return {
    character: story?.characterTemplates?.[0] ?? null,
    class: story?.classes?.[0] ?? null,
    // Step 23 — a first trait the default difficulty cannot pay for is not preselected.
    traits: pickable[0] && canAddTrait(pickable[0], [], difficulty) ? [pickable[0]] : [],
    difficulty,
  }
}

/** The loadout after picking `opt` for `type`: traits toggle in budget; a class re-checks character and traits; a difficulty refits. */
export function applyOptionChoice(prev, type, opt, story) {
  if (type === 'trait') {
    const alreadySelected = (prev.traits ?? []).some(tr => tr?.uuid === opt?.uuid)
    if (!alreadySelected && !canAddTrait(opt, prev.traits, prev.difficulty)) return prev
    return { ...prev, traits: toggleTrait(opt, prev.traits) }
  }
  const next = { ...prev, [type]: opt }
  if (type === 'class') {
    const classesById = buildClassesById(story?.classes)
    const locked = (kind, option) => getOptionLockInfo({ type: kind, option, config: next, classesById })
    const current = next.character
    next.character = !current || !locked('character', current)
      ? current
      : (story?.characterTemplates ?? []).find(o => !locked('character', o)) ?? null
    next.traits = (next.traits ?? []).filter(tr => !isTraitHiddenOnStartMatch(tr) && !locked('trait', tr))
  }
  if (type === 'difficulty') next.traits = fitTraitsToBudget(next.traits, next.difficulty)
  return next
}

/** The same choices read from a reloaded detail (its language): each entity found by uuid, else kept as it was. */
export function remapConfig(config, story) {
  if (!config || !story) return config
  const find = (list, item) => (item ? (list ?? []).find(o => o?.uuid && o.uuid === item.uuid) ?? item : item)
  return {
    ...config,
    class: find(story.classes, config.class),
    character: find(story.characterTemplates, config.character),
    difficulty: find(story.difficulties, config.difficulty),
    traits: (config.traits ?? []).map(tr => find(story.traits, tr)),
  }
}
