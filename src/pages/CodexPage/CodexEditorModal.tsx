import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import {
  createCodexCategory,
  createCodexEntry,
  deleteCodexCategory,
  deleteCodexEntry,
  normalizeSlug,
  updateCodexCategory,
  updateCodexEntry,
  type CodexCategory,
  type CodexEntry,
} from '@/features/codex/api';
import { Modal } from '@/shared/ui/Modal/Modal';
import { Button } from '@/shared/ui/Button/Button';
import { TextArea, TextInput, Select } from '@/shared/ui/Field/Field';
import { useToast } from '@/shared/ui/Toast/useToast';
import { useInvalidateCodex } from './useInvalidateCodex';
import styles from './CodexEditor.module.css';

interface EntryEditorProps {
  categories: CodexCategory[];
  entry?: CodexEntry;
  defaultCategoryId: string | null;
  onClose: () => void;
}

export function CodexEntryEditorModal({
  categories,
  entry,
  defaultCategoryId,
  onClose,
}: EntryEditorProps) {
  const { toast } = useToast();
  const invalidate = useInvalidateCodex();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [slugTouched, setSlugTouched] = useState(Boolean(entry));
  const [form, setForm] = useState({
    category_id: entry?.category_id ?? defaultCategoryId ?? categories[0]?.id ?? '',
    slug: entry?.slug ?? '',
    title: entry?.title ?? '',
    body_md: entry?.body_md ?? '',
    sort_order: entry?.sort_order ?? 0,
    is_published: entry?.is_published ?? true,
  });

  const saveMutation = useMutation({
    mutationFn: () => {
      const payload = {
        category_id: form.category_id,
        slug: normalizeSlug(form.slug || form.title),
        title: form.title.trim(),
        body_md: form.body_md,
        sort_order: Math.trunc(form.sort_order) || 0,
        is_published: form.is_published,
      };
      if (!payload.slug) {
        throw new Error('Укажите slug статьи');
      }
      return entry ? updateCodexEntry(entry.id, payload) : createCodexEntry(payload);
    },
    onSuccess: () => {
      toast(entry ? 'Статья обновлена' : 'Статья создана', 'success');
      invalidate();
      onClose();
    },
    onError: (error: Error) => {
      if (error.message.includes('duplicate key')) {
        toast('Статья с таким slug уже существует', 'error');
        return;
      }
      toast(error.message, 'error');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: () => deleteCodexEntry(entry!.id),
    onSuccess: () => {
      toast('Статья удалена', 'success');
      invalidate();
      onClose();
    },
    onError: (error: Error) => toast(error.message, 'error'),
  });

  return (
    <Modal
      open
      onClose={onClose}
      title={entry ? `Редактировать статью: ${entry.title}` : 'Новая статья Кодекса'}
      size="lg"
      footer={
        <div className={styles.actions}>
          {entry && (
            <Button
              variant="danger"
              loading={deleteMutation.isPending}
              onClick={() => {
                if (confirmDelete) {
                  deleteMutation.mutate();
                } else {
                  setConfirmDelete(true);
                }
              }}
            >
              {confirmDelete ? 'Точно удалить?' : 'Удалить'}
            </Button>
          )}
          <Button variant="ghost" onClick={onClose}>
            Отмена
          </Button>
          <Button
            variant="primary"
            loading={saveMutation.isPending}
            disabled={!form.title.trim() || !form.category_id}
            onClick={() => saveMutation.mutate()}
          >
            Сохранить
          </Button>
        </div>
      }
    >
      <div className={styles.form}>
        <div className={styles.row}>
          <Select
            label="Категория"
            value={form.category_id}
            onChange={(event) =>
              setForm((current) => ({ ...current, category_id: event.target.value }))
            }
          >
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.title}
              </option>
            ))}
          </Select>
          <TextInput
            label="Порядок"
            type="number"
            value={form.sort_order}
            onChange={(event) =>
              setForm((current) => ({ ...current, sort_order: Number(event.target.value) || 0 }))
            }
          />
        </div>

        <TextInput
          label="Заголовок"
          value={form.title}
          required
          maxLength={160}
          onChange={(event) => {
            const title = event.target.value;
            setForm((current) => ({
              ...current,
              title,
              slug: slugTouched ? current.slug : normalizeSlug(title),
            }));
          }}
        />

        <div className={styles.slugRow}>
          <TextInput
            label="Slug"
            hint="Генерируется из заголовка, можно изменить"
            value={form.slug}
            required
            onChange={(event) => {
              setSlugTouched(true);
              setForm((current) => ({ ...current, slug: event.target.value }));
            }}
          />
          <Button
            variant="secondary"
            onClick={() => {
              setSlugTouched(false);
              setForm((current) => ({ ...current, slug: normalizeSlug(current.title) }));
            }}
          >
            Из заголовка
          </Button>
        </div>

        <TextArea
          label="Текст статьи (Markdown)"
          rows={16}
          spellCheck={false}
          hint="Ссылки на другие статьи: [[slug]]. Поддерживается Markdown и GFM-таблицы."
          value={form.body_md}
          onChange={(event) => setForm((current) => ({ ...current, body_md: event.target.value }))}
        />

        <label className={styles.checkbox}>
          <input
            type="checkbox"
            checked={form.is_published}
            onChange={(event) =>
              setForm((current) => ({ ...current, is_published: event.target.checked }))
            }
          />
          Опубликовано (видно всем)
        </label>

        {confirmDelete && (
          <p className={styles.error}>
            Статья будет удалена без возможности восстановления. Нажмите «Точно удалить?» для
            подтверждения.
          </p>
        )}
      </div>
    </Modal>
  );
}

