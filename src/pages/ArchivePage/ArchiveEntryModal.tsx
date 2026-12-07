import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { CopyPlus, Download, ExternalLink, Pencil, RotateCcw, Trash2 } from 'lucide-react';
import type { ArchiveEntry } from '@/features/chronicles/types';
import {
  downloadArchiveExport,
  duplicateArchiveEntry,
  exportArchiveEntry,
  purgeArchiveEntry,
  restoreArchiveEntry,
  softDeleteArchiveEntry,
} from '@/features/archive/api';
import { openCharacterInNewTab } from '@/lib/paths';
import { Modal } from '@/shared/ui/Modal/Modal';
import { Button } from '@/shared/ui/Button/Button';
import { Badge } from '@/shared/ui/Badge/Badge';
import { useToast } from '@/shared/ui/Toast/useToast';
import styles from './ArchiveForm.module.css';

const TYPE_LABELS: Record<ArchiveEntry['type'], string> = {
  technique: 'Техника',
  character: 'Персонаж',
  trait: 'Черта',
};

interface ArchiveEntryModalProps {
  entry: ArchiveEntry | null;
  onClose: () => void;
  onChanged: () => void;
  onEdit: (entry: ArchiveEntry) => void;
}

export function ArchiveEntryModal({ entry, onClose, onChanged, onEdit }: ArchiveEntryModalProps) {
  const { toast } = useToast();
  const [confirmPurgeId, setConfirmPurgeId] = useState<string | null>(null);
  const confirmPurge = Boolean(entry) && confirmPurgeId === entry?.id;

  const duplicateMutation = useMutation({
    mutationFn: () => duplicateArchiveEntry(entry!.type, entry!.id),
    onSuccess: () => {
      toast('Копия создана', 'success');
      onChanged();
      onClose();
    },
    onError: (error: Error) => toast(error.message, 'error'),
  });

  const deleteMutation = useMutation({
    mutationFn: () => softDeleteArchiveEntry(entry!.type, entry!.id),
    onSuccess: () => {
      toast('Запись перемещена в корзину', 'success');
      onChanged();
      onClose();
    },
    onError: (error: Error) => toast(error.message, 'error'),
  });

  const restoreMutation = useMutation({
    mutationFn: () => restoreArchiveEntry(entry!.type, entry!.id),
    onSuccess: () => {
      toast('Запись восстановлена', 'success');
      onChanged();
      onClose();
    },
    onError: (error: Error) => toast(error.message, 'error'),
  });

  const purgeMutation = useMutation({
    mutationFn: () => purgeArchiveEntry(entry!.type, entry!.id),
    onSuccess: () => {
      toast('Запись удалена навсегда', 'success');
      onChanged();
      onClose();
    },
    onError: (error: Error) => toast(error.message, 'error'),
  });

  const exportMutation = useMutation({
    mutationFn: async () => {
      if (!entry) {
        throw new Error('Запись не выбрана');
      }
      const payload = await exportArchiveEntry(entry.type, entry.id);
      downloadArchiveExport(entry, payload);
    },
    onSuccess: () => toast('JSON сохранён', 'success'),
    onError: (error: Error) => toast(error.message, 'error'),
  });

  const deleted = Boolean(entry?.deleted_at);
  const busy =
    duplicateMutation.isPending ||
    deleteMutation.isPending ||
    restoreMutation.isPending ||
    purgeMutation.isPending;

  return (
    <Modal
      open={Boolean(entry)}
      onClose={onClose}
      title={entry?.name ?? 'Запись Архива'}
      size="md"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Закрыть
          </Button>
          {entry && !deleted && (
            <>
              <Button
                variant="secondary"
                iconLeft={<CopyPlus size={16} />}
                loading={duplicateMutation.isPending}
                onClick={() => duplicateMutation.mutate()}
              >
                Дублировать
              </Button>
              <Button
                variant="ghost"
                iconLeft={<Download size={16} />}
                loading={exportMutation.isPending}
                onClick={() => exportMutation.mutate()}
              >
                Экспорт JSON
              </Button>
            </>
          )}
        </>
      }
    >
      {entry && (
        <div className={styles.form}>
          <div>
            <Badge tone={entry.type === 'character' ? 'success' : entry.type === 'technique' ? 'info' : 'warning'}>
              {TYPE_LABELS[entry.type]}
            </Badge>{' '}
            {entry.is_secret && <Badge tone="danger">Секретно</Badge>}{' '}
            {deleted && <Badge tone="warning">В корзине</Badge>}
          </div>

          <p className={styles.muted}>
            Источник: {entry.source_name ?? 'неизвестен'}
            <br />
            Изменено: {new Date(entry.updated_at).toLocaleString('ru-RU')}
          </p>

          <div className={styles.row}>
            {entry.type === 'character' && !deleted && (
              <Button
                variant="secondary"
                iconLeft={<ExternalLink size={16} />}
                onClick={() => openCharacterInNewTab(entry.id)}
              >
                Открыть лист
              </Button>
            )}
            {!deleted && entry.type !== 'character' && (
              <Button
                variant="secondary"
                iconLeft={<Pencil size={16} />}
                onClick={() => onEdit(entry)}
              >
                Редактировать
              </Button>
            )}
            {!deleted && (
              <Button
                variant="danger"
                iconLeft={<Trash2 size={16} />}
                loading={deleteMutation.isPending}
                disabled={busy}
                onClick={() => deleteMutation.mutate()}
              >
                В корзину
              </Button>
            )}
            {deleted && (
              <>
                <Button
                  variant="secondary"
                  iconLeft={<RotateCcw size={16} />}
                  loading={restoreMutation.isPending}
                  disabled={busy}
                  onClick={() => restoreMutation.mutate()}
                >
                  Восстановить
                </Button>
                <Button
                  variant="danger"
                  iconLeft={<Trash2 size={16} />}
                  loading={purgeMutation.isPending}
                  disabled={busy}
                  onClick={() => {
                    if (confirmPurge) {
                      purgeMutation.mutate();
                    } else {
                      setConfirmPurgeId(entry.id);
                    }
                  }}
                >
                  {confirmPurge ? 'Точно удалить?' : 'Удалить навсегда'}
                </Button>
              </>
            )}
          </div>

          {confirmPurge && (
            <p className={styles.error}>
              Запись будет удалена без возможности восстановления. Нажмите «Точно удалить?» для
              подтверждения.
            </p>
          )}
        </div>
      )}
    </Modal>
  );
}
