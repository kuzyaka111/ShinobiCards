import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, CopyPlus, Pencil, RefreshCw } from 'lucide-react';
import {
  addStatus,
  addTechnique,
  applyResourceDelta,
  applyTechnique,
  createArchiveCopyFromCharacter,
  deleteStatus,
  deleteTechnique,
  listCharacterLog,
  updateArchiveFromCharacter,
  updateCharacter,
  updateSkill,
  updateStats,
  type NewTechniqueInput,
  type ResourceField,
} from '@/features/characters/api';
import type {
  CharacterSkill,
  CharacterStats,
  CharacterStatus,
  CharacterTechnique,
  SkillKey,
} from '@/features/characters/bundle';
import { markLocalCharacterChange } from '@/features/characters/realtime';
import { characterStatus } from '@/features/chronicles/types';
import type { Character } from '@/features/chronicles/types';
import { PageHeader } from '@/shared/ui/PageHeader/PageHeader';
import { Scroll } from '@/shared/ui/Scroll/Scroll';
import { Button } from '@/shared/ui/Button/Button';
import { Badge, type BadgeTone } from '@/shared/ui/Badge/Badge';
import { Skeleton } from '@/shared/ui/Skeleton/Skeleton';
import { EmptyState } from '@/shared/ui/EmptyState/EmptyState';
import { Modal } from '@/shared/ui/Modal/Modal';
import { TextInput } from '@/shared/ui/Field/Field';
import { useToast } from '@/shared/ui/Toast/useToast';
import { useCharacterBundle } from './useCharacterBundle';
import { characterBundleKey, characterLogKey, patchCharacterBundle } from './bundleCache';
import { ResourcePanel } from './ResourcePanel';
import { CharacterArtPanel } from './CharacterArtPanel';
import { AttributesPanel, type AttributesView } from './AttributesPanel';
import { getCharacterArtUrl } from '@/features/characters/art';
import { SkillsPanel } from './SkillsPanel';
import { TechniquesPanel } from './TechniquesPanel';
import { EquipmentPanel } from './EquipmentPanel';
import { CharacterLog } from './CharacterLog';
import styles from './CharacterPage.module.css';

const STATUS_META: Record<string, { label: string; tone: BadgeTone }> = {
  player: { label: 'Игрок', tone: 'neutral' },
  abandoned: { label: 'Покинут', tone: 'warning' },
  npc: { label: 'НПЦ', tone: 'info' },
};

type RightTab = 'skills' | 'techniques';
type AttributeField = 'body' | 'intellect' | 'perception' | 'luck';

interface EditForm {
  name: string;
  clan: string;
  status: string;
  ryo: number;
}