interface CategoryEditorProps {
  category?: CodexCategory;
  onClose: () => void;
}

export function CodexCategoryEditorModal({ category, onClose }: CategoryEditorProps) {
  const { toast } = useToast();
  const invalidate = useInvalidateCodex();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [slugTouched, setSlugTouched] = useState(Boolean(category));
  const [form, setForm] = useState({
    title: category?.title ?? '',
    slug: category?.slug ?? '',
    description: category?.description ?? '',
    sort_order: category?.sort_order ?? 0,
  });

  const saveMutation = useMutation({
    mutationFn: () => {
      const payload = {
        title: form.title.trim(),
        slug: normalizeSlug(form.slug || form.title),
        description: form.description.trim(),
        sort_order: Math.trunc(form.sort_order) || 0,
      };
      if (!payload.slug) {
        throw new Error('Укажите slug категории');
      }
      return category
        ? updateCodexCategory(category.id, payload)
        : createCodexCategory(payload);
    },
    onSuccess: () => {
      toast(category ? 'Категория обновлена' : 'Категория создана', 'success');
      invalidate();
      onClose();
    },
    onError: (error: Error) => {
      if (error.message.includes('duplicate key')) {
        toast('Категория с таким slug уже существует', 'error');
        return;
      }
      toast(error.message, 'error');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: () => deleteCodexCategory(category!.id),
    onSuccess: () => {
      toast('Категория и её статьи удалены', 'success');
      invalidate();
      onClose();
    },
    onError: (error: Error) => toast(error.message, 'error'),
  });

  return (
    <Modal
      open
      onClose={onClose}
      title={category ? `Редактировать категорию: ${category.title}` : 'Новая категория Кодекса'}
      size="md"
      footer={
        <div className={styles.actions}>
          {category && (
            <Button
              variant="danger"
              loading={deleteMutation.isPending}
              onClick={() => {
                if (confirmDelete) {
                  deleteMutation.mutate();
                } else {
                  setConfirmDelete(true);
                }
              }}
            >
              {confirmDelete ? 'Удалить со статьями?' : 'Удалить'}
            </Button>
          )}
          <Button variant="ghost" onClick={onClose}>
            Отмена
          </Button>
          <Button
            variant="primary"
            loading={saveMutation.isPending}
            disabled={!form.title.trim()}
            onClick={() => saveMutation.mutate()}
          >
            Сохранить
          </Button>
        </div>
      }
    >
      <div className={styles.form}>
        <TextInput
          label="Название"
          value={form.title}
          required
          maxLength={120}
          onChange={(event) => {
            const title = event.target.value;
            setForm((current) => ({
              ...current,
              title,
              slug: slugTouched ? current.slug : normalizeSlug(title),
            }));
          }}
        />
        <div className={styles.row}>
          <TextInput
            label="Slug"
            value={form.slug}
            required
            onChange={(event) => {
              setSlugTouched(true);
              setForm((current) => ({ ...current, slug: event.target.value }));
            }}
          />
          <TextInput
            label="Порядок"
            type="number"
            value={form.sort_order}
            onChange={(event) =>
              setForm((current) => ({ ...current, sort_order: Number(event.target.value) || 0 }))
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

        {confirmDelete && (
          <p className={styles.error}>
            Вместе с категорией будут удалены все её статьи. Нажмите «Удалить со статьями?» для
            подтверждения.
          </p>
        )}
      </div>
    </Modal>
  );
}
