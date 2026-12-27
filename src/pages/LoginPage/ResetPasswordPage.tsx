import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/features/auth/useAuth';
import { Button } from '@/shared/ui/Button/Button';
import { TextInput } from '@/shared/ui/Field/Field';
import { Scroll } from '@/shared/ui/Scroll/Scroll';
import styles from './LoginPage.module.css';

export function ResetPasswordPage() {
  const { recovery, session, loading, completePasswordReset, cancelPasswordReset } = useAuth();
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const waiting = loading || recovery === 'checking';
  const valid = recovery === 'pending' && Boolean(session) && !waiting;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!valid || submitting) return;
    if (password.length < 6) { setError('Пароль должен содержать не менее 6 символов.'); return; }
    if (password !== confirmation) { setError('Пароли не совпадают.'); return; }
    setError(null);
    setSubmitting(true);
    try {
      await completePasswordReset(password);
      setPassword('');
      setConfirmation('');
      setDone(true);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Не удалось сохранить новый пароль.');
    } finally { setSubmitting(false); }
  }

  async function cancel() {
    setError(null);
    setSubmitting(true);
    try {
      await cancelPasswordReset();
      navigate('/login', { replace: true });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Не удалось выйти из сессии восстановления.');
    } finally { setSubmitting(false); }
  }

  return (
    <div className={styles.page}>
      <Scroll title="ShinobiCards" collapsible={false} className={styles.card} bodyClassName={styles.cardBody}>
        <div className={styles.brand}>
          <span className={styles.protector} aria-hidden="true"><span className={styles.logo} /></span>
          <h1 className={styles.title}>Новый пароль</h1>
        </div>
        {done ? <>
          <p className={styles.notice} role="status">Пароль успешно изменён.</p>
          <Button variant="primary" fullWidth onClick={() => navigate('/chronicles', { replace: true })}>Продолжить</Button>
        </> : waiting ? <p role="status">Проверяем ссылку восстановления…</p> : valid ? (
          <form className={styles.form} onSubmit={submit}>
            <p className={styles.subtitle}>Задайте новый пароль для своего аккаунта.</p>
            <TextInput label="Новый пароль" type="password" autoComplete="new-password" required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} />
            <TextInput label="Повторите пароль" type="password" autoComplete="new-password" required minLength={6} value={confirmation} onChange={(e) => setConfirmation(e.target.value)} />
            {error && <p className={styles.error} role="alert">{error}</p>}
            <Button type="submit" variant="primary" fullWidth loading={submitting}>Сохранить пароль</Button>
            <Button variant="ghost" fullWidth disabled={submitting} onClick={cancel}>Отменить восстановление</Button>
          </form>
        ) : <>
          <p className={styles.error} role="alert">Ссылка восстановления недействительна или уже использована. Запросите новую ссылку на странице входа.</p>
          {error && <p className={styles.error} role="alert">{error}</p>}
          <Button variant="primary" fullWidth loading={submitting} onClick={cancel}>Вернуться ко входу</Button>
        </>}
      </Scroll>
    </div>
  );
}
