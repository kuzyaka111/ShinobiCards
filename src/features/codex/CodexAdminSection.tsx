import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  changeCodexAdminPassword,
  CodexUnlockError,
  getCodexAdminStatus,
  lockCodexAdmin,
  unlockCodexAdmin,
} from '@/features/codex/admin-api';
import { Button } from '@/shared/ui/Button/Button';
import { TextInput } from '@/shared/ui/Field/Field';
import { useToast } from '@/shared/ui/Toast/useToast';
import styles from './CodexAdminSection.module.css';

export function CodexAdminSection() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [password, setPassword] = useState('');
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [changeOpen, setChangeOpen] = useState(false);

  const statusQuery = useQuery({
    queryKey: ['codex-admin-status'],
    queryFn: getCodexAdminStatus,
  });

  const isAdmin = statusQuery.data?.is_admin ?? false;

  const loginMutation = useMutation({
    mutationFn: () => unlockCodexAdmin(password),
    onSuccess: () => {
      setPassword('');
      void queryClient.invalidateQueries({ queryKey: ['codex-admin-status'] });
      toast('Вход администратора Кодекса выполнен', 'success');
    },
    onError: (error: Error) => {
      if (error instanceof CodexUnlockError) {
        if (error.code === 'LOCKED_OUT') {
          const until = error.lockedUntil
            ? new Date(error.lockedUntil).toLocaleString('ru-RU')
            : 'позже';
          toast(`Слишком много попыток. Повторите после ${until}`, 'error');
          return;
        }
        toast('Неверный пароль', 'error');
        return;
      }
      toast(error.message, 'error');
    },
  });

  const lockMutation = useMutation({
    mutationFn: lockCodexAdmin,
    onSuccess: () => {
      setChangeOpen(false);
      void queryClient.invalidateQueries({ queryKey: ['codex-admin-status'] });
      toast('Режим администратора выключен', 'success');
    },
    onError: (error: Error) => toast(error.message, 'error'),
  });

  const changeMutation = useMutation({
    mutationFn: () => changeCodexAdminPassword(oldPassword, newPassword),
    onSuccess: () => {
      setOldPassword('');
      setNewPassword('');
      setChangeOpen(false);
      toast('Пароль администратора изменён', 'success');
    },
    onError: (error: Error) => {
      if (error.message.includes('WRONG_PASSWORD')) {
        toast('Текущий пароль неверен', 'error');
      } else if (error.message.includes('PASSWORD_TOO_SHORT')) {
        toast('Новый пароль короче 8 символов', 'error');
      } else {
        toast(error.message, 'error');
      }
    },
  });

  if (statusQuery.isLoading) {
    return <p className={styles.muted}>Проверка сессии…</p>;
  }

  if (!isAdmin) {
    return (
      <div className={styles.section}>
        <p className={styles.muted}>
          Пароль администратора Кодекса открывает редактор категорий и статей на 12 часов.
        </p>
        <TextInput
          label="Пароль администратора"
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && password) {
              loginMutation.mutate();
            }
          }}
        />
        <Button
          variant="primary"
          loading={loginMutation.isPending}
          disabled={!password}
          onClick={() => loginMutation.mutate()}
        >
          Войти как администратор
        </Button>
      </div>
    );
  }

  const expiresAt = statusQuery.data?.expires_at;

  return (
    <div className={styles.section}>
      <p className={styles.muted}>
        Вы вошли как администратор Кодекса.
        {expiresAt && (
          <>
            {' '}
            Сессия до {new Date(expiresAt).toLocaleString('ru-RU')}.
          </>
        )}
      </p>

      {changeOpen ? (
        <div className={styles.section}>
          <TextInput
            label="Текущий пароль"
            type="password"
            autoComplete="current-password"
            value={oldPassword}
            onChange={(event) => setOldPassword(event.target.value)}
          />
          <TextInput
            label="Новый пароль"
            type="password"
            autoComplete="new-password"
            hint="Минимум 8 символов"
            value={newPassword}
            onChange={(event) => setNewPassword(event.target.value)}
          />
          <div className={styles.actions}>
            <Button variant="ghost" onClick={() => setChangeOpen(false)}>
              Отмена
            </Button>
            <Button
              variant="primary"
              loading={changeMutation.isPending}
              disabled={!oldPassword || newPassword.length < 8}
              onClick={() => changeMutation.mutate()}
            >
              Сменить пароль
            </Button>
          </div>
        </div>
      ) : (
        <div className={styles.actions}>
          <Button variant="secondary" onClick={() => setChangeOpen(true)}>
            Сменить пароль
          </Button>
          <Button variant="ghost" loading={lockMutation.isPending} onClick={() => lockMutation.mutate()}>
            Выйти из админа
          </Button>
        </div>
      )}
    </div>
  );
}
