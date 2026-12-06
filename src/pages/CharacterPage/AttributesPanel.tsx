import { useMemo, useState } from 'react';
import { Pencil } from 'lucide-react';
import type { CharacterBundle, CharacterStats } from '@/features/characters/bundle';
import { InlineNumber } from '@/shared/ui/InlineNumber/InlineNumber';
import { Tabs } from '@/shared/ui/Tabs/Tabs';
import { Button } from '@/shared/ui/Button/Button';
import styles from './AttributesPanel.module.css';

const ATTRIBUTES: { key: 'body' | 'intellect' | 'perception' | 'luck'; xpKey: keyof CharacterStats; label: string }[] = [
  { key: 'body', xpKey: 'body_xp', label: 'Тело' },
  { key: 'intellect', xpKey: 'intellect_xp', label: 'Интеллект' },
  { key: 'perception', xpKey: 'perception_xp', label: 'Восприятие' },
  { key: 'luck', xpKey: 'luck_xp', label: 'Удача' },
];

const TRAIT_GROUPS: { kind: string; label: string }[] = [
  { kind: 'positive_feature', label: 'Положительные особенности' },
  { kind: 'negative_feature', label: 'Отрицательные особенности' },
  { kind: 'special', label: 'Особые черты' },
  { kind: 'advantage', label: 'Преимущества' },
  { kind: 'disadvantage', label: 'Недостатки' },
];

type AttributesTab = 'attributes' | 'traits';

type AttributeField = 'body' | 'intellect' | 'perception' | 'luck';

interface AttributesPanelProps {
  bundle: CharacterBundle;
  canEdit: boolean;
  pendingField: string | null;
  onStatCommit: (field: AttributeField, value: number) => void;
  onEditCharacter: () => void;
}

export function AttributesPanel({
  bundle,
  canEdit,
  pendingField,
  onStatCommit,
  onEditCharacter,
}: AttributesPanelProps) {
  const [tab, setTab] = useState<AttributesTab>('attributes');
  const { character, stats } = bundle;

  const traitsByKind = useMemo(() => {
    const groups = new Map<string, CharacterBundle['traits']>();
    for (const group of TRAIT_GROUPS) {
      groups.set(group.kind, []);
    }
    for (const trait of bundle.traits) {
      const list = groups.get(trait.category) ?? [];
      list.push(trait);
      groups.set(trait.category, list);
    }
    return groups;
  }, [bundle.traits]);

  return (
    <div className={styles.panel}>
      <Tabs
        ariaLabel="Раздел характеристик"
        value={tab}
        onChange={setTab}
        items={[
          { value: 'attributes', label: 'Характеристики' },
          { value: 'traits', label: 'Черты' },
        ]}
      />

      {tab === 'attributes' ? (
        <div className={styles.attributes}>
          <div className={styles.art}>
            {character.art_path?.startsWith('http') ? (
              <img className={styles.artImage} src={character.art_path} alt={`Арт: ${character.name}`} />
            ) : (
              <span className={styles.artInitial} aria-hidden="true">
                {character.name.slice(0, 1).toUpperCase()}
              </span>
            )}
          </div>

          <div className={styles.identity}>
            <div className={styles.nameRow}>
              <span className={styles.name}>{character.name}</span>
              {canEdit && (
                <Button
                  size="sm"
                  variant="ghost"
                  iconLeft={<Pencil size={14} />}
                  onClick={onEditCharacter}
                >
                  Изменить
                </Button>
              )}
            </div>
            <span className={styles.subline}>
              {[character.clan, character.status].filter(Boolean).join(' · ') || 'Клан и статус не заданы'}
            </span>
            <span className={styles.code}>Код: {character.code}</span>
          </div>

          <div className={styles.stats}>
            {ATTRIBUTES.map((attribute) => {
              const value = stats[attribute.key];
              const xp = Number(stats[attribute.xpKey]);
              return (
                <div key={attribute.key} className={styles.statRow}>
                  <span className={styles.statLabel}>{attribute.label}</span>
                  <InlineNumber
                    value={value}
                    min={0}
                    ariaLabel={`Характеристика: ${attribute.label}`}
                    disabled={!canEdit}
                    onCommit={(next) => onStatCommit(attribute.key, next)}
                  />
                  <span className={styles.xp} title="Накопленный опыт">
                    {xp} опыта
                  </span>
                  {pendingField === attribute.key && <span className={styles.pending} aria-hidden="true" />}
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className={styles.traits}>
          {bundle.traits.length === 0 && (
            <p className={styles.muted}>Черты персонажа появятся здесь.</p>
          )}
          {TRAIT_GROUPS.map((group) => {
            const list = traitsByKind.get(group.kind) ?? [];
            if (list.length === 0) {
              return null;
            }
            return (
              <section key={group.kind} className={styles.traitGroup}>
                <h3 className={styles.traitTitle}>{group.label}</h3>
                <ul className={styles.traitList}>
                  {list.map((trait) => (
                    <li key={trait.id} className={styles.traitItem}>
                      <span className={styles.traitName}>{trait.name}</span>
                      {trait.description && (
                        <span className={styles.traitDescription}>{trait.description}</span>
                      )}
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
