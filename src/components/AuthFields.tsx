import type { Registration } from '../lib/auth';

export default function AuthFields({ values, onChange, registration = false, disabled = false }: {
  values: Registration; onChange: (key: keyof Registration, value: string) => void; registration?: boolean; disabled?: boolean;
}) {
  const fields: { key: keyof Registration; label: string; type: string; autoComplete: string }[] = [
    ...(registration ? [
      { key: 'first_name' as const, label: 'First name', type: 'text', autoComplete: 'given-name' },
      { key: 'last_name' as const, label: 'Last name', type: 'text', autoComplete: 'family-name' },
    ] : []),
    { key: 'email', label: 'Email address', type: 'email', autoComplete: 'email' },
    { key: 'password', label: 'Password', type: 'password', autoComplete: registration ? 'new-password' : 'current-password' },
  ];
  return <div className="space-y-4">{fields.map(({ key, label, type, autoComplete }) =>
    <label key={key} className="block text-xs font-medium text-slate-600">{label}
      <input className="input mt-1.5" type={type} autoComplete={autoComplete} required disabled={disabled}
        minLength={key === 'password' && registration ? 8 : 1} maxLength={key === 'first_name' || key === 'last_name' ? 100 : undefined}
        value={values[key]} onChange={(event) => onChange(key, event.target.value)} />
    </label>)}
    {registration && <p className="text-xs text-slate-400">Use at least 8 characters and no more than 72 UTF-8 bytes for your password.</p>}
  </div>;
}
