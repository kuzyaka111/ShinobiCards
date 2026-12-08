import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { MoreHorizontal, Plus, Settings2, UserPlus } from 'lucide-react';
import {
  getChronicle,
  getChronicleSettings,
  listChronicleMembers,
  regenerateJoinCode,
} from '@/features/chronicles/api';
import type { Character } from '@/features/chronicles/types';
import { characterStatus } from '@/features/chronicles/types';
import {
  assignCharacter,
  createCharacter,
  listChronicleCharacters,
  makeCharacterNpc,
  returnCharacterToPlayer,
} from '@/features/characters/api';
import { useAuth } from '@/features/auth/useAuth';
import { db } from '@/lib/db';
import { openCharacterInNewTab } from '@/lib/paths';
import { PageHeader } from '@/shared/ui/PageHeader/PageHeader';
import { Panel } from '@/shared/ui/Panel/Panel';
import { Button } from '@/shared/ui/Button/Button';
import { Badge, type BadgeTone } from '@/shared/ui/Badge/Badge';
import { Modal } from '@/shared/ui/Modal/Modal';
import { TextInput } from '@/shared/ui/Field/Field';
import { ContextMenu, type ContextMenuItem } from '@/shared/ui/ContextMenu/ContextMenu';
import { EmptyState } from '@/shared/ui/EmptyState/EmptyState';
import { Skeleton } from '@/shared/ui/Skeleton/Skeleton';
import { useToast } from '@/shared/ui/Toast/useToast';
import styles from './ChroniclePage.module.css';

const STATUS_META: Record<string, { label: string; tone: BadgeTone }> = {
  player: { label: 'Игрок', tone: 'neutral' },
  abandoned: { label: 'Покинут', tone: 'warning' },
  npc: { label: 'НПЦ', tone: 'info' },
};

interface MenuState {
  character: Character;
  x: number;
  y: number;
}

interface AssignState {
  character: Character;
  mode: 'assign' | 'return';
}

