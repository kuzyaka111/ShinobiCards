import { useState, type FormEvent } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '@/features/auth/useAuth';
import { Button } from '@/shared/ui/Button/Button';
import { TextInput } from '@/shared/ui/Field/Field';
import { Tabs } from '@/shared/ui/Tabs/Tabs';
import { FullPageLoader } from '@/shared/ui/FullPageLoader/FullPageLoader';
import { Scroll } from '@/shared/ui/Scroll/Scroll';
import styles from './LoginPage.module.css';

type Mode = 'login' | 'register' | 'forgot';

export function LoginPage() {
  const { session, loading, configured, recovery, signIn, signUp, requestPasswordReset } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [mode, setMode] = useState<Mode>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (recovery === 'checking') return <FullPageLoader label="Проверяем ссылку восстановления…" />;
  if (recovery !== 'none') return <Navigate to="/reset-password" replace />;

  if (!loading && session) {
    const from = (location.state as { from?: string } | null)?.from ?? '/chronicles';
    return <Navigate to={from} replace />;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setNotice(null);

    if (!configured) {
      setError('Supabase не настроен. Создайте .env.local по образцу .env.example.');
      return;
    }

    setSubmitting(true);
    try {
      if (mode === 'forgot') {
        await requestPasswordReset(email);
        setNotice('Если аккаунт существует, письмо со ссылкой для восстановления будет отправлено на указанный адрес.');
      } else if (mode === 'login') {
        await signIn(email, password);
        navigate('/chronicles', { replace: true });
      } else {
        const result = await signUp(email, password, displayName);
        if (result.needsEmailConfirmation) {
          setNotice('Проверьте почту и подтвердите адрес, затем войдите.');
          setMode('login');
        } else {
          navigate('/chronicles', { replace: true });
        }
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Не удалось выполнить вход');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className={styles.page}>
      <h1 className="sr-only">ShinobiCards — вход</h1>
      <Scroll title="ShinobiCards" collapsible={false} className={styles.card} bodyClassName={styles.cardBody}>
        <div className={styles.brand}>
          <span className={styles.protector} aria-hidden="true">
            <span className={styles.logo} />
          </span>
          <p className={styles.subtitle}>Хроники, Архив и Кодекс в одном месте</p>
        </div>

        {mode !== 'forgot' ? <Tabs
          className={styles.tabs}
          ariaLabel="Режим авторизации"
          value={mode}
          onChange={(next) => {
            setMode(next);
            setError(null);
            setNotice(null);
          }}
          items={[
            { value: 'login', label: 'Вход' },
            { value: 'register', label: 'Регистрация' },
          ]}
        /> : <h2 className={styles.title}>Восстановление пароля</h2>}

        <form className={styles.form} onSubmit={handleSubmit}>
          <TextInput
            label="Email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
          {mode !== 'forgot' && <TextInput
            label="Пароль"
            type="password"
            autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
            required
            minLength={6}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />}
          {mode === 'register' && (
            <TextInput
              label="Ник"
              required
              minLength={2}
              maxLength={32}
              value={displayName}
              onChange={(event) => setDisplayName(event.target.value)}
              hint="От 2 до 32 символов, виден другим игрокам"
            />
          )}

          {error && (
            <p className={styles.error} role="alert">
              {error}
            </p>
          )}
          {notice && (
            <p className={styles.notice} role="status">
              {notice}
            </p>
          )}

          <Button type="submit" variant="primary" fullWidth loading={submitting}>
            {mode === 'forgot' ? 'Отправить ссылку' : mode === 'login' ? 'Войти' : 'Создать аккаунт'}
          </Button>
          {mode !== 'register' && <Button variant="ghost" fullWidth disabled={submitting} onClick={() => {
            setMode(mode === 'forgot' ? 'login' : 'forgot');
            setPassword('');
            setError(null);
            setNotice(null);
          }}>{mode === 'forgot' ? 'Вернуться ко входу' : 'Забыли пароль?'}</Button>}
        </form>
      </Scroll>
    </div>
  );
}
