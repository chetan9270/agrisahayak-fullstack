import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { useForm } from 'react-hook-form';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Voice } from './voice';
import { farms, schemes } from '../lib/api';
import { Button, ErrorNote, Field, Title } from '../components/ui';
import { LANGUAGES, useFarms } from './farms';

// Shared farm picker. Each tool is remounted when the farm changes, clearing old results.
function WithFarm({ title, children }) {
  const list = useFarms();
  const [id, setId] = useState('');
  const farm = list.data?.find((f) => f._id === id) || list.data?.[0];
  return (
    <div className="space-y-4">
      <Title>{title}</Title>
      <ErrorNote error={list.error} />
      {list.data && !farm && <Link className="underline" to="/farms/new">Add a farm first</Link>}
      {farm && <>
        <Field label="Farm" value={farm._id} onChange={(e) => setId(e.target.value)}
          options={list.data.map((f) => ({ value: f._id, label: `${f.district}: ${f.crops.join(', ')}` }))} />
        <div key={farm._id} className="space-y-4">{children(farm)}</div>
      </>}
    </div>
  );
}

function Advice({ farm }) {
  const { register, handleSubmit, formState: { errors } } = useForm({ defaultValues: { language: farm.language } });
  const ask = useMutation({ mutationFn: (v) => farms.advise(farm._id, v) });
  return <>
    <form className="space-y-4" onSubmit={handleSubmit((v) => ask.mutate(v))}>
      <Field label="Crop" options={farm.crops} {...register('crop')} />
      <Field label="Growth stage" error={errors.growthStage} {...register('growthStage', { required: true, maxLength: 60 })} />
      <Field label="Question" area rows="4" error={errors.question} {...register('question', { required: true, minLength: 3, maxLength: 1000 })} />
      <Field label="Answer language" options={LANGUAGES} {...register('language')} />
      <ErrorNote error={ask.error} />
      <Button busy={ask.isPending}>Get advice</Button>
    </form>
    {ask.data && <section aria-live="polite" className="bg-white p-4">
      <p className="whitespace-pre-wrap">{ask.data.answer}</p>
      <p className="mt-3 text-sm">{ask.data.notice}</p>
      {ask.data.sources?.map((s, i) => <p key={i}>{String(s)}</p>)}
    </section>}
  </>;
}

const STATUS = { eligible: 'Likely eligible', ineligible: 'Not eligible', needs_information: 'More information needed' };

function Schemes({ farm }) {
  const [only, setOnly] = useState('');
  const all = useQuery({ queryKey: ['schemes'], queryFn: schemes.list });
  const check = useMutation({ mutationFn: () => farms.checkSchemes(farm._id, only) });
  return <>
    <Link className="underline" to="/schemes/all">Browse all schemes</Link>
    <Field label="Scheme" value={only} onChange={(e) => { setOnly(e.target.value); check.reset(); }}
      options={[{ value: '', label: 'All that apply' }, ...(all.data?.schemes || []).map((s) => ({ value: s._id, label: s.name }))]} />
    <Button busy={check.isPending} onClick={() => check.mutate()}>Check eligibility</Button>
    <ErrorNote error={check.error} />
    {check.data?.results.length === 0 && <p>No active schemes apply to this farm.</p>}
    {check.data?.results.map((r) => <section key={r.schemeId} className="space-y-1 bg-white p-4">
      <h2 className="text-xl font-bold">{r.schemeName}</h2>
      <p className="font-bold">{STATUS[r.status]}</p>
      {r.passedRules.map((x) => <p key={x.id}>Met: {x.description}</p>)}
      {r.failedRules.map((x) => <p key={x.id}>Not met: {x.description}</p>)}
      {r.missingFields.length > 0 && <p>Missing: {r.missingFields.join(', ')}. <Link className="underline" to={`/farms/${farm._id}`}>Update farm</Link></p>}
      <p>Applications: {r.applicationWindow.replaceAll('_', ' ')}</p>
      <a className="underline" href={r.officialSourceUrl} target="_blank" rel="noreferrer">Official source</a>
      <p className="text-sm">{r.disclaimer}</p>
    </section>)}
  </>;
}

