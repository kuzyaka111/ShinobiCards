import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Session } from '@supabase/supabase-js';
import { LoginPage } from './LoginPage';
import { ResetPasswordPage } from './ResetPasswordPage';
import { RequireAuth } from '@/features/auth/RequireAuth';
import { AuthContext, type AuthState } from '@/features/auth/auth-context';
import { cleanup } from '@testing-library/react';

afterEach(cleanup);
const session = { user: { id: 'test' } } as Session;
function auth(overrides: Partial<AuthState> = {}): AuthState {
  return { session: null, user: null, profile: null, loading: false, configured: true, recovery: 'none', signIn: vi.fn().mockResolvedValue(undefined), signUp: vi.fn().mockResolvedValue({ needsEmailConfirmation: true }), signOut: vi.fn().mockResolvedValue(undefined), refreshProfile: vi.fn().mockResolvedValue(undefined), requestPasswordReset: vi.fn().mockResolvedValue(undefined), completePasswordReset: vi.fn().mockResolvedValue(undefined), cancelPasswordReset: vi.fn().mockResolvedValue(undefined), ...overrides };
}
function show(initial: string, state: AuthState) {
  render(<AuthContext.Provider value={state}><MemoryRouter initialEntries={[initial]}><Routes><Route path="/login" element={<LoginPage/>}/><Route path="/reset-password" element={<ResetPasswordPage/>}/><Route path="/chronicles" element={<RequireAuth><h1>Хроники</h1></RequireAuth>}/></Routes></MemoryRouter></AuthContext.Provider>);
}
describe('password reset UI', () => {
  it('requests a recovery link without exposing account existence', async () => {
    const state = auth(); show('/login', state);
    fireEvent.click(screen.getByRole('button', { name: 'Забыли пароль?' }));
    expect(screen.queryByLabelText(/^Пароль/)).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/^Email/), { target: { value: 'test@example.com' } });
    fireEvent.click(screen.getByRole('button', { name: 'Отправить ссылку' }));
    await waitFor(() => expect(state.requestPasswordReset).toHaveBeenCalledWith('test@example.com'));
    expect(await screen.findByText(/Если аккаунт существует/)).toBeInTheDocument();
  });
  it('gates protected routes during recovery rather than opening the account', async () => {
    const state = auth({ session, recovery: 'pending' }); show('/chronicles', state);
    expect(await screen.findByRole('heading', { name: 'Новый пароль' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Хроники' })).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/^Новый пароль/), { target: { value: 'newpassword123' } });
    fireEvent.change(screen.getByLabelText(/^Повторите пароль/), { target: { value: 'differentpassword' } });
    fireEvent.click(screen.getByRole('button', { name: 'Сохранить пароль' }));
    expect(await screen.findByText('Пароли не совпадают.')).toBeInTheDocument();
    expect(state.completePasswordReset).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText(/^Повторите пароль/), { target: { value: 'newpassword123' } });
    fireEvent.click(screen.getByRole('button', { name: 'Сохранить пароль' }));
    await waitFor(() => expect(state.completePasswordReset).toHaveBeenCalledWith('newpassword123'));
    expect(await screen.findByText('Пароль успешно изменён.')).toBeInTheDocument();
  });
  it('does not let an ordinary session use the recovery form', () => {
    show('/reset-password', auth({ session }));
    expect(screen.getByText(/Ссылка восстановления недействительна/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Сохранить пароль' })).not.toBeInTheDocument();
  });
  it('keeps ordinary sign-in working', async () => {
    show('/chronicles', auth({ session }));
    expect(await screen.findByRole('heading', { name: 'Хроники' })).toBeInTheDocument();
  });
});
