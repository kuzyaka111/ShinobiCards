import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronRight, KeyRound, Plus, ScrollText } from 'lucide-react';
import { createChronicle, joinChronicle, listChronicles, type ChronicleSummary } from '@/features/chronicles/api';
import { useAuth } from '@/features/auth/useAuth';
import { readQueryCache, writeQueryCache } from '@/lib/queryCache';
import { useToast } from '@/shared/ui/Toast/useToast';
import { PageHeader } from '@/shared/ui/PageHeader/PageHeader';
import { Panel } from '@/shared/ui/Panel/Panel';
import { Button } from '@/shared/ui/Button/Button';
import { Modal } from '@/shared/ui/Modal/Modal';
import { TextInput } from '@/shared/ui/Field/Field';
import { EmptyState } from '@/shared/ui/EmptyState/EmptyState';
import { Badge } from '@/shared/ui/Badge/Badge';
import { Skeleton } from '@/shared/ui/Skeleton/Skeleton';
import styles from './ChroniclesPage.module.css';

// A day-old list is still useful as an instant first paint: React Query
// revalidates it in the background right away.
const CHRONICLES_CACHE_MAX_AGE = 24 * 60 * 60 * 1000;

function chroniclesCacheKey(userId: string): string {
  return `chronicles.${userId}`;
}

export function ChroniclesPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [createOpen, setCreateOpen] = useState(false);
  const [joinOpen, setJoinOpen] = useState(false);
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const userId = user?.id ?? null;

  const [cachedChronicles] = useState(() =>
    userId ? readQueryCache<ChronicleSummary[]>(chroniclesCacheKey(userId), CHRONICLES_CACHE_MAX_AGE) : null,
  );

  const chroniclesQuery = useQuery({
    queryKey: ['chronicles', userId],
    queryFn: async () => {
      const rows = await listChronicles();
      if (userId) {
        writeQueryCache(chroniclesCacheKey(userId), rows);
      }
      return rows;
    },
    enabled: Boolean(userId),
    initialData: cachedChronicles?.data,
    initialDataUpdatedAt: cachedChronicles?.at,
  });

  const createMutation = useMutation({
    mutationFn: createChronicle,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['chronicles'] });
      setCreateOpen(false);
      setName('');
      toast('Хроника создана', 'success');
    },
    onError: (error: Error) => toast(error.message, 'error'),
  });

  const joinMutation = useMutation({
    mutationFn: joinChronicle,
    onSuccess: (result) => {
      void queryClient.invalidateQueries({ queryKey: ['chronicles'] });
      setJoinOpen(false);
      setCode('');
      toast(`Вы присоединились к «${result.name}»`, 'success');
    },
    onError: (error: Error) => toast(error.message, 'error'),
  });

  const created = (chroniclesQuery.data ?? []).filter((chronicle) => chronicle.is_gm);
  const joined = (chroniclesQuery.data ?? []).filter(
    (chronicle) => !chronicle.is_gm && chronicle.gm_id !== user?.id,
  );

  return (
    <div className={styles.page}>
      <PageHeader
        title="Хроники"
        subtitle="Кампании, в которых вы ведущий или игрок"
        actions={
          <>
            <Button variant="secondary" iconLeft={<KeyRound size={16} />} onClick={() => setJoinOpen(true)}>
              Присоединиться
            </Button>
            <Button variant="primary" iconLeft={<Plus size={16} />} onClick={() => setCreateOpen(true)}>
              Создать Хронику
            </Button>
          </>
        }
      />

      <div className={styles.columns}>
        <Panel
          title="Созданные"
          scroll
          footer={
            <Button variant="secondary" fullWidth iconLeft={<Plus size={16} />} onClick={() => setCreateOpen(true)}>
              Новая Хроника
            </Button>
          }
        >
          {chroniclesQuery.isLoading ? (
            <div className={styles.skeletons}>
              <Skeleton height="40px" />
              <Skeleton height="40px" />
            </div>
          ) : created.length === 0 ? (
            <EmptyState
              icon={<ScrollText size={24} />}
              title="Пока нет Хроник"
              description="Создайте первую Хронику и пригласите игроков по коду."
            />
          ) : (
            <ul className={styles.list}>
              {created.map((chronicle) => (
                <li key={chronicle.id}>
                  <Link to={`/chronicles/${chronicle.id}`} className={styles.row}>
                    <span className={`${styles.monogram} ${styles.monogramGm}`} aria-hidden="true">
                      {chronicle.name.slice(0, 1).toUpperCase()}
                    </span>
                    <span className={styles.rowName}>{chronicle.name}</span>
                    <Badge tone="warning">Ведущий</Badge>
                    <ChevronRight size={18} className={styles.chevron} />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel
          title="Авторизованные"
          scroll
          footer={
            <Button variant="secondary" fullWidth onClick={() => setJoinOpen(true)}>
              Присоединиться по коду
            </Button>
          }
        >
          {chroniclesQuery.isLoading ? (
            <div className={styles.skeletons}>
              <Skeleton height="40px" />
              <Skeleton height="40px" />
            </div>
          ) : joined.length === 0 ? (
            <EmptyState
              icon={<ScrollText size={24} />}
              title="Вы пока не игрок"
              description="Введите код присоединения, который выдал ведущий."
            />
          ) : (
            <ul className={styles.list}>
              {joined.map((chronicle) => (
                <li key={chronicle.id}>
                  <Link to={`/chronicles/${chronicle.id}`} className={styles.row}>
                    <span className={styles.monogram} aria-hidden="true">
                      {chronicle.name.slice(0, 1).toUpperCase()}
                    </span>
                    <span className={styles.rowName}>{chronicle.name}</span>
                    <Badge tone="success">Игрок</Badge>
                    <ChevronRight size={18} className={styles.chevron} />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Новая Хроника"
        footer={
          <>
            <Button variant="ghost" onClick={() => setCreateOpen(false)}>
              Отмена
            </Button>
            <Button
              variant="primary"
              loading={createMutation.isPending}
              disabled={name.trim().length < 1}
              onClick={() => createMutation.mutate(name.trim())}
            >
              Создать
            </Button>
          </>
        }
      >
        <TextInput
          label="Название"
          value={name}
          maxLength={80}
          onChange={(event) => setName(event.target.value)}
          hint="Например: «Скрытая деревня»"
          autoFocus
        />
      </Modal>

      <Modal
        open={joinOpen}
        onClose={() => setJoinOpen(false)}
        title="Присоединиться к Хронике"
        footer={
          <>
            <Button variant="ghost" onClick={() => setJoinOpen(false)}>
              Отмена
            </Button>
            <Button
              variant="primary"
              loading={joinMutation.isPending}
              disabled={code.trim().length !== 8}
              onClick={() => joinMutation.mutate(code)}
            >
              Присоединиться
            </Button>
          </>
        }
      >
        <TextInput
          label="Код присоединения"
          value={code}
          maxLength={8}
          onChange={(event) => setCode(event.target.value.toUpperCase())}
          hint="8 символов, выдаёт ведущий Хроники"
          autoFocus
        />
      </Modal>
    </div>
  );
}
