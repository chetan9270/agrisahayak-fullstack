// @vitest-environment jsdom
import { afterEach, expect, test, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthForm } from './features/auth';
import { FarmPage } from './features/farms';
import { auth, farms } from './lib/api';
import { api } from './lib/apiClient';

afterEach(() => { cleanup(); vi.restoreAllMocks(); });
const show = (node) => render(<QueryClientProvider client={new QueryClient()}><MemoryRouter>{node}</MemoryRouter></QueryClientProvider>);

test('login requests an OTP for the mobile number', async () => {
  const spy = vi.spyOn(auth, 'requestOtp').mockResolvedValue({});
  show(<AuthForm />);
  fireEvent.change(screen.getByLabelText('Mobile number'), { target: { value: '9876543210' } });
  fireEvent.click(screen.getByText('Send code'));
  await waitFor(() => expect(spy).toHaveBeenCalledWith('9876543210'));
});

test('an empty farm form is not submitted', async () => {
  const spy = vi.spyOn(farms, 'create');
  show(<FarmPage />);
  fireEvent.click(screen.getByText('Save farm'));
  expect((await screen.findAllByRole('alert')).length).toBeGreaterThan(0);
  expect(spy).not.toHaveBeenCalled();
});

test('API errors keep the backend message and field errors', async () => {
  const adapter = () => Promise.reject({ response: { status: 400, data: { message: 'Validation failed', errors: [{ field: 'crop' }] } } });
  await expect(api.get('/farms', { adapter })).rejects.toMatchObject({ status: 400, message: 'Validation failed', errors: [{ field: 'crop' }] });
});
