import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import {
  CONTAINER_KIND_LABELS,
  ITEM_TYPE_LABELS,
  type CharacterContainer,
  type CharacterItem,
  type ContainerKind,
  type ItemType,
} from '@/features/characters/bundle';
import {
  createContainer,
  createItem,
  updateContainer,
  updateItem,
  type ContainerInput,
  type ItemInput,
} from '@/features/characters/api';
import { Modal } from '@/shared/ui/Modal/Modal';
import { Button } from '@/shared/ui/Button/Button';
import { Select, TextArea, TextInput } from '@/shared/ui/Field/Field';
import { useToast } from '@/shared/ui/Toast/useToast';
import styles from './EquipmentPanel.module.css';

const CONTAINER_KINDS = Object.keys(CONTAINER_KIND_LABELS) as ContainerKind[];
const ITEM_TYPES = Object.keys(ITEM_TYPE_LABELS) as ItemType[];
const MODIFIER_KEYS = ['protection', 'speed', 'ap', 'damage'] as const;

interface ContainerModalProps {
  characterId: string;
  container?: CharacterContainer;
  onClose: () => void;
  onSaved: () => void;
}

export function ContainerModal({ characterId, container, onClose, onSaved }: ContainerModalProps) {
  const { toast } = useToast();
  const [form, setForm] = useState({
    name: container?.name ?? '',
    kind: container?.kind ?? 'backpack',
    capacity: container?.capacity ?? null,
  });

  const mutation = useMutation({
    mutationFn: () => {
      const payload: ContainerInput = {
        name: form.name.trim(),
        kind: form.kind,
        capacity: form.capacity,
      };
      return container
        ? updateContainer(container.id, payload)
        : createContainer(characterId, payload);
    },
    onSuccess: () => {
      toast(container ? 'Контейнер обновлён' : 'Контейнер создан', 'success');
      onSaved();
      onClose();
    },
    onError: (error: Error) => toast(error.message, 'error'),
  });

  return (
    <Modal
      open
      onClose={onClose}
      title={container ? `Контейнер: ${container.name}` : 'Новый контейнер'}
      size="sm"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Отмена
          </Button>
          <Button
            variant="primary"
            loading={mutation.isPending}
            disabled={!form.name.trim()}
            onClick={() => mutation.mutate()}
          >
            Сохранить
          </Button>
        </>
      }
    >
      <div className={styles.modalForm}>
        <TextInput
          label="Название"
          value={form.name}
          maxLength={80}
          required
          autoFocus
          onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))}
        />
        <div className={styles.modalRow}>
          <Select
            label="Тип"
            value={form.kind}
            onChange={(event) =>
              setForm((current) => ({ ...current, kind: event.target.value as ContainerKind }))
            }
          >
            {CONTAINER_KINDS.map((kind) => (
              <option key={kind} value={kind}>
                {CONTAINER_KIND_LABELS[kind]}
              </option>
            ))}
          </Select>
          <TextInput
            label="Вместимость"
            type="number"
            min={0}
            hint="Пусто — без ограничения"
            value={form.capacity ?? ''}
            onChange={(event) =>
              setForm((current) => ({
                ...current,
                capacity: event.target.value === '' ? null : Math.max(0, Number(event.target.value) || 0),
              }))
            }
          />
        </div>
      </div>
    </Modal>
  );
}

interface ItemModalProps {
  characterId: string;
  containers: CharacterContainer[];
  item?: CharacterItem;
  defaultContainerId: string | null;
  onClose: () => void;
  onSaved: () => void;
}

