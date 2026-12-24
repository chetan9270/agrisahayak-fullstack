import { useEffect, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router';
import { useForm } from 'react-hook-form';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { auth } from '../lib/api';
import { getToken, setToken } from '../lib/token';
import { Button, ErrorNote, Field, Title } from '../components/ui';

const Page = ({ title, children }) => <main className="mx-auto max-w-sm space-y-4 p-6"><Title>{title}</Title>{children}</main>;

export function AuthForm({ register: isNew }) {
  const { register, handleSubmit, formState: { errors } } = useForm();
  const navigate = useNavigate();
  const send = useMutation({
    mutationFn: (v) => (isNew ? auth.register(v) : auth.requestOtp(v.mobile)),
    onSuccess: (data, v) => navigate('/verify', { state: { mobile: v.mobile, registrationId: data?.registrationId } }),
  });
  return (
    <Page title={isNew ? 'Register' : 'Log in'}>
      <form className="space-y-4" onSubmit={handleSubmit((v) => send.mutate(v))}>
        {isNew && <Field label="Name" error={errors.name} {...register('name', { required: true, minLength: 2 })} />}
        {isNew && <Field label="Email" type="email" error={errors.email} {...register('email', { required: true })} />}
        <Field label="Mobile number" type="tel" error={errors.mobile} {...register('mobile', { required: true })} />
        <ErrorNote error={send.error} />
        <Button busy={send.isPending}>Send code</Button>
      </form>
      <Link className="underline" to={isNew ? '/login' : '/register'}>{isNew ? 'I already have an account' : 'Create an account'}</Link>
    </Page>
  );
}

export function Verify() {
  const { state } = useLocation();
  const navigate = useNavigate();
  const client = useQueryClient();
  const [wait, setWait] = useState(60);
  const { register, handleSubmit, formState: { errors } } = useForm();
  useEffect(() => {
    if (!wait) return undefined;
    const timer = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);
  const verify = useMutation({
    mutationFn: ({ code }) => auth.verify({ mobile: state.mobile, code, ...(state.registrationId && { registrationId: state.registrationId }) }),
    onSuccess: ({ token }) => { setToken(token); client.clear(); navigate('/', { replace: true }); },
  });
  const resend = useMutation({ mutationFn: () => auth.requestOtp(state.mobile), onSuccess: () => setWait(60) });
  if (!state?.mobile) return <Navigate to="/login" replace />;
  return (
    <Page title="Enter your code">
      <form className="space-y-4" onSubmit={handleSubmit((v) => verify.mutate(v))}>
        <Field label={`Code sent to ${state.mobile}`} inputMode="numeric" autoComplete="one-time-code" error={errors.code} {...register('code', { required: true, pattern: /^\d{4,10}$/ })} />
        <ErrorNote error={verify.error || resend.error} />
        <Button busy={verify.isPending}>Verify</Button>
      </form>
      <button className="underline disabled:no-underline" disabled={wait > 0 || resend.isPending} onClick={() => resend.mutate()}>
        {wait ? `Resend in ${wait}s` : 'Resend code'}
      </button>
    </Page>
  );
}

export function Protected({ children }) {
  const navigate = useNavigate();
  const client = useQueryClient();
  const me = useQuery({ queryKey: ['me'], queryFn: auth.me, enabled: !!getToken() });
  useEffect(() => {
    const expired = () => { client.clear(); navigate('/login', { replace: true }); };
    window.addEventListener('agri:session-expired', expired);
    return () => window.removeEventListener('agri:session-expired', expired);
  }, [client, navigate]);
  if (!getToken()) return <Navigate to="/login" replace />;
  if (me.isError) return <Page title="Could not sign in"><ErrorNote error={me.error} /><Button onClick={() => me.refetch()}>Retry</Button></Page>;
  return me.data ? children : <p className="p-6">Loading…</p>;
}
