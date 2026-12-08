import { useMemo, useState, type ReactNode } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Package, Pencil, Plus, ShieldCheck, Trash2 } from 'lucide-react';
import {
  CONTAINER_KIND_LABELS,
  ITEM_TYPE_LABELS,
  MODIFIER_LABELS,
  type CharacterBundle,
  type CharacterContainer,
  type CharacterItem,
} from '@/features/characters/bundle';
import { deleteContainer, deleteItem, updateItem } from '@/features/characters/api';
import { markLocalCharacterChange } from '@/features/characters/realtime';
import { patchCharacterBundle } from './bundleCache';
import { Panel } from '@/shared/ui/Panel/Panel';
import { Button } from '@/shared/ui/Button/Button';
import { IconButton } from '@/shared/ui/IconButton/IconButton';
import { Badge, type BadgeTone } from '@/shared/ui/Badge/Badge';
import { EmptyState } from '@/shared/ui/EmptyState/EmptyState';
import { Modal } from '@/shared/ui/Modal/Modal';
import { useToast } from '@/shared/ui/Toast/useToast';
import { ContainerModal, ItemModal } from './EquipmentModals';
import styles from './EquipmentPanel.module.css';

const ITEM_TONES: Record<string, BadgeTone> = {
  weapon: 'danger',
  armor: 'info',
  consumable: 'success',
  tool: 'warning',
  material: 'neutral',
  other: 'neutral',
};

interface EquipmentPanelProps {
  characterId: string;
  bundle: CharacterBundle;
  canEdit: boolean;
  onChanged: () => void;
}

type DeleteTarget = { kind: 'container' | 'item'; id: string; name: string };