function Leaf({ farm }) {
  const [crop, setCrop] = useState(farm.crops[0]);
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState('');
  const [problem, setProblem] = useState(null);
  const client = useQueryClient();
  const send = useMutation({
    onSuccess: () => client.invalidateQueries({ queryKey: ['leaf', farm._id] }),
    mutationFn: () => {
      const form = new FormData();
      form.append('crop', crop);
      form.append('image', file);
      return farms.analyzeLeaf(farm._id, form);
    },
  });
  useEffect(() => () => URL.revokeObjectURL(preview), [preview]);
  const pick = (e) => {
    const next = e.target.files[0];
    // Matches the backend default (MAX_IMAGE_BYTES).
    const bad = next && (!['image/jpeg', 'image/png', 'image/webp'].includes(next.type) || next.size > 5 * 1024 * 1024);
    setProblem(bad ? { message: 'Choose a JPEG, PNG or WEBP photo up to 5 MB.' } : null);
    setFile(bad ? null : next || null);
    setPreview(!bad && next ? URL.createObjectURL(next) : '');
    send.reset();
  };
  const result = send.data?.analysis;
  return <>
    <Field label="Crop" options={farm.crops} value={crop} onChange={(e) => { setCrop(e.target.value); send.reset(); }} />
    <Field label="Leaf photo" type="file" accept="image/jpeg,image/png,image/webp" onChange={pick} />
    {preview && <img src={preview} alt="Selected leaf" className="max-h-72 rounded-lg" />}
    <ErrorNote error={problem || send.error} />
    <Button busy={send.isPending} disabled={!file} onClick={() => send.mutate()}>Check leaf</Button>
    {result && <Result result={result} />}
    <History farm={farm} />
  </>;
}

function Result({ result }) {
  return <section aria-live="polite" className="bg-white p-4">
      <p className="font-bold">{result.crop}, {new Date(result.createdAt).toLocaleDateString('en-IN')}</p>
      {result.unsupportedCrop && <p>This crop is not supported.</p>}
      {result.lowConfidence && !result.unsupportedCrop && <p className="font-bold">Low confidence. Retake the photo or ask an expert.</p>}
      {result.predictions.map((p) => <p key={p.disease}>{p.disease}: model score {Math.round(p.score * 100)}%</p>)}
      <p className="mt-3 text-sm">{result.disclaimer}</p>
  </section>;
}

function History({ farm }) {
  const [open, setOpen] = useState('');
  const list = useQuery({ queryKey: ['leaf', farm._id], queryFn: () => farms.leafList(farm._id) });
  const one = useQuery({ queryKey: ['leaf', farm._id, open], queryFn: () => farms.leafGet(farm._id, open), enabled: !!open });
  return <>
    <h2 className="text-xl font-bold">Past checks</h2>
    <ErrorNote error={list.error || one.error} />
    {list.data?.analyses.length === 0 && <p>No saved checks yet.</p>}
    {list.data?.analyses.map((a) => <button key={a._id} className="block underline" onClick={() => setOpen(a._id)}>
      {a.crop}, {new Date(a.createdAt).toLocaleString('en-IN')}</button>)}
    {one.data && <Result result={one.data.analysis} />}
  </>;
}

export const AdvicePage = () => <WithFarm title="Crop advice">{(farm) => <><Advice farm={farm} /><Voice farm={farm} /></>}</WithFarm>;
export const SchemesPage = () => <WithFarm title="Government schemes">{(farm) => <Schemes farm={farm} />}</WithFarm>;
export const LeafPage = () => <WithFarm title="Leaf check">{(farm) => <Leaf farm={farm} />}</WithFarm>;
