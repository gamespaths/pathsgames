import { useTranslation } from '../../i18n/context'
import Card from '../../components/layout/Card'
import { buildNoTraitsCard } from '@/utils/loadoutCards'
import { hasChoiceForType } from './startBookOptions'

/* ConfigView — v1.16.0: the four loadout cards of the start-match list, keyed; "Change" or its (i) opens the picker,
   a single option has only an (i); `lock`: the props each card takes once Start was pressed. */
export default function ConfigView({ config, story, onChangeClick, onInfoClick, lock = null }) {
  const { t } = useTranslation()

  function selectableProps(type) {
    if (lock) return lock
    if (hasChoiceForType(type, story)) {
      return { onAction: () => onChangeClick(type), onPreview: () => onChangeClick(type) }
    }
    return { flagInformationCard: true, onPreview: () => onInfoClick?.(type) }
  }

  const selectedTraits = Array.isArray(config?.traits) ? config.traits : []
  const noTraitsCard = selectedTraits.length === 0 ? buildNoTraitsCard(t) : null

  return (
    <>
      <Card key="class" card={config?.class?.card} entityType="class" {...selectableProps('class')} story={story} />
      <Card key="character" card={config?.character?.card} entityType="character" {...selectableProps('character')}
        story={story} />
      <Card key="trait" card={selectedTraits[0]?.card ?? noTraitsCard} entityType="trait" {...selectableProps('trait')}
        story={story} />
      <Card key="difficulty" card={config?.difficulty?.card} entityType="difficulty" {...selectableProps('difficulty')}
        story={story} />
    </>
  )
}
