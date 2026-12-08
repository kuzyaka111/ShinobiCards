import { useEffect, useMemo, useState } from 'react';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { BookOpen, Pencil, Plus, ShieldCheck } from 'lucide-react';
import {
  getCodexEntry,
  listCodexCategories,
  listCodexIndex,
  searchCodexEntries,
  type CodexCategory,
  type CodexEntry,
  type CodexEntryIndex,
} from '@/features/codex/api';
import { getCodexAdminStatus } from '@/features/codex/admin-api';
import { db } from '@/lib/db';
import { PageHeader } from '@/shared/ui/PageHeader/PageHeader';
import { Panel } from '@/shared/ui/Panel/Panel';
import { Button } from '@/shared/ui/Button/Button';
import { IconButton } from '@/shared/ui/IconButton/IconButton';
import { Badge } from '@/shared/ui/Badge/Badge';
import { EmptyState } from '@/shared/ui/EmptyState/EmptyState';
import { Skeleton } from '@/shared/ui/Skeleton/Skeleton';
import { TextInput } from '@/shared/ui/Field/Field';
import { useToast } from '@/shared/ui/Toast/useToast';
import {
  CodexCategoryEditorModal,
  CodexEntryEditorModal,
} from './CodexEditorModal';
import styles from './CodexPage.module.css';

const WIKI_LINK_PREFIX = '#codex/';