export function CharacterPage() {
  const { characterId = '' } = useParams();
  const navigate = useNavigate();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [rightTab, setRightTab] = useState<RightTab>('skills');
  const [attributesView, setAttributesView] = useState<AttributesView>('attributes');
  const [editOpen, setEditOpen] = useState(false);
  const [editForm, setEditForm] = useState<EditForm>({ name: '', clan: '', status: '', ryo: 0 });
  const [copyPromptOpen, setCopyPromptOpen] = useState(false);

  const bundleQuery = useCharacterBundle(characterId);
  const bundle = bundleQuery.data;
  const artPath = bundle?.character.art_path ?? null;

  // Тот же ключ, что и в CharacterArtPanel: подписанная ссылка берётся из общего кэша.
  const artUrlQuery = useQuery({
    queryKey: ['character-art-url', bundle?.character.id, artPath],
    queryFn: () => getCharacterArtUrl(artPath as string),
    enabled: Boolean(artPath),
    staleTime: 50 * 60 * 1000,
  });

  const logQuery = useQuery({
    queryKey: characterLogKey(characterId),
    queryFn: () => listCharacterLog(characterId),
    enabled: Boolean(characterId),
  });

  function markLocal() {
    markLocalCharacterChange(characterId);
  }

  function patchBundle(updater: Parameters<typeof patchCharacterBundle>[2]) {
    patchCharacterBundle(queryClient, characterId, updater);
  }

  function refreshLog() {
    void queryClient.invalidateQueries({ queryKey: characterLogKey(characterId) });
  }

  function refresh() {
    markLocal();
    void queryClient.invalidateQueries({ queryKey: characterBundleKey(characterId) });
    refreshLog();
  }

  const resourceMutation = useMutation({
    mutationFn: ({ field, delta }: { field: ResourceField; delta: number }) =>
      applyResourceDelta(characterId, field, delta),
    onSuccess: (stats) => {
      markLocal();
      patchBundle((current) => ({ ...current, stats }));
      refreshLog();
    },
    onError: (error: Error) => toast(error.message, 'error'),
  });

  const statsMutation = useMutation({
    mutationFn: (patch: Partial<CharacterStats>) => updateStats(characterId, patch),
    onSuccess: (stats) => {
      markLocal();
      patchBundle((current) => ({ ...current, stats }));
    },
    onError: (error: Error) => toast(error.message, 'error'),
  });

  const skillMutation = useMutation({
    mutationFn: ({
      skillKey,
      patch,
    }: {
      skillKey: SkillKey;
      patch: Partial<Pick<CharacterSkill, 'mod' | 'rank' | 'xp'>>;
    }) => updateSkill(characterId, skillKey, patch),
    onSuccess: (skill) => {
      markLocal();
      patchBundle((current) => ({
        ...current,
        skills: current.skills.map((item) =>
          item.skill_key === skill.skill_key ? skill : item,
        ),
      }));
    },
    onError: (error: Error) => toast(error.message, 'error'),
  });

  const addStatusMutation = useMutation({
    mutationFn: (input: { name: string; kind: string; description?: string }) =>
      addStatus(characterId, input),
    onSuccess: (status: CharacterStatus) => {
      markLocal();
      patchBundle((current) => ({ ...current, statuses: [...current.statuses, status] }));
      refreshLog();
      toast('Статус добавлен', 'success');
    },
    onError: (error: Error) => toast(error.message, 'error'),
  });

  const deleteStatusMutation = useMutation({
    mutationFn: (statusId: string) => deleteStatus(statusId),
    onSuccess: (_data, statusId) => {
      markLocal();
      patchBundle((current) => ({
        ...current,
        statuses: current.statuses.filter((status) => status.id !== statusId),
      }));
      refreshLog();
    },
    onError: (error: Error) => toast(error.message, 'error'),
  });

  const applyTechniqueMutation = useMutation({
    mutationFn: (technique: CharacterTechnique) => applyTechnique(technique.id),
    onSuccess: (result) => {
      markLocal();
      if (result.stats) {
        patchBundle((current) => ({ ...current, stats: result.stats }));
      }
      refreshLog();
      toast('Техника применена', 'success');
    },
    onError: (error: Error) => {
      if (error.message.includes('INSUFFICIENT_AP')) {
        toast('Недостаточно ОД', 'error');
      } else if (error.message.includes('INSUFFICIENT_CHAKRA')) {
        toast('Недостаточно чакры', 'error');
      } else {
        toast(error.message, 'error');
      }
    },
  });

  const addTechniqueMutation = useMutation({
    mutationFn: (input: NewTechniqueInput) => addTechnique(characterId, input),
    onSuccess: (technique) => {
      markLocal();
      patchBundle((current) => ({
        ...current,
        techniques: [...current.techniques, technique],
      }));
      toast('Техника добавлена', 'success');
    },
    onError: (error: Error) => toast(error.message, 'error'),
  });

  const deleteTechniqueMutation = useMutation({
    mutationFn: (technique: CharacterTechnique) => deleteTechnique(technique.id),
    onSuccess: (_data, technique) => {
      markLocal();
      patchBundle((current) => ({
        ...current,
        techniques: current.techniques.filter((item) => item.id !== technique.id),
      }));
      toast('Техника удалена', 'success');
    },
    onError: (error: Error) => toast(error.message, 'error'),
  });

  const characterMutation = useMutation({
    mutationFn: (form: EditForm) =>
      updateCharacter(characterId, {
        name: form.name.trim(),
        clan: form.clan.trim() || null,
        status: form.status.trim() || null,
        ryo: Math.max(0, Math.trunc(form.ryo)),
      }),
    onSuccess: (character: Character) => {
      markLocal();
      patchBundle((current) => ({ ...current, character }));
      setEditOpen(false);
      toast('Персонаж обновлён', 'success');
    },
    onError: (error: Error) => toast(error.message, 'error'),
  });

  const archiveMutation = useMutation({
    mutationFn: () => updateArchiveFromCharacter(characterId),
    onSuccess: () => {
      refresh();
      toast('Архивная копия обновлена', 'success');
    },
    onError: (error: Error) => {
      if (error.message.includes('ARCHIVE_COPY_NOT_FOUND')) {
        setCopyPromptOpen(true);
      } else {
        toast(error.message, 'error');
      }
    },
  });

  const copyMutation = useMutation({
    mutationFn: () => createArchiveCopyFromCharacter(characterId),
    onSuccess: () => {
      refresh();
      setCopyPromptOpen(false);
      toast('Копия создана в Архиве', 'success');
    },
    onError: (error: Error) => {
      if (error.message.includes('ALREADY_EXISTS')) {
        toast('Архивная копия уже существует', 'warning');
      } else {
        toast(error.message, 'error');
      }
    },
  });

  const pendingField = useMemo<ResourceField | null>(() => {
    if (!resourceMutation.isPending) {
      return null;
    }
    return resourceMutation.variables?.field ?? null;
  }, [resourceMutation.isPending, resourceMutation.variables]);

  function openEdit() {
    if (!bundle) {
      return;
    }
    setEditForm({
      name: bundle.character.name,
      clan: bundle.character.clan ?? '',
      status: bundle.character.status ?? '',
      ryo: bundle.character.ryo,
    });
    setEditOpen(true);
  }

  function handleStatCommit(field: AttributeField, value: number) {
    statsMutation.mutate({ [field]: value } as Partial<CharacterStats>);
  }

  function handleSetMax(maxField: keyof CharacterStats, value: number) {
    const patch: Record<string, number> = { [maxField]: value };
    const currentField = maxField.replace('_max', '_current') as keyof CharacterStats;
    const currentValue = Number(bundle?.stats[currentField]);
    if (Number.isFinite(currentValue) && currentValue > value) {
      patch[currentField] = value;
    }
    statsMutation.mutate(patch as Partial<CharacterStats>);
  }

  if (bundleQuery.isLoading) {
    return <Skeleton height="420px" />;
  }

  if (bundleQuery.isError || !bundle) {
    return (
      <EmptyState
        title="Персонаж недоступен"
        description="Возможно, у вас нет доступа или персонаж удалён."
        action={<Button onClick={() => navigate('/chronicles')}>К Хроникам</Button>}
      />
    );
  }

  const { character, permissions } = bundle;
  const status = characterStatus(character);
  const statusMeta = STATUS_META[status];
  const canEdit = permissions.can_edit;
  const isChronicle = character.scope === 'chronicle';
  const canSyncArchive = isChronicle && canEdit && !character.abandoned_at;

  return (
    <div className={styles.page}>
      <PageHeader
        title={character.name}
        subtitle={[
          `Код: ${character.code}`,
          character.clan,
          character.status,
          isChronicle ? 'Хроника' : 'Архив',
        ]
          .filter(Boolean)
          .join(' · ')}
        actions={
          <>
            {isChronicle && character.chronicle_id && (
              <Button
                variant="ghost"
                iconLeft={<ArrowLeft size={16} />}
                onClick={() => navigate(`/chronicles/${character.chronicle_id}`)}
              >
                К Хронике
              </Button>
            )}
            {canSyncArchive && (
              <>
                <Button
                  variant="secondary"
                  iconLeft={<RefreshCw size={16} />}
                  loading={archiveMutation.isPending}
                  onClick={() => archiveMutation.mutate()}
                >
                  Обновить в Архиве
                </Button>
                <Button
                  variant="ghost"
                  iconLeft={<CopyPlus size={16} />}
                  loading={copyMutation.isPending}
                  onClick={() => copyMutation.mutate()}
                >
                  Копия в Архив
                </Button>
              </>
            )}
            <Badge tone={statusMeta.tone}>{statusMeta.label}</Badge>
          </>
        }
      />

      <div className={styles.layout}>
        <div className={styles.column}>
          <Scroll title="Показатели">
            <ResourcePanel
              bundle={bundle}
              canEdit={canEdit}
              pendingField={pendingField}
              onDelta={(field, delta) => resourceMutation.mutate({ field, delta })}
              onSetMax={handleSetMax}
              onAddStatus={(input) => addStatusMutation.mutateAsync(input).then(() => undefined)}
              onDeleteStatus={(id) => deleteStatusMutation.mutate(id)}
            />
          </Scroll>

          <Scroll title="Действия">
            <div className={styles.actions}>
              <Button
                variant="secondary"
                fullWidth
                iconLeft={<Pencil size={16} />}
                disabled={!canEdit}
                onClick={openEdit}
              >
                Редактировать персонажа
              </Button>
              <Button variant="ghost" fullWidth onClick={() => navigate('/chronicles')}>
                К Хроникам
              </Button>
              <Button variant="ghost" fullWidth onClick={() => navigate('/archive')}>
                В Архив
              </Button>
              <div className={styles.wallet}>
                <span className={styles.walletLabel}>Рё</span>
                <span className={styles.walletValue}>{character.ryo}</span>
              </div>
            </div>
          </Scroll>

          <CharacterArtPanel bundle={bundle} canEdit={canEdit} onChanged={refresh} />
        </div>

        <Scroll
          title={attributesView === 'attributes' ? 'Характеристики' : 'Черты'}
          tab={{
            label: attributesView === 'attributes' ? 'Черты' : 'Характеристики',
            onSelect: () =>
              setAttributesView((view) => (view === 'attributes' ? 'traits' : 'attributes')),
          }}
        >
          <AttributesPanel
            view={attributesView}
            artUrl={artUrlQuery.data ?? null}
            bundle={bundle}
            canEdit={canEdit}
            pendingField={statsMutation.isPending ? String(Object.keys(statsMutation.variables ?? {})[0] ?? '') : null}
            onStatCommit={handleStatCommit}
            onEditCharacter={openEdit}
          />
        </Scroll>

        <Scroll
          title={rightTab === 'skills' ? 'Навыки' : 'Техники'}
          tab={{
            label: rightTab === 'skills' ? 'Техники' : 'Навыки',
            onSelect: () => setRightTab((tab) => (tab === 'skills' ? 'techniques' : 'skills')),
          }}
        >
          {rightTab === 'skills' ? (
            <SkillsPanel
              bundle={bundle}
              canEdit={canEdit}
              onSkillCommit={(skillKey, patch) => skillMutation.mutate({ skillKey, patch })}
            />
          ) : (
            <TechniquesPanel
              bundle={bundle}
              canEdit={canEdit}
              applyingId={
                applyTechniqueMutation.isPending
                  ? (applyTechniqueMutation.variables?.id ?? null)
                  : null
              }
              adding={addTechniqueMutation.isPending}
              onApply={(technique) => applyTechniqueMutation.mutate(technique)}
              onAdd={(input) => addTechniqueMutation.mutateAsync(input).then(() => undefined)}
              onDelete={(technique) => deleteTechniqueMutation.mutate(technique)}
            />
          )}
        </Scroll>
      </div>

      <EquipmentPanel
        characterId={characterId}
        bundle={bundle}
        canEdit={canEdit}
        onChanged={refresh}
      />

      <Scroll title="Журнал" defaultOpen={false}>
        <CharacterLog entries={logQuery.data ?? []} loading={logQuery.isLoading} />
      </Scroll>

      <Modal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        title="Редактировать персонажа"
        footer={
          <>
            <Button variant="ghost" onClick={() => setEditOpen(false)}>
              Отмена
            </Button>
            <Button
              variant="primary"
              loading={characterMutation.isPending}
              disabled={!editForm.name.trim()}
              onClick={() => characterMutation.mutate(editForm)}
            >
              Сохранить
            </Button>
          </>
        }
      >
        <div className={styles.editForm}>
          <TextInput
            label="Имя"
            value={editForm.name}
            maxLength={80}
            onChange={(event) => setEditForm((form) => ({ ...form, name: event.target.value }))}
          />
          <TextInput
            label="Клан"
            value={editForm.clan}
            onChange={(event) => setEditForm((form) => ({ ...form, clan: event.target.value }))}
          />
          <TextInput
            label="Статус"
            value={editForm.status}
            onChange={(event) => setEditForm((form) => ({ ...form, status: event.target.value }))}
          />
          <TextInput
            label="Рё"
            type="number"
            min={0}
            value={editForm.ryo}
            onChange={(event) =>
              setEditForm((form) => ({ ...form, ryo: Number(event.target.value) || 0 }))
            }
          />
        </div>
      </Modal>

      <Modal
        open={copyPromptOpen}
        onClose={() => setCopyPromptOpen(false)}
        title="Архивная копия не найдена"
        footer={
          <>
            <Button variant="ghost" onClick={() => setCopyPromptOpen(false)}>
              Отмена
            </Button>
            <Button
              variant="primary"
              loading={copyMutation.isPending}
              onClick={() => copyMutation.mutate()}
            >
              Создать копию
            </Button>
          </>
        }
      >
        <p className={styles.muted}>
          В Архиве нет персонажа с кодом {character.code}. Создать архивную копию текущего состояния?
        </p>
      </Modal>
    </div>
  );
}
