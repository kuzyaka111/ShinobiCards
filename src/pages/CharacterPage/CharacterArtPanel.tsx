import { useRef, useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { ImagePlus, Trash2, UserRound } from 'lucide-react';
import type { CharacterBundle } from '@/features/characters/bundle';
import {
  getCharacterArtUrl,
  removeCharacterArt,
  uploadCharacterArt,
} from '@/features/characters/art';
import { Scroll } from '@/shared/ui/Scroll/Scroll';
import { Button } from '@/shared/ui/Button/Button';
import { Skeleton } from '@/shared/ui/Skeleton/Skeleton';
import { useToast } from '@/shared/ui/Toast/useToast';
import styles from './CharacterArtPanel.module.css';

interface CharacterArtPanelProps {
  bundle: CharacterBundle;
  canEdit: boolean;
  onChanged: () => void;
}

export function CharacterArtPanel({ bundle, canEdit, onChanged }: CharacterArtPanelProps) {
  const { toast } = useToast();
  const { character } = bundle;
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [previewError, setPreviewError] = useState(false);

  const artQuery = useQuery({
    queryKey: ['character-art-url', character.id, character.art_path],
    queryFn: () => getCharacterArtUrl(character.art_path as string),
    enabled: Boolean(character.art_path),
    staleTime: 50 * 60 * 1000,
  });

  const uploadMutation = useMutation({
    mutationFn: (file: File) => uploadCharacterArt(character.id, file, character.art_path),
    onSuccess: () => {
      setPreviewError(false);
      toast('Арт обновлён', 'success');
      onChanged();
    },
    onError: (error: Error) => toast(error.message, 'error'),
  });

  const removeMutation = useMutation({
    mutationFn: () => removeCharacterArt(character.id, character.art_path as string),
    onSuccess: () => {
      setPreviewError(false);
      toast('Арт удалён', 'success');
      onChanged();
    },
    onError: (error: Error) => toast(error.message, 'error'),
  });

  function handleFile(file: File | undefined) {
    if (!file) {
      return;
    }
    setPreviewError(false);
    uploadMutation.mutate(file);
  }

  const busy = uploadMutation.isPending || removeMutation.isPending;
  const showImage = Boolean(character.art_path) && Boolean(artQuery.data) && !previewError;

  return (
    <Scroll title="Арт" defaultOpen={!character.art_path}>
      <div className={styles.body}>
        <div className={styles.portrait}>
          {showImage ? (
            <img
              className={styles.image}
              src={artQuery.data}
              alt={`Арт персонажа ${character.name}`}
              onError={() => setPreviewError(true)}
            />
          ) : artQuery.isLoading ? (
            <Skeleton height="100%" />
          ) : (
            <div className={styles.placeholder}>
              <UserRound size={40} />
              <span>
                {character.art_path
                  ? 'Арт не удалось загрузить'
                  : canEdit
                    ? 'Добавьте арт персонажа'
                    : 'Арт не загружен'}
              </span>
            </div>
          )}
          {busy && <div className={styles.overlay}>Обработка…</div>}
        </div>

        {canEdit && (
          <div className={styles.actions}>
            <input
              ref={fileInputRef}
              className={styles.fileInput}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              onChange={(event) => {
                handleFile(event.target.files?.[0]);
                event.target.value = '';
              }}
            />
            <Button
              size="sm"
              variant="secondary"
              fullWidth
              iconLeft={<ImagePlus size={14} />}
              loading={uploadMutation.isPending}
              disabled={removeMutation.isPending}
              onClick={() => fileInputRef.current?.click()}
            >
              {character.art_path ? 'Заменить арт' : 'Загрузить арт'}
            </Button>
            {character.art_path && (
              <Button
                size="sm"
                variant="ghost"
                fullWidth
                iconLeft={<Trash2 size={14} />}
                loading={removeMutation.isPending}
                disabled={uploadMutation.isPending}
                onClick={() => removeMutation.mutate()}
              >
                Удалить арт
              </Button>
            )}
          </div>
        )}
        <p className={styles.hint}>PNG, JPEG, WebP или GIF. Сжимается до 800 px и 2 МБ.</p>
      </div>
    </Scroll>
  );
}
