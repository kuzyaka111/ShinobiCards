import { useState, type FormEvent } from 'react';
import { ChevronDown, Play, Plus, Trash2 } from 'lucide-react';
import clsx from 'clsx';
import type {
  CharacterBundle,
  CharacterTechnique,
  TechniqueDifficulty,
  TechniqueRank,
} from '@/features/characters/bundle';
import { SKILL_LABELS, TECHNIQUE_DIFFICULTY_LABELS } from '@/features/characters/bundle';
import type { NewTechniqueInput } from '@/features/characters/api';
import { Badge } from '@/shared/ui/Badge/Badge';
import { Button } from '@/shared/ui/Button/Button';
import { IconButton } from '@/shared/ui/IconButton/IconButton';
import { Modal } from '@/shared/ui/Modal/Modal';
import { TextArea, TextInput, Select } from '@/shared/ui/Field/Field';
import styles from './TechniquesPanel.module.css';

const RANKS: TechniqueRank[] = ['E', 'D', 'C', 'B', 'A', 'S'];
const DIFFICULTIES: TechniqueDifficulty[] = [
  'elementary',
  'easy',
  'normal',
  'hard',
  'extreme',
  'impossible',
];

const EMPTY_FORM: NewTechniqueInput = {
  name: '',
  rank: 'E',
  difficulty: 'normal',
  ap_cost: 1,
  chakra_cost: 0,
  level: 1,
  description: '',
  elements: [],
};

interface TechniquesPanelProps {
  bundle: CharacterBundle;
  canEdit: boolean;
  applyingId: string | null;
  adding: boolean;
  onApply: (technique: CharacterTechnique) => void;
  onAdd: (input: NewTechniqueInput) => Promise<void>;
  onDelete: (technique: CharacterTechnique) => void;
}

