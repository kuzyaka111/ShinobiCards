import { useState, type FormEvent, type ReactNode } from 'react';
import { ChevronRight, Minus, Plus, X } from 'lucide-react';
import clsx from 'clsx';
import type { CharacterBundle, CharacterStats } from '@/features/characters/bundle';
import type { ResourceField } from '@/features/characters/api';
import { Button } from '@/shared/ui/Button/Button';
import { IconButton } from '@/shared/ui/IconButton/IconButton';
import { ProgressBar } from '@/shared/ui/ProgressBar/ProgressBar';
import { InlineNumber } from '@/shared/ui/InlineNumber/InlineNumber';
import { Select, TextInput } from '@/shared/ui/Field/Field';
import styles from './ResourcePanel.module.css';

interface ResourceConfig {
  key: string;
  label: string;
  current: ResourceField;
  max: keyof CharacterStats;
  regen?: keyof CharacterStats;
  tone: 'health' | 'chakra' | 'neutral' | 'xp';
}

const RESOURCES: ResourceConfig[] = [
  { key: 'health', label: 'Здоровье', current: 'health_current', max: 'health_max', tone: 'health' },
  { key: 'chakra', label: 'Чакра', current: 'chakra_current', max: 'chakra_max', regen: 'chakra_regen', tone: 'chakra' },
  { key: 'nature', label: 'Природа', current: 'nature_current', max: 'nature_max', regen: 'nature_regen', tone: 'neutral' },
  { key: 'ap', label: 'Очки Действий', current: 'ap_current', max: 'ap_max', tone: 'neutral' },
  { key: 'reaction', label: 'Реакция', current: 'reaction_current', max: 'reaction_max', tone: 'neutral' },
  { key: 'luck', label: 'Очки Удачи', current: 'luck_points_current', max: 'luck_points_max', tone: 'xp' },
];

interface ResourcePanelProps {
  bundle: CharacterBundle;
  canEdit: boolean;
  pendingField: string | null;
  onDelta: (field: ResourceField, delta: number) => void;
  onSetMax: (maxField: keyof CharacterStats, value: number) => void;
  onAddStatus: (input: { name: string; kind: string; description?: string }) => Promise<void>;
  onDeleteStatus: (id: string) => void;
}

export function ResourcePanel({
  bundle,
  canEdit,
  pendingField,
  onDelta,
  onSetMax,
  onAddStatus,
  onDeleteStatus,
}: ResourcePanelProps) {
  const [chakraOpen, setChakraOpen] = useState(false);
  const { stats } = bundle;

  return (
    <div className={styles.panel}>
      {RESOURCES.map((resource) => {
        const current = stats[resource.current];
        const max = Number(stats[resource.max]);
        const regen = resource.regen ? Number(stats[resource.regen]) : 0;
        const isChakra = resource.key === 'chakra';

        return (
          <div key={resource.key} className={styles.resource}>
            <div className={styles.head}>
              {isChakra ? (
                <button
                  type="button"
                  className={styles.expand}
                  onClick={() => setChakraOpen((open) => !open)}
                  aria-expanded={chakraOpen}
                  aria-label={chakraOpen ? 'Свернуть Инь и Ян' : 'Развернуть Инь и Ян'}
                >
                  <ChevronRight size={16} className={clsx(styles.chevron, chakraOpen && styles.chevronOpen)} />
                </button>
              ) : (
                <span className={styles.expandSpacer} />
              )}
              <span className={styles.label}>{resource.label}</span>
              <div className={styles.controls}>
                <IconButton
                  label={`Уменьшить: ${resource.label}`}
                  size="sm"
                  disabled={!canEdit || pendingField === resource.current || current <= 0}
                  onClick={() => onDelta(resource.current, -1)}
                >
                  <Minus size={14} />
                </IconButton>
                <InlineNumber
                  value={current}
                  min={0}
                  max={max}
                  ariaLabel={`Текущее значение: ${resource.label}`}
                  disabled={!canEdit}
                  onCommit={(value) => onDelta(resource.current, value - current)}
                />
                <span className={styles.slash}>/</span>
                <InlineNumber
                  value={max}
                  min={0}
                  ariaLabel={`Максимум: ${resource.label}`}
                  disabled={!canEdit}
                  onCommit={(value) => onSetMax(resource.max, value)}
                />
                <IconButton
                  label={`Увеличить: ${resource.label}`}
                  size="sm"
                  disabled={!canEdit || pendingField === resource.current || current >= max}
                  onClick={() => onDelta(resource.current, 1)}
                >
                  <Plus size={14} />
                </IconButton>
                {regen > 0 && (
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={!canEdit || current >= max}
                    onClick={() => onDelta(resource.current, regen)}
                    title={`Восстановить ${regen}`}
                  >
                    +{regen}
                  </Button>
                )}
              </div>
            </div>
            <ProgressBar value={current} max={max} tone={resource.tone} label={resource.label} />

            {isChakra && chakraOpen && (
              <div className={styles.subResources}>
                <SubResource
                  label="Инь"
                  current={stats.yin_current}
                  max={stats.yin_max}
                  regen={stats.yin_regen}
                  canEdit={canEdit}
                  pending={pendingField === 'yin_current'}
                  onDelta={(delta) => onDelta('yin_current', delta)}
                  onSetMax={(value) =>
                    onSetMax('yin_max', value)
                  }
                />
                <SubResource
                  label="Ян"
                  current={stats.yang_current}
                  max={stats.yang_max}
                  regen={stats.yang_regen}
                  canEdit={canEdit}
                  pending={pendingField === 'yang_current'}
                  onDelta={(delta) => onDelta('yang_current', delta)}
                  onSetMax={(value) => onSetMax('yang_max', value)}
                />
              </div>
            )}
          </div>
        );
      })}

      <StatusList
        statuses={bundle.statuses}
        canEdit={canEdit}
        onAddStatus={onAddStatus}
        onDeleteStatus={onDeleteStatus}
      />
    </div>
  );
}

