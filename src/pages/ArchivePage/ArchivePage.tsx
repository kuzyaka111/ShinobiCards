import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Search, Trash2, Upload } from 'lucide-react';
import clsx from 'clsx';
import { listArchiveEntries } from '@/features/archive/api';
import { db } from '@/lib/db';
import type { ArchiveEntry } from '@/features/chronicles/types';
import { PageHeader } from '@/shared/ui/PageHeader/PageHeader';
import { Button } from '@/shared/ui/Button/Button';
import { TextInput, Select } from '@/shared/ui/Field/Field';
import { Tabs } from '@/shared/ui/Tabs/Tabs';
import { Badge } from '@/shared/ui/Badge/Badge';
import { EmptyState } from '@/shared/ui/EmptyState/EmptyState';
import { Modal } from '@/shared/ui/Modal/Modal';
import { Skeleton } from '@/shared/ui/Skeleton/Skeleton';
import { ArchiveCreateModal } from './ArchiveCreateModal';
import { ArchiveImportModal } from './ArchiveImportModal';
import { ArchiveEntryModal } from './ArchiveEntryModal';
import { ArchiveEditModal } from './ArchiveEditModal';
import styles from './ArchivePage.module.css';

const TYPE_LABELS: Record<ArchiveEntry['type'], string> = {
  technique: 'Техника',
  character: 'Персонаж',
  trait: 'Черта',
};

const TYPE_TONES: Record<ArchiveEntry['type'], 'info' | 'success' | 'warning'> = {
  technique: 'info',
  character: 'success',
  trait: 'warning',
};

