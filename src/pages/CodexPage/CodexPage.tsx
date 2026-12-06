import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { BookOpen, Pencil, Plus, ShieldCheck } from 'lucide-react';
import {
  listAllCodexEntries,
  listCodexCategories,
  listCodexEntries,
  type CodexCategory,
  type CodexEntry,
} from '@/features/codex/api';
import { getCodexAdminStatus } from '@/features/codex/admin-api';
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
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [entryId, setEntryId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [entryEditor, setEntryEditor] = useState<{ entry?: CodexEntry } | null>(null);
  const [categoryEditor, setCategoryEditor] = useState<{ category?: CodexCategory } | null>(null);

  const adminQuery = useQuery({
    queryKey: ['codex-admin-status'],
    queryFn: getCodexAdminStatus,
  });
  const isAdmin = adminQuery.data?.is_admin ?? false;

  const categoriesQuery = useQuery({
    queryKey: ['codex-categories'],
    queryFn: listCodexCategories,
  });

  const categories = categoriesQuery.data ?? [];
  const activeCategoryId =
    categories.find((category) => category.id === categoryId)?.id ?? categories[0]?.id ?? null;

  const entriesQuery = useQuery({
    queryKey: ['codex-entries', activeCategoryId, isAdmin],
    queryFn: () => listCodexEntries(activeCategoryId as string, isAdmin),
    enabled: Boolean(activeCategoryId),
  });

  const allEntriesQuery = useQuery({
    queryKey: ['codex-all-entries'],
    queryFn: listAllCodexEntries,
  });

  const entries = useMemo(() => entriesQuery.data ?? [], [entriesQuery.data]);
  const allEntries = useMemo(() => allEntriesQuery.data ?? [], [allEntriesQuery.data]);

  const trimmedSearch = search.trim().toLowerCase();
  const searching = trimmedSearch.length > 0;

  const visibleEntries = useMemo(() => {
    if (!searching) {
      return entries;
    }
    return allEntries.filter(
      (entry) =>
        entry.title.toLowerCase().includes(trimmedSearch) ||
        entry.slug.toLowerCase().includes(trimmedSearch) ||
        entry.body_md.toLowerCase().includes(trimmedSearch),
    );
  }, [allEntries, entries, searching, trimmedSearch]);

  const activeEntry = visibleEntries.find((entry) => entry.id === entryId) ?? visibleEntries[0] ?? null;

  function navigateToSlug(rawSlug: string) {
    const slug = rawSlug.trim().toLowerCase();
    const target = allEntries.find((entry) => entry.slug.toLowerCase() === slug);
    if (!target) {
      toast(`Статья «${rawSlug}» не найдена`, 'error');
      return;
    }
    setCategoryId(target.category_id);
    setEntryId(target.id);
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
                      setCategoryId(category.id);
                      setEntryId(null);
                      setSearch('');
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
          {entriesQuery.isLoading || (searching && allEntriesQuery.isLoading) ? (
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
                    onClick={() => setEntryId(entry.id)}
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
          title={activeEntry?.title ?? 'Статья'}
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
          {activeEntry ? (
            <article className={styles.markdown}>
              {!activeEntry.is_published && (
                <p>
                  <Badge tone="warning">Черновик — виден только администратору</Badge>
                </p>
              )}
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

function renderWikiLinks(body: string, allEntries: CodexEntry[]): string {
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