export function EquipmentPanel({ characterId, bundle, canEdit, onChanged }: EquipmentPanelProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [containerEditor, setContainerEditor] = useState<{ container?: CharacterContainer } | null>(
    null,
  );
  const [itemEditor, setItemEditor] = useState<{
    item?: CharacterItem;
    containerId: string | null;
  } | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget | null>(null);

  const containers = useMemo(
    () =>
      [...bundle.containers].sort(
        (left, right) =>
          left.sort_order - right.sort_order || left.name.localeCompare(right.name, 'ru'),
      ),
    [bundle.containers],
  );

  const items = useMemo(
    () =>
      [...bundle.items].sort(
        (left, right) =>
          left.sort_order - right.sort_order || left.name.localeCompare(right.name, 'ru'),
      ),
    [bundle.items],
  );

  const ungrouped = items.filter((item) => !item.container_id);
  const totalWeight = items.reduce(
    (sum, item) => sum + Number(item.weight) * Math.max(1, item.quantity),
    0,
  );
  const protection = items
    .filter((item) => item.equipped)
    .reduce((sum, item) => sum + modifierNumber(item, 'protection'), 0);

  const equipMutation = useMutation({
    mutationFn: (item: CharacterItem) => updateItem(item.id, { equipped: !item.equipped }),
    onSuccess: (item) => {
      markLocalCharacterChange(characterId);
      patchCharacterBundle(queryClient, characterId, (current) => ({
        ...current,
        items: current.items.map((entry) => (entry.id === item.id ? item : entry)),
      }));
    },
    onError: (error: Error) => toast(error.message, 'error'),
  });

  const deleteMutation = useMutation({
    mutationFn: (target: DeleteTarget) =>
      target.kind === 'container' ? deleteContainer(target.id) : deleteItem(target.id),
    onSuccess: (_data, target) => {
      toast(
        target.kind === 'container'
          ? 'Контейнер удалён, предметы перенесены на персонажа'
          : 'Предмет удалён',
        'success',
      );
      setDeleteTarget(null);
      onChanged();
    },
    onError: (error: Error) => toast(error.message, 'error'),
  });

  const empty = containers.length === 0 && items.length === 0;

  return (
    <Panel
      title="Снаряжение"
      scroll
      actions={
        canEdit ? (
          <div className={styles.headerActions}>
            <Button
              size="sm"
              variant="secondary"
              iconLeft={<Plus size={14} />}
              onClick={() => setItemEditor({ containerId: null })}
            >
              Предмет
            </Button>
            <Button
              size="sm"
              variant="ghost"
              iconLeft={<Plus size={14} />}
              onClick={() => setContainerEditor({})}
            >
              Контейнер
            </Button>
          </div>
        ) : undefined
      }
    >
      {empty ? (
        <EmptyState
          icon={<Package size={24} />}
          title="Снаряжения пока нет"
          description={
            canEdit
              ? 'Добавьте предметы и контейнеры — они появятся на листе персонажа.'
              : 'Ведущий ещё не добавил снаряжение.'
          }
          action={
            canEdit ? (
              <Button
                variant="primary"
                iconLeft={<Plus size={16} />}
                onClick={() => setItemEditor({ containerId: null })}
              >
                Добавить предмет
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className={styles.content}>
          <div className={styles.summary}>
            <span className={styles.summaryItem}>
              <Package size={14} /> Предметов: {items.length}
            </span>
            <span className={styles.summaryItem}>Вес: {formatNumber(totalWeight)} кг</span>
            {protection > 0 && (
              <span className={styles.summaryItem}>
                <ShieldCheck size={14} /> Защита: {protection}
              </span>
            )}
          </div>

          {(ungrouped.length > 0 || containers.length === 0) && (
            <ItemGroup
              title="На персонаже"
              meta="Без контейнера"
              items={ungrouped}
              canEdit={canEdit}
              pendingEquipId={equipMutation.isPending ? equipMutation.variables?.id : undefined}
              onAdd={() => setItemEditor({ containerId: null })}
              onEdit={(item) => setItemEditor({ item, containerId: item.container_id })}
              onDelete={(item) =>
                setDeleteTarget({ kind: 'item', id: item.id, name: item.name })
              }
              onToggleEquip={(item) => equipMutation.mutate(item)}
            />
          )}

          {containers.map((container) => {
            const containerItems = items.filter((item) => item.container_id === container.id);
            const overCapacity =
              container.capacity !== null && containerItems.length > container.capacity;

            return (
              <ItemGroup
                key={container.id}
                title={container.name}
                meta={[
                  CONTAINER_KIND_LABELS[container.kind],
                  container.capacity !== null
                    ? `${containerItems.length} / ${container.capacity}`
                    : `${containerItems.length} шт.`,
                ].join(' · ')}
                tone={overCapacity ? 'danger' : undefined}
                items={containerItems}
                canEdit={canEdit}
                pendingEquipId={equipMutation.isPending ? equipMutation.variables?.id : undefined}
                onAdd={() => setItemEditor({ containerId: container.id })}
                onEdit={(item) => setItemEditor({ item, containerId: item.container_id })}
                onDelete={(item) =>
                  setDeleteTarget({ kind: 'item', id: item.id, name: item.name })
                }
                onToggleEquip={(item) => equipMutation.mutate(item)}
                containerActions={
                  canEdit && (
                    <>
                      <IconButton
                        label={`Редактировать контейнер «${container.name}»`}
                        size="sm"
                        onClick={() => setContainerEditor({ container })}
                      >
                        <Pencil size={14} />
                      </IconButton>
                      <IconButton
                        label={`Удалить контейнер «${container.name}»`}
                        size="sm"
                        variant="danger"
                        onClick={() =>
                          setDeleteTarget({
                            kind: 'container',
                            id: container.id,
                            name: container.name,
                          })
                        }
                      >
                        <Trash2 size={14} />
                      </IconButton>
                    </>
                  )
                }
              />
            );
          })}
        </div>
      )}

      {containerEditor && (
        <ContainerModal
          key={containerEditor.container?.id ?? 'new-container'}
          characterId={characterId}
          container={containerEditor.container}
          onClose={() => setContainerEditor(null)}
          onSaved={onChanged}
        />
      )}

      {itemEditor && (
        <ItemModal
          key={itemEditor.item?.id ?? `new-item-${itemEditor.containerId ?? 'character'}`}
          characterId={characterId}
          containers={containers}
          item={itemEditor.item}
          defaultContainerId={itemEditor.containerId}
          onClose={() => setItemEditor(null)}
          onSaved={onChanged}
        />
      )}

      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title={deleteTarget?.kind === 'container' ? 'Удалить контейнер?' : 'Удалить предмет?'}
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setDeleteTarget(null)}>
              Отмена
            </Button>
            <Button
              variant="danger"
              loading={deleteMutation.isPending}
              onClick={() => deleteTarget && deleteMutation.mutate(deleteTarget)}
            >
              Удалить
            </Button>
          </>
        }
      >
        <p className={styles.deleteText}>
          {deleteTarget?.kind === 'container'
            ? `Контейнер «${deleteTarget.name}» будет удалён. Предметы из него останутся у персонажа.`
            : `Предмет «${deleteTarget?.name ?? ''}» будет удалён без возможности восстановления.`}
        </p>
      </Modal>
    </Panel>
  );
}

