import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { BookOpen } from 'lucide-react';
import { listCodexCategories, listCodexEntries, type CodexEntry } from '@/features/codex/api';
import { PageHeader } from '@/shared/ui/PageHeader/PageHeader';
import { Panel } from '@/shared/ui/Panel/Panel';
import { EmptyState } from '@/shared/ui/EmptyState/EmptyState';
import { Skeleton } from '@/shared/ui/Skeleton/Skeleton';
import styles from './CodexPage.module.css';

export function CodexPage() {
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [entryId, setEntryId] = useState<string | null>(null);

  const categoriesQuery = useQuery({
    queryKey: ['codex-categories'],
    queryFn: listCodexCategories,
  });

  const categories = categoriesQuery.data ?? [];
  const activeCategoryId = categoryId ?? categories[0]?.id ?? null;

  const entriesQuery = useQuery({
    queryKey: ['codex-entries', activeCategoryId],
    queryFn: () => listCodexEntries(activeCategoryId as string),
    enabled: Boolean(activeCategoryId),
  });

  const entries = entriesQuery.data ?? [];
  const activeEntry = entries.find((entry) => entry.id === entryId) ?? entries[0] ?? null;

  return (
    <div className={styles.page}>
      <PageHeader title="Кодекс" subtitle="Справочник правил и мира" />

      <div className={styles.layout}>
        <Panel title="Категории" scroll className={styles.categories}>
          {categoriesQuery.isLoading ? (
            <Skeleton height="120px" />
          ) : categories.length === 0 ? (
            <p className={styles.muted}>Категорий пока нет.</p>
          ) : (
            <ul className={styles.list}>
              {categories.map((category) => (
                <li key={category.id}>
                  <button
                    type="button"
                    className={styles.item}
                    data-active={category.id === activeCategoryId || undefined}
                    onClick={() => setCategoryId(category.id)}
                  >
                    {category.name}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel title="Статьи" scroll className={styles.entries}>
          {entriesQuery.isLoading ? (
            <Skeleton height="120px" />
          ) : entries.length === 0 ? (
            <p className={styles.muted}>В этой категории пока нет статей.</p>
          ) : (
            <ul className={styles.list}>
              {entries.map((entry) => (
                <li key={entry.id}>
                  <button
                    type="button"
                    className={styles.item}
                    data-active={entry.id === activeEntry?.id || undefined}
                    onClick={() => setEntryId(entry.id)}
                  >
                    {entry.title}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel title={activeEntry?.title ?? 'Статья'} scroll className={styles.content}>
          {activeEntry ? (
            <article className={styles.markdown}>
              <ReactMarkdown remarkPlugins={[remarkGfm]}>{activeEntry.body_md}</ReactMarkdown>
            </article>
          ) : (
            <EmptyState
              icon={<BookOpen size={24} />}
              title="Выберите статью"
              description="Слева — категории и список статей Кодекса."
            />
          )}
        </Panel>
      </div>
    </div>
  );
}

export type { CodexEntry };
