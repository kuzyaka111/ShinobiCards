import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Plus, Search, Trash2, Upload } from 'lucide-react';
import clsx from 'clsx';
import { listArchiveEntries } from '@/features/archive/api';
import { openCharacterInNewTab } from '@/lib/paths';
import type { ArchiveEntry } from '@/features/chronicles/types';
import { PageHeader } from '@/shared/ui/PageHeader/PageHeader';
import { Button } from '@/shared/ui/Button/Button';
import { TextInput, Select } from '@/shared/ui/Field/Field';
import { Tabs } from '@/shared/ui/Tabs/Tabs';
import { Badge } from '@/shared/ui/Badge/Badge';
import { EmptyState } from '@/shared/ui/EmptyState/EmptyState';
import { Modal } from '@/shared/ui/Modal/Modal';
import { Skeleton } from '@/shared/ui/Skeleton/Skeleton';
import { useToast } from '@/shared/ui/Toast/useToast';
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
  const { toast } = useToast();
  const [tab, setTab] = useState<'active' | 'trash'>('active');
  const [search, setSearch] = useState('');
  const [type, setType] = useState<'all' | ArchiveEntry['type']>('all');
  const [createOpen, setCreateOpen] = useState(false);

  const filters = useMemo(
    () => ({ tab, search, types: type === 'all' ? [] : [type] }),
    [tab, search, type],
  );

  const entriesQuery = useQuery({
    queryKey: ['archive', filters],
    queryFn: () => listArchiveEntries(filters),
  });

  const entries = entriesQuery.data ?? [];

  return (
    <div className={styles.page}>
      <PageHeader
        title="Архив"
        subtitle="Техники, персонажи и черты"
        actions={
          <Tabs
            ariaLabel="Раздел Архива"
            value={tab}
            onChange={setTab}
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
            onChange={(event) => setSearch(event.target.value)}
            aria-label="Поиск по названию"
          />
        </div>
        <Select
          aria-label="Тип записи"
          value={type}
          onChange={(event) => setType(event.target.value as typeof type)}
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
              <th>Дата изменения</th>
              <th>Секретно</th>
            </tr>
          </thead>
          <tbody>
            {entriesQuery.isLoading && (
              <tr>
                <td colSpan={4}>
                  <Skeleton height="80px" />
                </td>
              </tr>
            )}
            {!entriesQuery.isLoading &&
              entries.map((entry) => (
                <tr
                  key={`${entry.type}-${entry.id}`}
                  className={clsx(styles.row, entry.type === 'character' && styles.rowClickable)}
                  onClick={() => {
                    if (entry.type === 'character') {
                      openCharacterInNewTab(entry.id);
                    }
                  }}
                >
                  <td className={styles.nameCell}>
                    <span className={styles.name}>{entry.name}</span>
                  </td>
                  <td>
                    <Badge tone={TYPE_TONES[entry.type]}>{TYPE_LABELS[entry.type]}</Badge>
                  </td>
                  <td className={styles.date}>{formatDate(entry.updated_at)}</td>
                  <td>{entry.is_secret ? <Badge tone="danger">Да</Badge> : <span className={styles.muted}>—</span>}</td>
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
          <button type="button" className={styles.addRow} onClick={() => setCreateOpen(true)}>
            <Plus size={18} />
            <span>Добавить запись</span>
          </button>
        )}
      </div>

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Новая запись" size="sm">
        <div className={styles.createOptions}>
          <Button
            variant="secondary"
            fullWidth
            iconLeft={<Plus size={16} />}
            onClick={() => {
              setCreateOpen(false);
              toast('Мастер создания появится в следующем обновлении', 'info');
            }}
          >
            Создать вручную
          </Button>
          <Button
            variant="secondary"
            fullWidth
            iconLeft={<Upload size={16} />}
            onClick={() => {
              setCreateOpen(false);
              toast('Импорт JSON появится в следующем обновлении', 'info');
            }}
          >
            Загрузить JSON
          </Button>
        </div>
      </Modal>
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
