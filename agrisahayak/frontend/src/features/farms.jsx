import { Link, useNavigate, useParams } from 'react-router';
import { useForm } from 'react-hook-form';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { auth, farms, readiness } from '../lib/api';
import { clearToken } from '../lib/token';
import { Button, ErrorNote, Field, Title } from '../components/ui';

export const LANGUAGES = ['English', 'Hindi', 'Marathi'];
export const useFarms = () => useQuery({ queryKey: ['farms'], queryFn: farms.list, select: (d) => d.farms });

export function Home() {
  const list = useFarms();
  const navigate = useNavigate();
  const client = useQueryClient();
  const health = useQuery({ queryKey: ['ready'], queryFn: readiness, retry: false });
  const logout = useMutation({ mutationFn: auth.logout, onSuccess: () => { clearToken(); client.clear(); navigate('/login'); } });
  return (
    <div className="space-y-4">
      <Title>My farms</Title>
      {health.isError && <p role="status" className="rounded-lg bg-amber-50 p-3">Some services are unavailable right now.</p>}
      <ErrorNote error={list.error || logout.error} />
      {list.isPending && <p>Loading…</p>}
      {list.data?.length === 0 && <p>No farms yet. Add one to get advice.</p>}
      {list.data?.map((f) => (
        <Link key={f._id} to={`/farms/${f._id}`} className="block border-l-4 border-leaf bg-white p-4">
          <b>{f.district}, {f.state}</b><div>{f.crops.join(', ')}</div>
        </Link>
      ))}
      <Link to="/farms/new" className="inline-block rounded-lg bg-leaf px-5 py-3 font-bold text-white">Add farm</Link>
      <button className="block underline" onClick={() => logout.mutate()} disabled={logout.isPending}>Log out on all devices</button>
    </div>
  );
}

export function FarmPage() {
  const { farmId } = useParams();
  const one = useQuery({ queryKey: ['farms', farmId], queryFn: () => farms.get(farmId), enabled: !!farmId });
  if (farmId && one.isPending) return <p>Loading…</p>;
  if (one.error) return <ErrorNote error={one.error} />;
  const farm = one.data?.farm;
  return <FarmForm key={farmId || 'new'} farm={farm} />;
}

function FarmForm({ farm }) {
  const navigate = useNavigate();
  const client = useQueryClient();
  const done = async () => { client.removeQueries({ queryKey: ['farms'] }); navigate('/'); };
  const { register, handleSubmit, formState: { errors } } = useForm({
    defaultValues: farm ? { ...farm, crops: farm.crops.join(', ') } : { language: 'English' },
  });
  const save = useMutation({
    mutationFn: (v) => {
      const keys = ['farmerName', 'district', 'state', 'language', 'landArea', 'landAreaUnit', 'irrigationType', 'soilType'];
      const body = Object.fromEntries(keys.filter((k) => v[k] !== '' && v[k] != null).map((k) => [k, v[k]]));
      body.crops = v.crops.split(',').map((c) => c.trim()).filter(Boolean);
      return farm ? farms.update(farm._id, body) : farms.create(body);
    },
    onSuccess: done,
  });
  const remove = useMutation({ mutationFn: () => farms.remove(farm._id), onSuccess: done });
  const text = (name, label, max) => <Field label={label} error={errors[name]} {...register(name, { required: true, maxLength: max })} />;
  const select = (name, label, options) => <Field label={label} options={options} {...register(name)} />;
  return (
    <form className="space-y-4" onSubmit={handleSubmit((v) => save.mutate(v))}>
      <Title>{farm ? 'Edit farm' : 'Add farm'}</Title>
      {text('farmerName', 'Farmer name', 100)}
      {text('district', 'District', 80)}
      {text('state', 'State', 80)}
      <Field label="Crops (separate with commas)" error={errors.crops} {...register('crops', { validate: (v) => !!v?.replace(/[,\s]/g, '') || 'Add at least one crop' })} />
      {select('language', 'Advice language', LANGUAGES)}
      <Field label="Land area" type="number" step="any" min="0" {...register('landArea')} />
      {select('landAreaUnit', 'Area unit', ['', 'hectare', 'acre', 'guntha'])}
      {select('irrigationType', 'Irrigation', ['', 'rainfed', 'drip', 'sprinkler', 'canal', 'borewell', 'well', 'other'])}
      {select('soilType', 'Soil', ['', 'black', 'red', 'alluvial', 'laterite', 'sandy', 'loamy', 'clay', 'other'])}
      <ErrorNote error={save.error || remove.error} />
      <div className="flex gap-4">
        <Button busy={save.isPending}>Save farm</Button>
        {farm && <button type="button" className="text-red-700 underline" disabled={remove.isPending}
          onClick={() => window.confirm('Delete this farm and all its records?') && remove.mutate()}>Delete farm</button>}
      </div>
    </form>
  );
}
