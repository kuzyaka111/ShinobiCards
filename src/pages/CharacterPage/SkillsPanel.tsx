import type { CharacterBundle, CharacterSkill, SkillKey } from '@/features/characters/bundle';
import { SKILL_LABELS } from '@/features/characters/bundle';
import { InlineNumber } from '@/shared/ui/InlineNumber/InlineNumber';
import styles from './SkillsPanel.module.css';

const SKILL_ORDER: SkillKey[] = [
  'ninjutsu',
  'genjutsu',
  'fuinjutsu',
  'taijutsu',
  'kenjutsu',
  'shurikenjutsu',
  'iryo_ninjutsu',
  'chakra_control',
  'senjutsu',
];

interface SkillsPanelProps {
  bundle: CharacterBundle;
  canEdit: boolean;
  onSkillCommit: (skillKey: SkillKey, patch: Partial<Pick<CharacterSkill, 'mod' | 'rank' | 'xp'>>) => void;
}

export function SkillsPanel({ bundle, canEdit, onSkillCommit }: SkillsPanelProps) {
  const skills = new Map(bundle.skills.map((skill) => [skill.skill_key, skill]));

  return (
    <div className={styles.panel}>
      <div className={styles.head}>
        <span className={styles.headLabel}>Навык</span>
        <span className={styles.headSmall}>Мод</span>
        <span className={styles.headSmall}>Ранг</span>
        <span className={styles.headSmall}>Опыт</span>
      </div>

      <ul className={styles.list}>
        {SKILL_ORDER.map((key) => {
          const skill = skills.get(key);
          return (
            <li key={key} className={styles.row}>
              <span className={styles.name}>{SKILL_LABELS[key]}</span>
              <InlineNumber
                value={skill?.mod ?? 1}
                min={0}
                ariaLabel={`Модификатор: ${SKILL_LABELS[key]}`}
                disabled={!canEdit || !skill}
                onCommit={(mod) => skill && onSkillCommit(key, { mod })}
              />
              <InlineNumber
                value={skill?.rank ?? 1}
                min={0}
                max={10}
                ariaLabel={`Ранг: ${SKILL_LABELS[key]}`}
                disabled={!canEdit || !skill}
                onCommit={(rank) => skill && onSkillCommit(key, { rank })}
              />
              <InlineNumber
                value={skill?.xp ?? 0}
                min={0}
                ariaLabel={`Опыт: ${SKILL_LABELS[key]}`}
                disabled={!canEdit || !skill}
                onCommit={(xp) => skill && onSkillCommit(key, { xp })}
              />
            </li>
          );
        })}
      </ul>
    </div>
  );
}