export function ArchivePage() {
  const [params, setParams] = useSearchParams();
  const queryClient = useQueryClient();

  useEffect(() => {
    const client = db();
    const channel = client.channel('archive-content-changes');
    let timer: number | null = null;

    // Only archive characters belong to this list. Chronicle sheets change all
    // the time during play and must not refresh the Archive on every click.
    function scheduleInvalidate() {
      if (timer !== null) {
        return;
      }
      timer = window.setTimeout(() => {
        timer = null;
        void queryClient.invalidateQueries({ queryKey: ['archive'] });
      }, 250);
    }

    for (const table of ['techniques', 'traits'] as const) {
      channel.on(
        'postgres_changes',
        { event: '*', schema: 'public', table },
        scheduleInvalidate,
      );
    }
    channel.on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'characters', filter: 'scope=eq.archive' },
      scheduleInvalidate,
    );
    channel.subscribe();
    return () => {
      if (timer !== null) {
        window.clearTimeout(timer);
      }
      void client.removeChannel(channel);
    };
  }, [queryClient]);

  const tab: 'active' | 'trash' = params.get('trash') === '1' ? 'trash' : 'active';
  const searchParam = params.get('q') ?? '';
  const [searchState, setSearchState] = useState({ value: searchParam, source: searchParam });
  if (searchState.source !== searchParam) {
    setSearchState({ value: searchParam, source: searchParam });
  }
  const search = searchState.value;
  const typeParam = params.get('type');
  const type: 'all' | ArchiveEntry['type'] =
    typeParam === 'technique' || typeParam === 'character' || typeParam === 'trait'
      ? typeParam
      : 'all';

  function updateParams(patch: Record<string, string | null>, replace = true) {
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        for (const [key, value] of Object.entries(patch)) {
          if (!value) {
            next.delete(key);
          } else {
            next.set(key, value);
          }
        }
        return next;
      },
      { replace },
    );
  }

  useEffect(() => {
    if (search === searchParam) {
      return;
    }
    const timeout = window.setTimeout(() => {
      setParams(
        (current) => {
          const next = new URLSearchParams(current);
          if (search) {
            next.set('q', search);
          } else {
            next.delete('q');
          }
          return next;
        },
        { replace: true },
      );
    }, 300);
    return () => window.clearTimeout(timeout);
  }, [search, searchParam, setParams]);

  const [addOpen, setAddOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [selected, setSelected] = useState<ArchiveEntry | null>(null);
  const [editing, setEditing] = useState<ArchiveEntry | null>(null);

  const filters = useMemo(
    () => ({ tab, search: searchParam, types: type === 'all' ? [] : [type] }),
    [tab, searchParam, type],
  );

  const entriesQuery = useQuery({
    queryKey: ['archive', filters],
    queryFn: () => listArchiveEntries(filters),
    placeholderData: keepPreviousData,
  });

  const entries = entriesQuery.data ?? [];

  function refresh() {
    void entriesQuery.refetch();
  }

  return (
    <div className={styles.page}>
      <PageHeader
        title="Архив"
        subtitle="Техники, персонажи и черты"
        actions={
          <Tabs
            ariaLabel="Раздел Архива"
            value={tab}
            onChange={(value) => updateParams({ trash: value === 'trash' ? '1' : null })}
            items={[
              { value: 'active', label: 'Действующий Архив' },
              { value: 'trash', label: 'Корзина' },
            ]}
          />
        }
      />

      <div className={styles.toolbar}>
        <div className={styles.search}>
          <TextInput
            placeholder="Поиск по названию…"
            value={search}
            onChange={(event) =>
              setSearchState({ value: event.target.value, source: searchParam })
            }
            aria-label="Поиск по названию"
          />
        </div>
        <Select
          aria-label="Тип записи"
          value={type}
          onChange={(event) =>
            updateParams({ type: event.target.value === 'all' ? null : event.target.value })
          }
          fieldClassName={styles.typeFilter}
        >
          <option value="all">Все типы</option>
          <option value="technique">Техники</option>
          <option value="character">Персонажи</option>
          <option value="trait">Черты</option>
        </Select>
      </div>

      <div className={styles.tableWrap}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th>Именование</th>
              <th>Тип</th>
              <th>Источник</th>
              <th>Дата изменения</th>
              <th>Секретно</th>
            </tr>
          </thead>
          <tbody>
            {entriesQuery.isLoading && (
              <tr>
                <td colSpan={5}>
                  <Skeleton height="80px" />
                </td>
              </tr>
            )}
            {!entriesQuery.isLoading &&
              entries.map((entry) => (
                <tr
                  key={`${entry.type}-${entry.id}`}
                  className={clsx(styles.row, styles.rowClickable)}
                  role="button"
                  tabIndex={0}
                  onClick={() => setSelected(entry)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault();
                      setSelected(entry);
                    }
                  }}
                >
                  <td className={styles.nameCell}>
                    <span className={styles.name}>{entry.name}</span>
                  </td>
                  <td>
                    <Badge tone={TYPE_TONES[entry.type]}>{TYPE_LABELS[entry.type]}</Badge>
                  </td>
                  <td className={styles.source}>{entry.source_name ?? '—'}</td>
                  <td className={styles.date}>{formatDate(entry.updated_at)}</td>
                  <td>
                    {entry.is_secret ? (
                      <Badge tone="danger">Да</Badge>
                    ) : (
                      <span className={styles.muted}>—</span>
                    )}
                  </td>
                </tr>
              ))}
          </tbody>
        </table>

        {!entriesQuery.isLoading && entries.length === 0 && (
          <EmptyState
            icon={tab === 'trash' ? <Trash2 size={24} /> : <Search size={24} />}
            title={tab === 'trash' ? 'Корзина пуста' : 'Ничего не найдено'}
            description={
              tab === 'trash'
                ? 'Удалённые записи будут появляться здесь.'
                : 'Измените фильтры или создайте новую запись.'
            }
          />
        )}

        {tab === 'active' && (
          <button type="button" className={styles.addRow} onClick={() => setAddOpen(true)}>
            <Plus size={18} />
            <span>Добавить запись</span>
          </button>
        )}
      </div>

      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="Новая запись" size="sm">
        <div className={styles.createOptions}>
          <Button
            variant="secondary"
            fullWidth
            iconLeft={<Plus size={16} />}
            onClick={() => {
              setAddOpen(false);
              setCreateOpen(true);
            }}
          >
            Создать
          </Button>
          <Button
            variant="secondary"
            fullWidth
            iconLeft={<Upload size={16} />}
            onClick={() => {
              setAddOpen(false);
              setImportOpen(true);
            }}
          >
            Загрузить JSON
          </Button>
        </div>
      </Modal>

      <ArchiveCreateModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreated={refresh}
      />

      <ArchiveImportModal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        onImported={refresh}
      />

      <ArchiveEntryModal
        entry={selected}
        onClose={() => setSelected(null)}
        onChanged={refresh}
        onEdit={(entry) => {
          setSelected(null);
          setEditing(entry);
        }}
      />

      <ArchiveEditModal
        entry={editing}
        onClose={() => setEditing(null)}
        onChanged={refresh}
      />
    </div>
  );
}

function formatDate(value: string): string {
  return new Intl.DateTimeFormat('ru-RU', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(value));
}
