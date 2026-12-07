import { useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import clsx from 'clsx';
import type { ArchiveEntry } from '@/features/chronicles/types';
import type { SkillKey, TechniqueDifficulty, TechniqueRank } from '@/features/characters/bundle';
import { SKILL_LABELS, TECHNIQUE_DIFFICULTY_LABELS } from '@/features/characters/bundle';
import {
  getTechniqueWithLevels,
  getTrait,
  updateTechniqueEntry,
  updateTraitEntry,
  type TechniqueLevelRecord,
  type TechniqueRecord,
  type TraitKind,
  type TraitRecord,
} from '@/features/archive/api';
import { Modal } from '@/shared/ui/Modal/Modal';
import { Button } from '@/shared/ui/Button/Button';
import { TextArea, TextInput, Select } from '@/shared/ui/Field/Field';
import { Skeleton } from '@/shared/ui/Skeleton/Skeleton';
import { useToast } from '@/shared/ui/Toast/useToast';
import { db } from '@/lib/db';
import styles from './ArchiveForm.module.css';

const RANKS: TechniqueRank[] = ['E', 'D', 'C', 'B', 'A', 'S'];
const DIFFICULTIES: TechniqueDifficulty[] = [
  'elementary',
  'easy',
  'normal',
  'hard',
  'extreme',
  'impossible',
];
const TRAIT_KINDS: { value: TraitKind; label: string }[] = [
  { value: 'positive_feature', label: 'Положительная особенность' },
  { value: 'negative_feature', label: 'Отрицательная особенность' },
  { value: 'special', label: 'Особая черта' },
  { value: 'advantage', label: 'Преимущество' },
  { value: 'disadvantage', label: 'Недостаток' },
];
const SKILL_KEYS = Object.keys(SKILL_LABELS) as SkillKey[];

interface ArchiveEditModalProps {
  entry: ArchiveEntry | null;
  onClose: () => void;
  onChanged: () => void;
}

export function ArchiveEditModal({ entry, onClose, onChanged }: ArchiveEditModalProps) {
  if (!entry || entry.type === 'character') {
    return null;
  }

  return (
    <Modal open onClose={onClose} title={`Редактировать: ${entry.name}`} size="lg">
      {entry.type === 'technique' ? (
        <TechniqueEditBody key={entry.id} id={entry.id} onClose={onClose} onChanged={onChanged} />
      ) : (
        <TraitEditBody key={entry.id} id={entry.id} onClose={onClose} onChanged={onChanged} />
      )}
    </Modal>
  );
}

function TechniqueEditBody({
  id,
  onClose,
  onChanged,
}: {
  id: string;
  onClose: () => void;
  onChanged: () => void;
}) {
  const query = useQuery({
    queryKey: ['archive-technique', id],
    queryFn: () => getTechniqueWithLevels(id),
  });

  if (query.isLoading) {
    return <Skeleton height="240px" />;
  }
  if (query.isError || !query.data) {
    return <p className={styles.error}>Не удалось загрузить технику.</p>;
  }

  const level1 =
    query.data.levels.find((level) => level.level === 1) ??
    ({
      level: 1,
      xp_required: 0,
      ap_cost: 0,
      chakra_cost: 0,
      damage: 0,
      effects: {},
    } as TechniqueLevelRecord);

  return (
    <TechniqueEditForm
      technique={query.data.technique}
      level1={level1}
      onClose={onClose}
      onChanged={onChanged}
    />
  );
}

function TechniqueEditForm({
  technique,
  level1,
  onClose,
  onChanged,
}: {
  technique: TechniqueRecord;
  level1: TechniqueLevelRecord;
  onClose: () => void;
  onChanged: () => void;
}) {
  const { toast } = useToast();
  const [form, setForm] = useState({
    name: technique.name,
    rank: technique.rank,
    difficulty: technique.difficulty,
    description: technique.description ?? '',
    ap_cost: level1.ap_cost,
    chakra_cost: level1.chakra_cost,
    damage: level1.damage,
    xp_required: level1.xp_required,
  });
  const [skills, setSkills] = useState<SkillKey[]>(technique.skill_keys);
  const [elementsText, setElementsText] = useState(technique.elements.join(', '));

  const mutation = useMutation({
    mutationFn: async () => {
      const saved = await updateTechniqueEntry(technique.id, {
        name: form.name.trim(),
        rank: form.rank,
        difficulty: form.difficulty,
        description: form.description.trim() || null,
        elements: elementsText
          .split(',')
          .map((element) => element.trim())
          .filter(Boolean),
        skill_keys: skills,
      });

      if (level1.id) {
        const { error } = await db()
          .from('technique_levels')
          .update({
            ap_cost: form.ap_cost,
            chakra_cost: form.chakra_cost,
            damage: form.damage,
            xp_required: form.xp_required,
          })
          .eq('id', level1.id);
        if (error) {
          throw error;
        }
      } else {
        const { error } = await db().from('technique_levels').insert({
          technique_id: technique.id,
          level: 1,
          ap_cost: form.ap_cost,
          chakra_cost: form.chakra_cost,
          damage: form.damage,
          xp_required: form.xp_required,
          effects: {},
        });
        if (error) {
          throw error;
        }
      }
      return saved;
    },
    onSuccess: () => {
      toast('Техника обновлена', 'success');
      onChanged();
      onClose();
    },
    onError: (error: Error) => toast(error.message, 'error'),
  });

  return (
    <form
      className={styles.form}
      onSubmit={(event) => {
        event.preventDefault();
        mutation.mutate();
      }}
    >
      <TextInput
        label="Название"
        value={form.name}
        maxLength={120}
        required
        onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))}
      />
      <div className={styles.row}>
        <Select
          label="Ранг"
          value={form.rank}
          onChange={(event) =>
            setForm((current) => ({ ...current, rank: event.target.value as TechniqueRank }))
          }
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
            setForm((current) => ({
              ...current,
              difficulty: event.target.value as TechniqueDifficulty,
            }))
          }
        >
          {DIFFICULTIES.map((difficulty) => (
            <option key={difficulty} value={difficulty}>
              {TECHNIQUE_DIFFICULTY_LABELS[difficulty]}
            </option>
          ))}
        </Select>
      </div>
      <div className={styles.row}>
        <TextInput
          label="ОД"
          type="number"
          min={0}
          value={form.ap_cost}
          onChange={(event) =>
            setForm((current) => ({ ...current, ap_cost: Number(event.target.value) || 0 }))
          }
        />
        <TextInput
          label="Чакра"
          type="number"
          min={0}
          value={form.chakra_cost}
          onChange={(event) =>
            setForm((current) => ({ ...current, chakra_cost: Number(event.target.value) || 0 }))
          }
        />
        <TextInput
          label="Урон"
          type="number"
          min={0}
          value={form.damage}
          onChange={(event) =>
            setForm((current) => ({ ...current, damage: Number(event.target.value) || 0 }))
          }
        />
        <TextInput
          label="Опыт до ур. 2"
          type="number"
          min={0}
          value={form.xp_required}
          onChange={(event) =>
            setForm((current) => ({ ...current, xp_required: Number(event.target.value) || 0 }))
          }
        />
      </div>
      <TextInput
        label="Стихии"
        hint="Через запятую"
        value={elementsText}
        onChange={(event) => setElementsText(event.target.value)}
      />
      <div>
        <p className={styles.sectionTitle}>Навыки</p>
        <div className={styles.skillGrid}>
          {SKILL_KEYS.map((key) => {
            const active = skills.includes(key);
            return (
              <button
                key={key}
                type="button"
                className={clsx(styles.skillToggle, active && styles.skillToggleActive)}
                aria-pressed={active}
                onClick={() =>
                  setSkills((current) =>
                    active ? current.filter((item) => item !== key) : [...current, key],
                  )
                }
              >
                {SKILL_LABELS[key]}
              </button>
            );
          })}
        </div>
      </div>
      <TextArea
        label="Описание"
        rows={3}
        value={form.description}
        onChange={(event) =>
          setForm((current) => ({ ...current, description: event.target.value }))
        }
      />

      <div className={styles.row}>
        <Button variant="ghost" onClick={onClose}>
          Отмена
        </Button>
        <Button
          type="submit"
          variant="primary"
          loading={mutation.isPending}
          disabled={!form.name.trim()}
        >
          Сохранить
        </Button>
      </div>
    </form>
  );
}

