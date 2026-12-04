import { useQuery } from '@tanstack/react-query';
import { useNavigate, useParams } from 'react-router-dom';
import { db } from '@/lib/db';
import type { Character } from '@/features/chronicles/types';
import { characterStatus } from '@/features/chronicles/types';
import { PageHeader } from '@/shared/ui/PageHeader/PageHeader';
import { Panel } from '@/shared/ui/Panel/Panel';
import { Button } from '@/shared/ui/Button/Button';
import { Badge } from '@/shared/ui/Badge/Badge';
import { Skeleton } from '@/shared/ui/Skeleton/Skeleton';
import { EmptyState } from '@/shared/ui/EmptyState/EmptyState';
import styles from './CharacterPage.module.css';

const STATUS_LABELS = {
  player: 'Игрок',
  abandoned: 'Покинут',
  npc: 'НПЦ',
} as const;

export function CharacterPage() {
  const { characterId = '' } = useParams();
  const navigate = useNavigate();

  const characterQuery = useQuery({
    queryKey: ['character', characterId],
    queryFn: async () => {
      const { data, error } = await db().from('characters').select('*').eq('id', characterId).single();
      if (error) {
        throw error;
      }
      return data as Character;
    },
    enabled: Boolean(characterId),
  });

  if (characterQuery.isLoading) {
    return <Skeleton height="320px" />;
  }

  if (characterQuery.isError || !characterQuery.data) {
    return (
      <EmptyState
        title="Персонаж недоступен"
        description="Возможно, у вас нет доступа или персонаж удалён."
        action={<Button onClick={() => navigate(-1)}>Назад</Button>}
      />
    );
  }

  const character = characterQuery.data;
  const status = characterStatus(character);

  return (
    <div className={styles.page}>
      <PageHeader
        title={character.name}
        subtitle={`Код: ${character.code}`}
        actions={<Badge tone={status === 'abandoned' ? 'warning' : status === 'npc' ? 'info' : 'neutral'}>{STATUS_LABELS[status]}</Badge>}
      />

      <div className={styles.layout}>
        <Panel title="Показатели" scroll>
          <div className={styles.placeholder}>
            <p className={styles.muted}>Здоровье, Чакра, Очки Удачи и производные параметры.</p>
            <p className={styles.muted}>Будут добавлены на следующем шаге.</p>
          </div>
        </Panel>

        <Panel title="Характеристики" scroll>
          <div className={styles.placeholder}>
            <p className={styles.muted}>Тело, Разум, Воля, Восприятие, Харизма и навыки.</p>
            <p className={styles.muted}>Будут добавлены на следующем шаге.</p>
          </div>
        </Panel>

        <Panel title="Техники" scroll>
          <div className={styles.placeholder}>
            <p className={styles.muted}>Аккордеон техник, Инь и Ян внутри Чакры.</p>
            <p className={styles.muted}>Будут добавлены на следующем шаге.</p>
          </div>
        </Panel>
      </div>
    </div>
  );
}