interface ItemGroupProps {
  title: string;
  meta: string;
  tone?: BadgeTone;
  items: CharacterItem[];
  canEdit: boolean;
  pendingEquipId?: string;
  onAdd: () => void;
  onEdit: (item: CharacterItem) => void;
  onDelete: (item: CharacterItem) => void;
  onToggleEquip: (item: CharacterItem) => void;
  containerActions?: ReactNode;
}

function ItemGroup({
  title,
  meta,
  tone,
  items,
  canEdit,
  pendingEquipId,
  onAdd,
  onEdit,
  onDelete,
  onToggleEquip,
  containerActions,
}: ItemGroupProps) {
  return (
    <section className={styles.group}>
      <header className={styles.groupHeader}>
        <div className={styles.groupTitle}>
          <h3 className={styles.groupName}>{title}</h3>
          <span className={styles.groupMeta}>{meta}</span>
          {tone && <Badge tone={tone}>Переполнен</Badge>}
        </div>
        <div className={styles.groupActions}>
          {canEdit && (
            <IconButton label={`Добавить предмет в «${title}»`} size="sm" onClick={onAdd}>
              <Plus size={14} />
            </IconButton>
          )}
          {containerActions}
        </div>
      </header>

      {items.length === 0 ? (
        <p className={styles.emptyGroup}>Пусто</p>
      ) : (
        <ul className={styles.itemList}>
          {items.map((item) => (
            <li key={item.id} className={styles.item}>
              <div className={styles.itemInfo}>
                <div className={styles.itemTitle}>
                  <span className={styles.itemName}>{item.name}</span>
                  <Badge tone={ITEM_TONES[item.item_type] ?? 'neutral'}>
                    {ITEM_TYPE_LABELS[item.item_type]}
                  </Badge>
                  {item.equipped && <Badge tone="success">Надето</Badge>}
                </div>
                <div className={styles.itemMeta}>
                  {item.quantity !== 1 && <span>×{item.quantity}</span>}
                  <span>{formatNumber(Number(item.weight) * Math.max(1, item.quantity))} кг</span>
                  {modifierChips(item).map((chip) => (
                    <span key={chip.key} className={styles.modifierChip}>
                      {chip.label} {chip.value > 0 ? `+${chip.value}` : chip.value}
                    </span>
                  ))}
                </div>
                {item.description && <p className={styles.itemDescription}>{item.description}</p>}
              </div>

              {canEdit && (
                <div className={styles.itemActions}>
                  <IconButton
                    label={item.equipped ? 'Снять' : 'Надеть'}
                    size="sm"
                    variant={item.equipped ? 'default' : 'ghost'}
                    disabled={pendingEquipId === item.id}
                    onClick={() => onToggleEquip(item)}
                  >
                    <ShieldCheck size={14} />
                  </IconButton>
                  <IconButton label={`Редактировать «${item.name}»`} size="sm" onClick={() => onEdit(item)}>
                    <Pencil size={14} />
                  </IconButton>
                  <IconButton
                    label={`Удалить «${item.name}»`}
                    size="sm"
                    variant="danger"
                    onClick={() => onDelete(item)}
                  >
                    <Trash2 size={14} />
                  </IconButton>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function modifierNumber(item: CharacterItem, key: string): number {
  const value = Number(item.modifiers?.[key]);
  return Number.isFinite(value) ? value : 0;
}

function modifierChips(item: CharacterItem) {
  return Object.entries(item.modifiers)
    .map(([key, raw]) => ({ key, label: MODIFIER_LABELS[key] ?? key, value: Number(raw) }))
    .filter((chip) => Number.isFinite(chip.value) && chip.value !== 0);
}

function formatNumber(value: number): string {
  return value.toLocaleString('ru-RU', { maximumFractionDigits: 2 });
}