export function ItemModal({
  characterId,
  containers,
  item,
  defaultContainerId,
  onClose,
  onSaved,
}: ItemModalProps) {
  const { toast } = useToast();

  const extraModifiers = Object.fromEntries(
    Object.entries(item?.modifiers ?? {}).filter(
      ([key]) => !(MODIFIER_KEYS as readonly string[]).includes(key),
    ),
  );

  const [form, setForm] = useState({
    name: item?.name ?? '',
    item_type: item?.item_type ?? ('other' as ItemType),
    container_id: item ? (item.container_id ?? '') : (defaultContainerId ?? ''),
    quantity: item?.quantity ?? 1,
    weight: Number(item?.weight ?? 0),
    equipped: item?.equipped ?? false,
    description: item?.description ?? '',
  });

  const [modifiers, setModifiers] = useState<Record<(typeof MODIFIER_KEYS)[number], number>>({
    protection: modifierNumber(item, 'protection'),
    speed: modifierNumber(item, 'speed'),
    ap: modifierNumber(item, 'ap'),
    damage: modifierNumber(item, 'damage'),
  });

  const mutation = useMutation({
    mutationFn: () => {
      const numericModifiers: Record<string, number> = {};
      for (const key of MODIFIER_KEYS) {
        if (modifiers[key] !== 0) {
          numericModifiers[key] = modifiers[key];
        }
      }

      const payload: ItemInput = {
        name: form.name.trim(),
        item_type: form.item_type,
        container_id: form.container_id || null,
        description: form.description.trim() || null,
        quantity: Math.max(1, Math.trunc(form.quantity)),
        weight: Math.max(0, form.weight),
        equipped: form.equipped,
        modifiers: { ...extraModifiers, ...numericModifiers },
      };

      return item ? updateItem(item.id, payload) : createItem(characterId, payload);
    },
    onSuccess: () => {
      toast(item ? 'Предмет обновлён' : 'Предмет добавлен', 'success');
      onSaved();
      onClose();
    },
    onError: (error: Error) => toast(error.message, 'error'),
  });

  return (
    <Modal
      open
      onClose={onClose}
      title={item ? `Предмет: ${item.name}` : 'Новый предмет'}
      size="md"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Отмена
          </Button>
          <Button
            variant="primary"
            loading={mutation.isPending}
            disabled={!form.name.trim()}
            onClick={() => mutation.mutate()}
          >
            Сохранить
          </Button>
        </>
      }
    >
      <div className={styles.modalForm}>
        <TextInput
          label="Название"
          value={form.name}
          maxLength={120}
          required
          autoFocus
          onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))}
        />

        <div className={styles.modalRow}>
          <Select
            label="Тип"
            value={form.item_type}
            onChange={(event) =>
              setForm((current) => ({ ...current, item_type: event.target.value as ItemType }))
            }
          >
            {ITEM_TYPES.map((type) => (
              <option key={type} value={type}>
                {ITEM_TYPE_LABELS[type]}
              </option>
            ))}
          </Select>
          <Select
            label="Контейнер"
            value={form.container_id}
            onChange={(event) =>
              setForm((current) => ({ ...current, container_id: event.target.value }))
            }
          >
            <option value="">На персонаже</option>
            {containers.map((container) => (
              <option key={container.id} value={container.id}>
                {container.name}
              </option>
            ))}
          </Select>
        </div>

        <div className={styles.modalRow}>
          <TextInput
            label="Количество"
            type="number"
            min={1}
            value={form.quantity}
            onChange={(event) =>
              setForm((current) => ({
                ...current,
                quantity: Math.max(1, Math.trunc(Number(event.target.value) || 1)),
              }))
            }
          />
          <TextInput
            label="Вес за единицу"
            type="number"
            min={0}
            step={0.1}
            value={form.weight}
            onChange={(event) =>
              setForm((current) => ({ ...current, weight: Math.max(0, Number(event.target.value) || 0) }))
            }
          />
        </div>

        <label className={styles.checkbox}>
          <input
            type="checkbox"
            checked={form.equipped}
            onChange={(event) =>
              setForm((current) => ({ ...current, equipped: event.target.checked }))
            }
          />
          Надето / используется
        </label>

        <fieldset className={styles.modifiers}>
          <legend className={styles.legend}>Модификаторы</legend>
          <div className={styles.modifierGrid}>
            {MODIFIER_KEYS.map((key) => (
              <TextInput
                key={key}
                label={modifierLabel(key)}
                type="number"
                value={modifiers[key]}
                onChange={(event) =>
                  setModifiers((current) => ({
                    ...current,
                    [key]: Math.trunc(Number(event.target.value) || 0),
                  }))
                }
              />
            ))}
          </div>
          <p className={styles.modalHint}>
            Броня: защита и штрафы скорости/ОД. Оружие: урон. Нулевые значения не сохраняются.
          </p>
        </fieldset>

        <TextArea
          label="Описание"
          rows={3}
          value={form.description}
          onChange={(event) =>
            setForm((current) => ({ ...current, description: event.target.value }))
          }
        />
      </div>
    </Modal>
  );
}

function modifierNumber(item: CharacterItem | undefined, key: string): number {
  const value = Number(item?.modifiers?.[key]);
  return Number.isFinite(value) ? value : 0;
}

function modifierLabel(key: string): string {
  if (key === 'protection') return 'Защита';
  if (key === 'speed') return 'Скорость';
  if (key === 'ap') return 'ОД';
  if (key === 'damage') return 'Урон';
  return key;
}
