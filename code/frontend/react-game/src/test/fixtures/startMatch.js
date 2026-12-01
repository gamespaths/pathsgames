/* v1.16.0 — the story of the single start-match page suites: the Home's summary and the detail the page loads. */
export const STORY = { uuid: 's1', title: 'The Lost Crown', card: { title: 'The Lost Crown', description: 'A crown was lost.' } }

// One option per type: every loadout card carries only its (i). The first trait fits the difficulty's budget.
export const DETAIL = {
  ...STORY,
  classes: [{ uuid: 'cl1', name: 'Mage', weightMax: 4, card: { title: 'Mage' } }],
  characterTemplates: [{ uuid: 'ch1', name: 'Ranger', lifeMax: 10, card: { title: 'Ranger' } }],
  traits: [{ uuid: 'tr1', name: 'Brave', costPositive: 1, card: { title: 'Brave' } }],
  difficulties: [{ uuid: 'df1', name: 'Normal', traitCostPositiveBudget: 2, card: { title: 'Normal' } }],
}

/** The same detail in another language: same uuids, other titles. */
export const DETAIL_IT = {
  ...DETAIL,
  card: { title: 'La corona perduta', description: 'Una corona perduta.' },
  classes: [{ ...DETAIL.classes[0], card: { title: 'Mago' } }],
  characterTemplates: [{ ...DETAIL.characterTemplates[0], card: { title: 'Ramingo' } }],
  traits: [{ ...DETAIL.traits[0], card: { title: 'Coraggioso' } }],
  difficulties: [{ ...DETAIL.difficulties[0], card: { title: 'Normale' } }],
}

/** An API refusal as axios rejects it. */
export function apiError(error, status = 409) {
  return { response: { status, data: { error } } }
}