export function CodexPage() {
  const { toast } = useToast();
  const [params, setParams] = useSearchParams();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [entryEditor, setEntryEditor] = useState<{ entry?: CodexEntry } | null>(null);
  const [categoryEditor, setCategoryEditor] = useState<{ category?: CodexCategory } | null>(null);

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

  const adminQuery = useQuery({
    queryKey: ['codex-admin-status'],
    queryFn: getCodexAdminStatus,
  });
  const isAdmin = adminQuery.data?.is_admin ?? false;

  useEffect(() => {
    const client = db();
    const channel = client.channel('codex-content-changes');
    const invalidate = () => {
      void queryClient.invalidateQueries({ queryKey: ['codex-categories'] });
      void queryClient.invalidateQueries({ queryKey: ['codex-index'] });
      void queryClient.invalidateQueries({ queryKey: ['codex-entry'] });
      void queryClient.invalidateQueries({ queryKey: ['codex-search'] });
    };
    for (const table of ['codex_categories', 'codex_entries'] as const) {
      channel.on('postgres_changes', { event: '*', schema: 'public', table }, invalidate);
    }
    channel.subscribe();
    return () => {
      void client.removeChannel(channel);
    };
  }, [queryClient]);

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      setSearchTerm(search.trim());
    }, 250);
    return () => window.clearTimeout(timeout);
  }, [search]);

  const categoriesQuery = useQuery({
    queryKey: ['codex-categories'],
    queryFn: listCodexCategories,
  });

  const indexQuery = useQuery({
    queryKey: ['codex-index'],
    queryFn: listCodexIndex,
  });

  const searching = searchTerm.length > 0;

  const searchQuery = useQuery({
    queryKey: ['codex-search', searchTerm, isAdmin],
    queryFn: () => searchCodexEntries(searchTerm, isAdmin),
    enabled: searching,
    placeholderData: keepPreviousData,
  });

  const categories = useMemo(() => categoriesQuery.data ?? [], [categoriesQuery.data]);
  const allEntries = useMemo<CodexEntryIndex[]>(
    () => indexQuery.data ?? [],
    [indexQuery.data],
  );

  const requestedCategorySlug = params.get('category');
  const requestedEntrySlug = params.get('entry');

  const requestedEntry = useMemo(
    () =>
      requestedEntrySlug
        ? allEntries.find((entry) => entry.slug === requestedEntrySlug)
        : undefined,
    [allEntries, requestedEntrySlug],
  );

  const activeCategory =
    (requestedEntry
      ? categories.find((category) => category.id === requestedEntry.category_id)
      : undefined) ??
    categories.find((category) => category.slug === requestedCategorySlug) ??
    categories[0] ??
    null;

  const activeCategoryId = activeCategory?.id ?? null;

  const entries = useMemo(
    () => allEntries.filter((entry) => entry.category_id === activeCategoryId),
    [allEntries, activeCategoryId],
  );

  const visibleEntries = searching ? (searchQuery.data ?? []) : entries;

  const activeEntryMeta =
    visibleEntries.find((entry) => entry.slug === requestedEntrySlug) ??
    visibleEntries[0] ??
    null;
  const activeEntryId = activeEntryMeta?.id ?? null;

  const entryQuery = useQuery({
    queryKey: ['codex-entry', activeEntryId],
    queryFn: () => getCodexEntry(activeEntryId as string),
    enabled: Boolean(activeEntryId),
  });

  // `activeEntry` holds the full markdown body; the list keeps only metadata.
  const activeEntry = entryQuery.data ?? null;

  function navigateToSlug(rawSlug: string) {
    const slug = rawSlug.trim().toLowerCase();
    const target = allEntries.find((entry) => entry.slug.toLowerCase() === slug);
    if (!target) {
      toast(`Статья «${rawSlug}» не найдена`, 'error');
      return;
    }
    const category = categories.find((item) => item.id === target.category_id);
    updateParams({ category: category?.slug ?? null, entry: target.slug }, false);
  }

  function openEntry(entry: CodexEntryIndex) {
    const category = categories.find((item) => item.id === entry.category_id);
    updateParams({ category: category?.slug ?? null, entry: entry.slug }, false);
  }

  const markdown = useMemo(
    () => (activeEntry ? renderWikiLinks(activeEntry.body_md, allEntries) : ''),
    [activeEntry, allEntries],
  );

  const canCreateEntry = categories.length > 0;

  return (
    <div className={styles.page}>
      <PageHeader
        title="Кодекс"
        subtitle="Справочник правил и мира"
        actions={
          isAdmin ? (
            <>
              <Badge tone="info">
                <span className={styles.adminBadge}>
                  <ShieldCheck size={14} /> Админ
                </span>
              </Badge>
              <Button
                variant="primary"
                iconLeft={<Plus size={16} />}
                disabled={!canCreateEntry}
                onClick={() => setEntryEditor({})}
              >
                Новая статья
              </Button>
            </>
          ) : undefined
        }
      />

      <div className={styles.toolbar}>
        <TextInput
          type="search"
          aria-label="Поиск по Кодексу"
          placeholder="Поиск по названию, slug и тексту…"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          fieldClassName={styles.searchField}
        />
        {searching && (
          <span className={styles.muted}>
            Найдено: {visibleEntries.length}
          </span>
        )}
      </div>

      <div className={styles.layout}>
        <Panel
          title="Категории"
          scroll
          className={styles.categories}
          actions={
            isAdmin ? (
              <IconButton label="Новая категория" size="sm" onClick={() => setCategoryEditor({})}>
                <Plus size={16} />
              </IconButton>
            ) : undefined
          }
        >
          {categoriesQuery.isLoading ? (
            <Skeleton height="120px" />
          ) : categories.length === 0 ? (
            <p className={styles.muted}>
              Категорий пока нет.
              {isAdmin ? ' Создайте первую категорию.' : ''}
            </p>
          ) : (
            <ul className={styles.list}>
              {categories.map((category) => (
                <li key={category.id} className={styles.itemRow}>
                  <button
                    type="button"
                    className={styles.item}
                    data-active={category.id === activeCategoryId || undefined}
                    onClick={() => {
                      setSearch('');
                      updateParams({ category: category.slug, entry: null }, false);
                    }}
                  >
                    {category.title}
                  </button>
                  {isAdmin && (
                    <IconButton
                      label={`Редактировать категорию «${category.title}»`}
                      size="sm"
                      onClick={() => setCategoryEditor({ category })}
                    >
                      <Pencil size={14} />
                    </IconButton>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel
          title={searching ? 'Результаты поиска' : 'Статьи'}
          scroll
          className={styles.entries}
          actions={
            isAdmin ? (
              <IconButton
                label="Новая статья"
                size="sm"
                disabled={!canCreateEntry}
                onClick={() => setEntryEditor({})}
              >
                <Plus size={16} />
              </IconButton>
            ) : undefined
          }
        >
          {indexQuery.isLoading || (searching && searchQuery.isLoading) ? (
            <Skeleton height="120px" />
          ) : visibleEntries.length === 0 ? (
            <p className={styles.muted}>
              {searching ? 'Ничего не найдено.' : 'В этой категории пока нет статей.'}
            </p>
          ) : (
            <ul className={styles.list}>
              {visibleEntries.map((entry) => (
                <li key={entry.id}>
                  <button
                    type="button"
                    className={styles.item}
                    data-active={entry.id === activeEntry?.id || undefined}
                    onClick={() => openEntry(entry)}
                  >
                    <span>{entry.title}</span>
                    {searching && (
                      <span className={styles.resultCategory}>
                        {categories.find((category) => category.id === entry.category_id)?.title ??
                          'Без категории'}
                      </span>
                    )}
                    {!entry.is_published && <span className={styles.draftMark}>черновик</span>}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel
          title={activeEntryMeta?.title ?? 'Статья'}
          scroll
          className={styles.content}
          actions={
            isAdmin && activeEntry ? (
              <IconButton
                label="Редактировать статью"
                size="sm"
                onClick={() => setEntryEditor({ entry: activeEntry })}
              >
                <Pencil size={16} />
              </IconButton>
            ) : undefined
          }
        >
          {activeEntryMeta ? (
            <article className={styles.markdown}>
              {!activeEntryMeta.is_published && (
                <p>
                  <Badge tone="warning">Черновик — виден только администратору</Badge>
                </p>
              )}
              {activeEntry ? (
                <ReactMarkdown
                  remarkPlugins={[remarkGfm]}
                  components={{
                    a: ({ href, children }) => {
                      if (href?.startsWith(WIKI_LINK_PREFIX)) {
                        const slug = decodeURIComponent(href.slice(WIKI_LINK_PREFIX.length));
                        return (
                          <button
                            type="button"
                            className={styles.wikiLink}
                            onClick={() => navigateToSlug(slug)}
                          >
                            {children}
                          </button>
                        );
                      }
                      return (
                        <a href={href} target="_blank" rel="noreferrer noopener">
                          {children}
                        </a>
                      );
                    },
                  }}
                >
                  {markdown}
                </ReactMarkdown>
              ) : (
                <Skeleton height="160px" />
              )}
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

      {entryEditor && (
        <CodexEntryEditorModal
          key={entryEditor.entry?.id ?? 'new-entry'}
          categories={categories}
          entry={entryEditor.entry}
          defaultCategoryId={activeCategoryId}
          onClose={() => setEntryEditor(null)}
        />
      )}

      {categoryEditor && (
        <CodexCategoryEditorModal
          key={categoryEditor.category?.id ?? 'new-category'}
          category={categoryEditor.category}
          onClose={() => setCategoryEditor(null)}
        />
      )}
    </div>
  );
}

function renderWikiLinks(body: string, allEntries: CodexEntryIndex[]): string {
  return body.replace(
    /\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g,
    (_match, rawSlug: string, customLabel?: string) => {
      const slug = rawSlug.trim();
      const target = allEntries.find((entry) => entry.slug.toLowerCase() === slug.toLowerCase());
      const label = customLabel?.trim() || target?.title || slug;
      const destination = target?.slug ?? slug;
      return `[${label}](${WIKI_LINK_PREFIX}${encodeURIComponent(destination)})`;
    },
  );
}

export type { CodexEntry };