function SubResource({
  label,
  current,
  max,
  regen,
  canEdit,
  pending,
  onDelta,
  onSetMax,
}: {
  label: string;
  current: number;
  max: number;
  regen: number;
  canEdit: boolean;
  pending: boolean;
  onDelta: (delta: number) => void;
  onSetMax: (value: number) => void;
}) {
  return (
    <div className={styles.subResource}>
      <span className={styles.subLabel}>{label}</span>
      <div className={styles.controls}>
        <IconButton
          label={`Уменьшить: ${label}`}
          size="sm"
          disabled={!canEdit || pending || current <= 0}
          onClick={() => onDelta(-1)}
        >
          <Minus size={12} />
        </IconButton>
        <InlineNumber
          value={current}
          min={0}
          max={max}
          ariaLabel={`Текущее значение: ${label}`}
          disabled={!canEdit}
          onCommit={(value) => onDelta(value - current)}
        />
        <span className={styles.slash}>/</span>
        <InlineNumber
          value={max}
          min={0}
          ariaLabel={`Максимум: ${label}`}
          disabled={!canEdit}
          onCommit={onSetMax}
        />
        <IconButton
          label={`Увеличить: ${label}`}
          size="sm"
          disabled={!canEdit || pending || current >= max}
          onClick={() => onDelta(1)}
        >
          <Plus size={12} />
        </IconButton>
        {regen > 0 && (
          <Button size="sm" variant="ghost" disabled={!canEdit || current >= max} onClick={() => onDelta(regen)}>
            +{regen}
          </Button>
        )}
      </div>
    </div>
  );
}

function StatusList({
  statuses,
  canEdit,
  onAddStatus,
  onDeleteStatus,
}: {
  statuses: CharacterBundle['statuses'];
  canEdit: boolean;
  onAddStatus: (input: { name: string; kind: string; description?: string }) => Promise<void>;
  onDeleteStatus: (id: string) => void;
}) {
  const [name, setName] = useState('');
  const [kind, setKind] = useState('status');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!name.trim()) {
      return;
    }
    setSubmitting(true);
    try {
      await onAddStatus({ name: name.trim(), kind });
      setName('');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className={styles.statuses}>
      <h3 className={styles.statusTitle}>Статусы и травмы</h3>
      {statuses.length === 0 ? (
        <p className={styles.muted}>Нет активных статусов.</p>
      ) : (
        <ul className={styles.statusList}>
          {statuses.map((status) => (
            <li key={status.id} className={styles.statusItem}>
              <span>{status.name}</span>
              {canEdit && (
                <IconButton label={`Удалить статус: ${status.name}`} size="sm" onClick={() => onDeleteStatus(status.id)}>
                  <X size={12} />
                </IconButton>
              )}
            </li>
          ))}
        </ul>
      )}
      {canEdit && (
        <form className={styles.statusForm} onSubmit={handleSubmit}>
          <TextInput
            aria-label="Название статуса"
            placeholder="Новый статус"
            value={name}
            maxLength={80}
            onChange={(event) => setName(event.target.value)}
          />
          <Select aria-label="Тип статуса" value={kind} onChange={(event) => setKind(event.target.value)}>
            <option value="status">Статус</option>
            <option value="injury">Травма</option>
            <option value="other">Другое</option>
          </Select>
          <Button type="submit" size="sm" variant="secondary" loading={submitting} disabled={!name.trim()}>
            Добавить
          </Button>
        </form>
      )}
    </section>
  );
}

export function ResourceLegend({ children }: { children: ReactNode }) {
  return <p className={styles.muted}>{children}</p>;
}