function TraitEditBody({
  id,
  onClose,
  onChanged,
}: {
  id: string;
  onClose: () => void;
  onChanged: () => void;
}) {
  const query = useQuery({ queryKey: ['archive-trait', id], queryFn: () => getTrait(id) });

  if (query.isLoading) {
    return <Skeleton height="200px" />;
  }
  if (query.isError || !query.data) {
    return <p className={styles.error}>Не удалось загрузить черту.</p>;
  }

  return <TraitEditForm trait={query.data} onClose={onClose} onChanged={onChanged} />;
}

function TraitEditForm({
  trait,
  onClose,
  onChanged,
}: {
  trait: TraitRecord;
  onClose: () => void;
  onChanged: () => void;
}) {
  const { toast } = useToast();
  const [form, setForm] = useState({
    name: trait.name,
    kind: trait.kind,
    cost: trait.cost,
    description: trait.description ?? '',
  });

  const mutation = useMutation({
    mutationFn: () =>
      updateTraitEntry(trait.id, {
        name: form.name.trim(),
        kind: form.kind,
        cost: form.cost,
        description: form.description.trim() || null,
      }),
    onSuccess: () => {
      toast('Черта обновлена', 'success');
      onChanged();
      onClose();
    },
    onError: (error: Error) => toast(error.message, 'error'),
  });

  return (
    <form
      className={styles.form}
      onSubmit={(event) => {
        event.preventDefault();
        mutation.mutate();
      }}
    >
      <TextInput
        label="Название"
        value={form.name}
        maxLength={120}
        required
        onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))}
      />
      <div className={styles.row}>
        <Select
          label="Категория"
          value={form.kind}
          onChange={(event) =>
            setForm((current) => ({ ...current, kind: event.target.value as TraitKind }))
          }
        >
          {TRAIT_KINDS.map((kind) => (
            <option key={kind.value} value={kind.value}>
              {kind.label}
            </option>
          ))}
        </Select>
        <TextInput
          label="Стоимость"
          type="number"
          value={form.cost}
          onChange={(event) =>
            setForm((current) => ({ ...current, cost: Number(event.target.value) || 0 }))
          }
        />
      </div>
      <TextArea
        label="Описание"
        rows={3}
        value={form.description}
        onChange={(event) =>
          setForm((current) => ({ ...current, description: event.target.value }))
        }
      />
      <div className={styles.row}>
        <Button variant="ghost" onClick={onClose}>
          Отмена
        </Button>
        <Button
          type="submit"
          variant="primary"
          loading={mutation.isPending}
          disabled={!form.name.trim()}
        >
          Сохранить
        </Button>
      </div>
    </form>
  );
}
