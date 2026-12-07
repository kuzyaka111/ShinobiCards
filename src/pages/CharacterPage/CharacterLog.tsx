import type { CharacterLogEntry } from '@/features/characters/bundle';
import styles from './CharacterLog.module.css';

interface CharacterLogProps {
  entries: CharacterLogEntry[];
  loading: boolean;
}

const KIND_LABELS: Record<string, string> = {
  technique: 'Техника',
  system: 'Система',
  status: 'Статус',
};

function formatTime(value: string) {
  return new Date(value).toLocaleString('ru-RU', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function CharacterLog({ entries, loading }: CharacterLogProps) {
  if (loading) {
    return <p className={styles.muted}>Загрузка журнала…</p>;
  }

  if (entries.length === 0) {
    return <p className={styles.muted}>Событий пока нет. Применённые техники появятся здесь.</p>;
  }

  return (
    <ul className={styles.list}>
      {entries.map((entry) => (
        <li key={entry.id} className={styles.item}>
          <div className={styles.meta}>
            <span className={styles.kind}>{KIND_LABELS[entry.kind] ?? entry.kind}</span>
            <time className={styles.time} dateTime={entry.created_at}>
              {formatTime(entry.created_at)}
            </time>
          </div>
          <span className={styles.message}>{entry.message}</span>
        </li>
      ))}
    </ul>
  );
}
