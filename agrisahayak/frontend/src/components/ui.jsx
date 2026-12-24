const box = 'mt-1 block w-full rounded-lg border border-line bg-white p-3';

export function Field({ label, error, options, area, ...props }) {
  const Tag = options ? 'select' : area ? 'textarea' : 'input';
  return (
    <label className="block">
      {label}
      <Tag className={box} {...props}>
        {options?.map((o) => <option key={o.value ?? o} value={o.value ?? o}>{o.label ?? (o || 'Not set')}</option>)}
      </Tag>
      {error && <span role="alert" className="text-red-700">{error.message || 'Required'}</span>}
    </label>
  );
}

export const Button = ({ busy, children, ...props }) => (
  <button className="min-h-12 rounded-lg bg-leaf px-5 font-bold text-white disabled:opacity-60" {...props} disabled={busy || props.disabled}>
    {busy ? 'Please wait…' : children}
  </button>
);

export const ErrorNote = ({ error }) => error && (
  <div role="alert" className="rounded-lg bg-red-50 p-3 text-red-800">
    {error.message}
    {error.errors?.map((e, i) => <div key={i}>{e.field}: {e.message}</div>)}
  </div>
);

export const Title = ({ children }) => <h1 className="mb-4 text-3xl font-bold">{children}</h1>;
