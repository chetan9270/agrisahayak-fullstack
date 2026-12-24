import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { auth, schemes } from '../lib/api';
import { Button, ErrorNote, Field, Title } from '../components/ui';

const useAdmin = () => useQuery({ queryKey: ['me'], queryFn: auth.me }).data?.user.role === 'admin';

export function SchemeList() {
  const list = useQuery({ queryKey: ['schemes'], queryFn: schemes.list });
  const admin = useAdmin();
  return (
    <div className="space-y-3">
      <Title>All schemes</Title>
      {admin && <Link className="underline" to="/schemes/new">Add scheme</Link>}
      <ErrorNote error={list.error} />
      {list.isPending && <p>Loading…</p>}
      {list.data?.schemes.length === 0 && <p>No active schemes.</p>}
      {list.data?.schemes.map((s) => <Link key={s._id} to={`/schemes/${s._id}`} className="block bg-white p-4"><b>{s.name}</b><div>{s.description}</div></Link>)}
    </div>
  );
}

export function SchemePage() {
  const { schemeId } = useParams();
  const admin = useAdmin();
  const navigate = useNavigate();
  const client = useQueryClient();
  const one = useQuery({ queryKey: ['schemes', schemeId], queryFn: () => schemes.get(schemeId) });
  const off = useMutation({
    mutationFn: () => schemes.deactivate(schemeId),
    onSuccess: () => { client.removeQueries({ queryKey: ['schemes'] }); navigate('/schemes/all'); },
  });
  if (one.isPending) return <p>Loading…</p>;
  if (one.error) return <ErrorNote error={one.error} />;
  const s = one.data.scheme;
  const date = (d) => (d ? new Date(d).toLocaleDateString('en-IN', { timeZone: 'UTC' }) : 'Not stated');
  return (
    <div className="space-y-3">
      <Title>{s.name}</Title>
      <p>{s.description}</p>
      <p>Region: {s.region.scope === 'national' ? 'All India' : [...(s.region.districts || []), s.region.state].join(', ')}</p>
      <p>Applications: {date(s.applicationStartDate)} to {date(s.applicationEndDate)}</p>
      <p>Last verified: {date(s.lastVerifiedDate)}</p>
      <ul className="list-disc pl-5">{s.eligibilityRules.map((r) => <li key={r.id}>{r.description}</li>)}</ul>
      <a className="block underline" href={s.officialSourceUrl} target="_blank" rel="noreferrer">Official source</a>
      <ErrorNote error={off.error} />
      {admin && <>
        <SchemeForm scheme={s} />
        {s.isActive && <button className="text-red-700 underline" onClick={() => window.confirm('Deactivate this scheme?') && off.mutate()}>Deactivate scheme</button>}
      </>}
    </div>
  );
}

const FIELDS = ['name', 'description', 'region', 'officialSourceUrl', 'applicationStartDate', 'applicationEndDate', 'isActive', 'lastVerifiedDate', 'eligibilityRules', 'isFictional'];
const EXAMPLE = {
  name: '', description: '', region: { scope: 'state', state: 'Maharashtra' }, officialSourceUrl: 'https://', lastVerifiedDate: '',
  eligibilityRules: [{ id: 'area', field: 'landAreaHectares', operator: 'lte', value: 2, description: '' }],
};

// Admin only; the backend enforces the role and validates every field.
export function SchemeForm({ scheme }) {
  const admin = useAdmin();
  const client = useQueryClient();
  const navigate = useNavigate();
  const [text, setText] = useState(() => JSON.stringify(
    scheme ? Object.fromEntries(FIELDS.filter((k) => scheme[k] !== undefined).map((k) => [k, scheme[k]])) : EXAMPLE, null, 2,
  ));
  const save = useMutation({
    mutationFn: async () => {
      let body;
      try { body = JSON.parse(text); } catch { throw new Error('The text is not valid JSON.'); }
      return scheme ? schemes.update(scheme._id, body) : schemes.create(body);
    },
    onSuccess: async (data) => {
      await client.invalidateQueries({ queryKey: ['schemes'] });
      if (!scheme) navigate(`/schemes/${data.scheme._id}`);
    },
  });
  if (!admin) return <p>Admins only.</p>;
  return (
    <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
      <Field label={scheme ? 'Edit scheme (JSON)' : 'New scheme (JSON)'} area rows="18" value={text} onChange={(e) => setText(e.target.value)} />
      <ErrorNote error={save.error} />
      {save.isSuccess && <p role="status">Scheme saved.</p>}
      <Button busy={save.isPending}>Save scheme</Button>
    </form>
  );
}