export function ChroniclePage() {
  const { chronicleId = '' } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [menu, setMenu] = useState<MenuState | null>(null);
  const [assign, setAssign] = useState<AssignState | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [settingsOpen, setSettingsOpen] = useState(false);

  const chronicleQuery = useQuery({
    queryKey: ['chronicle', chronicleId],
    queryFn: () => getChronicle(chronicleId),
    enabled: Boolean(chronicleId),
  });

  const charactersQuery = useQuery({
    queryKey: ['chronicle-characters', chronicleId],
    queryFn: () => listChronicleCharacters(chronicleId),
    enabled: Boolean(chronicleId),
  });

  // Loaded together with the chronicle instead of after it: the role decides
  // whether the GM-only settings request is needed, but the member list itself
  // does not depend on it.
  const membersQuery = useQuery({
    queryKey: ['chronicle-members', chronicleId],
    queryFn: () => listChronicleMembers(chronicleId),
    enabled: Boolean(chronicleId),
  });

  const isGm =
    chronicleQuery.data?.gm_id === user?.id ||
    (membersQuery.data?.some(
      (member) => member.user_id === user?.id && member.role === 'gm',
    ) ??
      false);

  const settingsQuery = useQuery({
    queryKey: ['chronicle-settings', chronicleId],
    queryFn: () => getChronicleSettings(chronicleId),
    enabled: Boolean(chronicleId) && Boolean(isGm),
  });

  useEffect(() => {
    if (!chronicleId) {
      return;
    }
    const client = db();
    const channel = client
      .channel(`chronicle-characters-${chronicleId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'characters',
          filter: `chronicle_id=eq.${chronicleId}`,
        },
        () => {
          void queryClient.invalidateQueries({ queryKey: ['chronicle-characters', chronicleId] });
        },
      )
      .subscribe();

    return () => {
      void client.removeChannel(channel);
    };
  }, [chronicleId, queryClient]);

  const createMutation = useMutation({
    mutationFn: (input: { name: string; isNpc: boolean }) =>
      createCharacter({ name: input.name, chronicleId, isNpc: input.isNpc }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['chronicle-characters', chronicleId] });
      setCreateOpen(false);
      setNewName('');
      toast('Персонаж добавлен', 'success');
    },
    onError: (error: Error) => toast(error.message, 'error'),
  });

  const assignMutation = useMutation({
    mutationFn: ({ character, userId, mode }: { character: Character; userId: string; mode: 'assign' | 'return' }) =>
      mode === 'assign'
        ? assignCharacter(character.id, userId)
        : returnCharacterToPlayer(character.id, userId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['chronicle-characters', chronicleId] });
      setAssign(null);
      toast('Владелец персонажа обновлён', 'success');
    },
    onError: (error: Error) => toast(error.message, 'error'),
  });

  const npcMutation = useMutation({
    mutationFn: (character: Character) => makeCharacterNpc(character.id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['chronicle-characters', chronicleId] });
      toast('Персонаж стал НПЦ', 'success');
    },
    onError: (error: Error) => toast(error.message, 'error'),
  });

  const regenerateMutation = useMutation({
    mutationFn: () => regenerateJoinCode(chronicleId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['chronicle-settings', chronicleId] });
      toast('Код присоединения обновлён', 'success');
    },
    onError: (error: Error) => toast(error.message, 'error'),
  });

  const characters = charactersQuery.data ?? [];
  const playerCharacters = characters.filter((character) => !character.is_npc);
  const npcCharacters = characters.filter((character) => character.is_npc);

  const menuItems = useMemo<ContextMenuItem[]>(() => {
    if (!menu) {
      return [];
    }
    const character = menu.character;
    const items: ContextMenuItem[] = [
      {
        id: 'open',
        label: 'Открыть лист',
        onSelect: () => openCharacterInNewTab(character.id),
      },
    ];
    if (isGm) {
      items.push({
        id: 'assign',
        label: character.is_npc ? 'Вернуть игроку' : 'Передать игроку',
        icon: <UserPlus size={16} />,
        separatorBefore: true,
        onSelect: () =>
          setAssign({ character, mode: character.is_npc ? 'return' : 'assign' }),
      });
      if (!character.is_npc) {
        items.push({
          id: 'npc',
          label: 'Сделать НПЦ',
          disabled: character.is_npc,
          onSelect: () => npcMutation.mutate(character),
        });
      }
    }
    return items;
  }, [menu, isGm, npcMutation]);

  if (chronicleQuery.isLoading) {
    return <Skeleton height="240px" />;
  }

  if (chronicleQuery.isError || !chronicleQuery.data) {
    return (
      <EmptyState
        title="Хроника недоступна"
        description="Возможно, вы не участник или Хроника удалена."
        action={<Button onClick={() => navigate('/chronicles')}>К списку Хроник</Button>}
      />
    );
  }

  const chronicle = chronicleQuery.data;

  return (
    <div className={styles.page}>
      <PageHeader
        title={chronicle.name}
        subtitle={isGm ? 'Вы ведущий этой Хроники' : 'Вы игрок этой Хроники'}
        actions={
          <>
            <Button variant="secondary" iconLeft={<Plus size={16} />} onClick={() => setCreateOpen(true)}>
              Добавить персонажа
            </Button>
            {isGm && (
              <Button variant="ghost" iconLeft={<Settings2 size={16} />} onClick={() => setSettingsOpen(true)}>
                Настройки
              </Button>
            )}
          </>
        }
      />

      <div className={styles.topCard}>
        <div className={styles.codeBlock}>
          <span className={styles.codeLabel}>Код присоединения</span>
          <span className={styles.codeValue}>
            {isGm ? (settingsQuery.data?.join_code ?? '••••••••') : 'выдаёт ведущий'}
          </span>
        </div>
        <div className={styles.codeBlock}>
          <span className={styles.codeLabel}>Ваша роль</span>
          <span className={styles.codeValue}>{isGm ? 'Ведущий' : 'Игрок'}</span>
        </div>
        {isGm && (
          <Button
            size="sm"
            variant="secondary"
            loading={regenerateMutation.isPending}
            onClick={() => regenerateMutation.mutate()}
          >
            Перегенерировать код
          </Button>
        )}
      </div>

      <div className={styles.columns}>
        <Panel
          title="Персонажи"
          scroll
          actions={<Badge>{playerCharacters.length}</Badge>}
        >
          <CharacterList
            characters={playerCharacters}
            loading={charactersQuery.isLoading}
            onOpenMenu={(character, position) => setMenu({ character, ...position })}
          />
        </Panel>

        <Panel title="НПЦ" scroll actions={<Badge tone="info">{npcCharacters.length}</Badge>}>
          <CharacterList
            characters={npcCharacters}
            loading={charactersQuery.isLoading}
            onOpenMenu={(character, position) => setMenu({ character, ...position })}
            emptyText="НПЦ пока нет"
          />
        </Panel>
      </div>

      <ContextMenu items={menuItems} position={menu ? { x: menu.x, y: menu.y } : null} onClose={() => setMenu(null)} />

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Новый персонаж"
        footer={
          <>
            <Button variant="ghost" onClick={() => setCreateOpen(false)}>
              Отмена
            </Button>
            <Button
              variant="primary"
              loading={createMutation.isPending}
              disabled={newName.trim().length < 1}
              onClick={() => createMutation.mutate({ name: newName.trim(), isNpc: false })}
            >
              Создать
            </Button>
          </>
        }
      >
        <TextInput
          label="Имя персонажа"
          value={newName}
          maxLength={80}
          onChange={(event) => setNewName(event.target.value)}
          autoFocus
        />
      </Modal>

      <Modal
        open={Boolean(assign)}
        onClose={() => setAssign(null)}
        title={assign?.mode === 'return' ? 'Вернуть персонажа игроку' : 'Передать персонажа'}
      >
        <div className={styles.memberList}>
          {(membersQuery.data ?? []).map((member) => (
            <button
              key={member.user_id}
              type="button"
              className={styles.memberRow}
              disabled={assignMutation.isPending}
              onClick={() =>
                assign &&
                assignMutation.mutate({
                  character: assign.character,
                  userId: member.user_id,
                  mode: assign.mode,
                })
              }
            >
              <span>{member.display_name}</span>
              <Badge>{member.role === 'gm' ? 'Ведущий' : 'Игрок'}</Badge>
            </button>
          ))}
          {(membersQuery.data ?? []).length === 0 && (
            <p className={styles.muted}>В Хронике пока нет других участников.</p>
          )}
        </div>
      </Modal>

      <Modal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        title="Настройки Хроники"
        size="md"
      >
        <div className={styles.settings}>
          <div className={styles.settingsRow}>
            <span className={styles.settingsLabel}>Код присоединения</span>
            <code className={styles.settingsCode}>{settingsQuery.data?.join_code ?? '—'}</code>
          </div>
          <div className={styles.settingsRow}>
            <span className={styles.settingsLabel}>Код ведущего</span>
            <code className={styles.settingsCode}>{settingsQuery.data?.gm_code ?? '—'}</code>
          </div>
          <div className={styles.settingsRow}>
            <span className={styles.settingsLabel}>Discord webhook</span>
            <code className={styles.settingsCode}>{settingsQuery.data?.discord_webhook_url ?? 'не задан'}</code>
          </div>
          <Button
            variant="secondary"
            loading={regenerateMutation.isPending}
            onClick={() => regenerateMutation.mutate()}
          >
            Перегенерировать код присоединения
          </Button>
        </div>
      </Modal>
    </div>
  );
}

function CharacterList({
  characters,
  loading,
  onOpenMenu,
  emptyText = 'Персонажей пока нет',
}: {
  characters: Character[];
  loading: boolean;
  onOpenMenu: (character: Character, position: { x: number; y: number }) => void;
  emptyText?: string;
}) {
  if (loading) {
    return (
      <div className={styles.skeletons}>
        <Skeleton height="40px" />
        <Skeleton height="40px" />
      </div>
    );
  }

  if (characters.length === 0) {
    return <p className={styles.muted}>{emptyText}</p>;
  }

  return (
    <ul className={styles.list}>
      {characters.map((character) => {
        const status = characterStatus(character);
        const meta = STATUS_META[status];
        return (
          <li key={character.id}>
            <div
              className={styles.row}
              onContextMenu={(event) => {
                event.preventDefault();
                onOpenMenu(character, { x: event.clientX, y: event.clientY });
              }}
            >
              <button
                type="button"
                className={styles.rowOpen}
                title="Открыть лист в новой вкладке"
                onClick={() => openCharacterInNewTab(character.id)}
              >
                <span className={styles.monogram} aria-hidden="true">
                  {character.name.slice(0, 1).toUpperCase()}
                </span>
                <span className={styles.rowName}>{character.name}</span>
              </button>
              <Badge tone={meta.tone}>{meta.label}</Badge>
              <button
                type="button"
                className={styles.more}
                aria-label={`Действия: ${character.name}`}
                onClick={(event) => {
                  const rect = event.currentTarget.getBoundingClientRect();
                  onOpenMenu(character, { x: rect.left, y: rect.bottom });
                }}
              >
                <MoreHorizontal size={16} />
              </button>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