export function TechniquesPanel({
  bundle,
  canEdit,
  applyingId,
  adding,
  onApply,
  onAdd,
  onDelete,
}: TechniquesPanelProps) {
  const [expanded, setExpanded] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState<NewTechniqueInput>(EMPTY_FORM);
  const [elementsText, setElementsText] = useState('');

  function patchForm(patch: Partial<NewTechniqueInput>) {
    setForm((current) => ({ ...current, ...patch }));
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!form.name.trim()) {
      return;
    }
    await onAdd({
      ...form,
      name: form.name.trim(),
      elements: elementsText
        .split(',')
        .map((element) => element.trim())
        .filter(Boolean),
    });
    setForm(EMPTY_FORM);
    setElementsText('');
    setFormOpen(false);
  }

  return (
    <div className={styles.panel}>
      {bundle.techniques.length === 0 && (
        <p className={styles.muted}>Техник пока нет. Добавьте первую технику персонажа.</p>
      )}

      <ul className={styles.list}>
        {bundle.techniques.map((technique) => {
          const isOpen = expanded === technique.id;
          return (
            <li key={technique.id} className={styles.card}>
              <button
                type="button"
                className={styles.cardHead}
                onClick={() => setExpanded(isOpen ? null : technique.id)}
                aria-expanded={isOpen}
              >
                <Badge tone="info">{technique.rank}</Badge>
                <span className={styles.cardName}>{technique.name}</span>
                <ChevronDown size={16} className={clsx(styles.chevron, isOpen && styles.chevronOpen)} />
              </button>

              <div className={styles.meta}>
                <span className={styles.metaCell}>
                  <span className={styles.metaLabel}>ОД</span>
                  {technique.ap_cost}
                </span>
                <span className={styles.metaCell}>
                  <span className={styles.metaLabel}>Чакра</span>
                  {technique.chakra_cost}
                </span>
                <span className={styles.metaCell}>
                  <span className={styles.metaLabel}>Уровень</span>
                  {technique.level}
                </span>
                <span className={styles.metaCell}>
                  <span className={styles.metaLabel}>Сложность</span>
                  {TECHNIQUE_DIFFICULTY_LABELS[technique.difficulty]}
                </span>
              </div>

              {technique.elements.length > 0 && (
                <div className={styles.tags}>
                  {technique.elements.map((element) => (
                    <Badge key={element} tone="warning">
                      {element}
                    </Badge>
                  ))}
                  {technique.skill_keys.map((key) => (
                    <Badge key={key}>{SKILL_LABELS[key]}</Badge>
                  ))}
                </div>
              )}

              {isOpen && (
                <div className={styles.details}>
                  {technique.description ? (
                    <p className={styles.description}>{technique.description}</p>
                  ) : (
                    <p className={styles.muted}>Описание не задано.</p>
                  )}
                  {technique.skill_keys.length > 0 && (
                    <p className={styles.detailLine}>
                      Навыки: {technique.skill_keys.map((key) => SKILL_LABELS[key]).join(', ')}
                    </p>
                  )}
                </div>
              )}

              {canEdit && (
                <div className={styles.actions}>
                  <Button
                    size="sm"
                    variant="primary"
                    iconLeft={<Play size={14} />}
                    loading={applyingId === technique.id}
                    onClick={() => onApply(technique)}
                  >
                    Применить
                  </Button>
                  <IconButton
                    label={`Удалить технику: ${technique.name}`}
                    size="sm"
                    variant="danger"
                    onClick={() => onDelete(technique)}
                  >
                    <Trash2 size={14} />
                  </IconButton>
                </div>
              )}
            </li>
          );
        })}
      </ul>

      {canEdit && (
        <Button
          variant="ghost"
          iconLeft={<Plus size={16} />}
          fullWidth
          onClick={() => setFormOpen(true)}
        >
          Добавить технику
        </Button>
      )}

      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title="Новая техника"
        size="lg"
        footer={
          <>
            <Button variant="ghost" onClick={() => setFormOpen(false)}>
              Отмена
            </Button>
            <Button
              variant="primary"
              type="submit"
              form="new-technique-form"
              loading={adding}
              disabled={!form.name.trim()}
            >
              Добавить
            </Button>
          </>
        }
      >
        <form id="new-technique-form" className={styles.form} onSubmit={handleSubmit}>
          <TextInput
            label="Название"
            value={form.name}
            maxLength={120}
            required
            onChange={(event) => patchForm({ name: event.target.value })}
          />
          <div className={styles.formRow}>
            <Select
              label="Ранг"
              value={form.rank}
              onChange={(event) => patchForm({ rank: event.target.value as TechniqueRank })}
            >
              {RANKS.map((rank) => (
                <option key={rank} value={rank}>
                  {rank}
                </option>
              ))}
            </Select>
            <Select
              label="Сложность"
              value={form.difficulty}
              onChange={(event) =>
                patchForm({ difficulty: event.target.value as TechniqueDifficulty })
              }
            >
              {DIFFICULTIES.map((difficulty) => (
                <option key={difficulty} value={difficulty}>
                  {TECHNIQUE_DIFFICULTY_LABELS[difficulty]}
                </option>
              ))}
            </Select>
          </div>
          <div className={styles.formRow}>
            <TextInput
              label="Стоимость ОД"
              type="number"
              min={0}
              value={form.ap_cost}
              onChange={(event) => patchForm({ ap_cost: Number(event.target.value) || 0 })}
            />
            <TextInput
              label="Стоимость чакры"
              type="number"
              min={0}
              value={form.chakra_cost}
              onChange={(event) => patchForm({ chakra_cost: Number(event.target.value) || 0 })}
            />
            <TextInput
              label="Уровень"
              type="number"
              min={1}
              value={form.level}
              onChange={(event) => patchForm({ level: Number(event.target.value) || 1 })}
            />
          </div>
          <TextInput
            label="Стихии"
            hint="Через запятую, например: Огонь, Ветер"
            value={elementsText}
            onChange={(event) => setElementsText(event.target.value)}
          />
          <TextArea
            label="Описание"
            rows={4}
            value={form.description}
            onChange={(event) => patchForm({ description: event.target.value })}
          />
        </form>
      </Modal>
    </div>
  );
}
