import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import clsx from 'clsx';
import type { SkillKey, TechniqueDifficulty, TechniqueRank } from '@/features/characters/bundle';
import { SKILL_LABELS, TECHNIQUE_DIFFICULTY_LABELS } from '@/features/characters/bundle';
import {
  createArchiveCharacter,
  createTechnique,
  createTrait,
  type ArchiveEntryType,
  type TraitKind,
} from '@/features/archive/api';
import { Modal } from '@/shared/ui/Modal/Modal';
import { Button } from '@/shared/ui/Button/Button';
import { TextArea, TextInput, Select } from '@/shared/ui/Field/Field';
import { Tabs } from '@/shared/ui/Tabs/Tabs';
import { useToast } from '@/shared/ui/Toast/useToast';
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

interface ArchiveCreateModalProps {
  open: boolean;
  onClose: () => void;
  onCreated: () => void;
}

export function ArchiveCreateModal({ open, onClose, onCreated }: ArchiveCreateModalProps) {
  const { toast } = useToast();
  const [type, setType] = useState<ArchiveEntryType>('character');

  const [character, setCharacter] = useState({
    name: '',
    clan: '',
    status: '',
    ryo: 0,
    is_secret: false,
  });

  const [technique, setTechnique] = useState({
    name: '',
    rank: 'E' as TechniqueRank,
    difficulty: 'normal' as TechniqueDifficulty,
    description: '',
    is_secret: false,
    ap_cost: 1,
    chakra_cost: 0,
    damage: 0,
    xp_required: 0,
  });
  const [techniqueSkills, setTechniqueSkills] = useState<SkillKey[]>([]);
  const [elementsText, setElementsText] = useState('');

  const [trait, setTrait] = useState({
    name: '',
    kind: 'special' as TraitKind,
    cost: 0,
    description: '',
    is_secret: false,
  });

  const mutation = useMutation({
    mutationFn: async () => {
      if (type === 'character') {
        return createArchiveCharacter({
          name: character.name.trim(),
          clan: character.clan.trim(),
          status: character.status.trim(),
          ryo: Math.max(0, Math.trunc(character.ryo)),
          is_secret: character.is_secret,
        });
      }
      if (type === 'technique') {
        return createTechnique({
          name: technique.name.trim(),
          rank: technique.rank,
          difficulty: technique.difficulty,
          elements: elementsText
            .split(',')
            .map((element) => element.trim())
            .filter(Boolean),
          skill_keys: techniqueSkills,
          description: technique.description.trim() || undefined,
          is_secret: technique.is_secret,
          level: {
            ap_cost: Math.max(0, Math.trunc(technique.ap_cost)),
            chakra_cost: Math.max(0, Math.trunc(technique.chakra_cost)),
            damage: Math.max(0, Math.trunc(technique.damage)),
            xp_required: Math.max(0, Math.trunc(technique.xp_required)),
          },
        });
      }
      return createTrait({
        name: trait.name.trim(),
        kind: trait.kind,
        cost: Math.trunc(trait.cost),
        description: trait.description.trim() || undefined,
        is_secret: trait.is_secret,
      });
    },
    onSuccess: () => {
      toast('Запись добавлена в Архив', 'success');
      onCreated();
      onClose();
      reset();
    },
    onError: (error: Error) => toast(error.message, 'error'),
  });

  function reset() {
    setCharacter({ name: '', clan: '', status: '', ryo: 0, is_secret: false });
    setTechnique({
      name: '',
      rank: 'E',
      difficulty: 'normal',
      description: '',
      is_secret: false,
      ap_cost: 1,
      chakra_cost: 0,
      damage: 0,
      xp_required: 0,
    });
    setTechniqueSkills([]);
    setElementsText('');
    setTrait({ name: '', kind: 'special', cost: 0, description: '', is_secret: false });
  }

  const name =
    type === 'character' ? character.name : type === 'technique' ? technique.name : trait.name;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Новая запись Архива"
      size="lg"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Отмена
          </Button>
          <Button
            variant="primary"
            loading={mutation.isPending}
            disabled={!name.trim()}
            onClick={() => mutation.mutate()}
          >
            Создать
          </Button>
        </>
      }
    >
      <div className={styles.form}>
        <Tabs
          ariaLabel="Тип записи"
          className={styles.typeTabs}
          value={type}
          onChange={setType}
          items={[
            { value: 'character', label: 'Персонаж' },
            { value: 'technique', label: 'Техника' },
            { value: 'trait', label: 'Черта' },
          ]}
        />

        {type === 'character' && (
          <>
            <TextInput
              label="Имя персонажа"
              value={character.name}
              maxLength={80}
              required
              autoFocus
              onChange={(event) =>
                setCharacter((form) => ({ ...form, name: event.target.value }))
              }
            />
            <div className={styles.row}>
              <TextInput
                label="Клан"
                value={character.clan}
                onChange={(event) =>
                  setCharacter((form) => ({ ...form, clan: event.target.value }))
                }
              />
              <TextInput
                label="Статус"
                value={character.status}
                onChange={(event) =>
                  setCharacter((form) => ({ ...form, status: event.target.value }))
                }
              />
              <TextInput
                label="Рё"
                type="number"
                min={0}
                value={character.ryo}
                onChange={(event) =>
                  setCharacter((form) => ({ ...form, ryo: Number(event.target.value) || 0 }))
                }
              />
            </div>
          </>
        )}

        {type === 'technique' && (
          <>
            <TextInput
              label="Название техники"
              value={technique.name}
              maxLength={120}
              required
              autoFocus
              onChange={(event) =>
                setTechnique((form) => ({ ...form, name: event.target.value }))
              }
            />
            <div className={styles.row}>
              <Select
                label="Ранг"
                value={technique.rank}
                onChange={(event) =>
                  setTechnique((form) => ({ ...form, rank: event.target.value as TechniqueRank }))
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
                value={technique.difficulty}
                onChange={(event) =>
                  setTechnique((form) => ({
                    ...form,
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
                value={technique.ap_cost}
                onChange={(event) =>
                  setTechnique((form) => ({ ...form, ap_cost: Number(event.target.value) || 0 }))
                }
              />
              <TextInput
                label="Чакра"
                type="number"
                min={0}
                value={technique.chakra_cost}
                onChange={(event) =>
                  setTechnique((form) => ({
                    ...form,
                    chakra_cost: Number(event.target.value) || 0,
                  }))
                }
              />
              <TextInput
                label="Урон"
                type="number"
                min={0}
                value={technique.damage}
                onChange={(event) =>
                  setTechnique((form) => ({ ...form, damage: Number(event.target.value) || 0 }))
                }
              />
              <TextInput
                label="Опыт до ур. 2"
                type="number"
                min={0}
                value={technique.xp_required}
                onChange={(event) =>
                  setTechnique((form) => ({
                    ...form,
                    xp_required: Number(event.target.value) || 0,
                  }))
                }
              />
            </div>
            <TextInput
              label="Стихии"
              hint="Через запятую, например: Огонь, Ветер"
              value={elementsText}
              onChange={(event) => setElementsText(event.target.value)}
            />
            <div>
              <p className={styles.sectionTitle}>Навыки</p>
              <div className={styles.skillGrid}>
                {SKILL_KEYS.map((key) => {
                  const active = techniqueSkills.includes(key);
                  return (
                    <button
                      key={key}
                      type="button"
                      className={clsx(styles.skillToggle, active && styles.skillToggleActive)}
                      aria-pressed={active}
                      onClick={() =>
                        setTechniqueSkills((current) =>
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
              value={technique.description}
              onChange={(event) =>
                setTechnique((form) => ({ ...form, description: event.target.value }))
              }
            />
          </>
        )}

        {type === 'trait' && (
          <>
            <TextInput
              label="Название черты"
              value={trait.name}
              maxLength={120}
              required
              autoFocus
              onChange={(event) => setTrait((form) => ({ ...form, name: event.target.value }))}
            />
            <div className={styles.row}>
              <Select
                label="Категория"
                value={trait.kind}
                onChange={(event) =>
                  setTrait((form) => ({ ...form, kind: event.target.value as TraitKind }))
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
                value={trait.cost}
                onChange={(event) =>
                  setTrait((form) => ({ ...form, cost: Number(event.target.value) || 0 }))
                }
              />
            </div>
            <TextArea
              label="Описание"
              rows={3}
              value={trait.description}
              onChange={(event) =>
                setTrait((form) => ({ ...form, description: event.target.value }))
              }
            />
          </>
        )}

        <label className={styles.checkbox}>
          <input
            type="checkbox"
            checked={
              type === 'character'
                ? character.is_secret
                : type === 'technique'
                  ? technique.is_secret
                  : trait.is_secret
            }
            onChange={(event) => {
              const checked = event.target.checked;
              if (type === 'character') {
                setCharacter((form) => ({ ...form, is_secret: checked }));
              } else if (type === 'technique') {
                setTechnique((form) => ({ ...form, is_secret: checked }));
              } else {
                setTrait((form) => ({ ...form, is_secret: checked }));
              }
            }}
          />
          Секретная запись (видна только вам)
        </label>
      </div>
    </Modal>
  );
}
