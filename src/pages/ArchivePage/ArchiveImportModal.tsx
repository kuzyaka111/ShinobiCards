import { useState, type ChangeEvent } from 'react';
import { useMutation } from '@tanstack/react-query';
import { importArchiveEntry, type ArchiveEntryType } from '@/features/archive/api';
import { Modal } from '@/shared/ui/Modal/Modal';
import { Button } from '@/shared/ui/Button/Button';
import { TextArea } from '@/shared/ui/Field/Field';
import { Tabs } from '@/shared/ui/Tabs/Tabs';
import { useToast } from '@/shared/ui/Toast/useToast';
import styles from './ArchiveForm.module.css';

const MAX_FILE_BYTES = 1024 * 1024;

interface ArchiveImportModalProps {
  open: boolean;
  onClose: () => void;
  onImported: () => void;
}

export function ArchiveImportModal({ open, onClose, onImported }: ArchiveImportModalProps) {
  const { toast } = useToast();
  const [type, setType] = useState<ArchiveEntryType>('technique');
  const [text, setText] = useState('');
  const [fileName, setFileName] = useState('');
  const [error, setError] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: async () => {
      let parsed: unknown;
      try {
        parsed = JSON.parse(text);
      } catch {
        throw new Error('Файл не является корректным JSON');
      }
      if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
        throw new Error('Ожидается JSON-объект');
      }
      const payload = parsed as Record<string, unknown>;
      if (String(payload.schema_version) !== '1') {
        throw new Error('Неподдерживаемая версия схемы (ожидается schema_version: 1)');
      }
      return importArchiveEntry(type, payload);
    },
    onSuccess: () => {
      toast('Запись импортирована', 'success');
      onImported();
      onClose();
      setText('');
      setFileName('');
      setError(null);
    },
    onError: (mutationError: Error) => {
      setError(mutationError.message);
    },
  });

  async function handleFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      setError('Файл больше 1 МБ');
      return;
    }
    const content = await file.text();
    setText(content);
    setFileName(file.name);
    setError(null);

    try {
      const parsed = JSON.parse(content) as Record<string, unknown>;
      const payloadType = parsed.type;
      if (payloadType === 'technique' || payloadType === 'trait' || payloadType === 'character') {
        setType(payloadType);
      }
    } catch {
      // Validation happens on submit to show a single clear error.
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Загрузить JSON"
      size="lg"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Отмена
          </Button>
          <Button
            variant="primary"
            loading={mutation.isPending}
            disabled={!text.trim()}
            onClick={() => {
              setError(null);
              mutation.mutate();
            }}
          >
            Импортировать
          </Button>
        </>
      }
    >
      <div className={styles.form}>
        <Tabs
          ariaLabel="Тип импортируемой записи"
          className={styles.typeTabs}
          value={type}
          onChange={setType}
          items={[
            { value: 'character', label: 'Персонаж' },
            { value: 'technique', label: 'Техника' },
            { value: 'trait', label: 'Черта' },
          ]}
        />

        <label className={styles.fileInput}>
          <span className={styles.sectionTitle}>Файл</span>
          <input type="file" accept="application/json,.json" onChange={handleFile} />
        </label>
        {fileName && <p className={styles.muted}>Выбран файл: {fileName}</p>}

        <TextArea
          label="Или вставьте JSON"
          rows={10}
          value={text}
          spellCheck={false}
          onChange={(event) => {
            setText(event.target.value);
            setError(null);
          }}
        />

        {error && <p className={styles.error}>{error}</p>}
      </div>
    </Modal>
  );
}
