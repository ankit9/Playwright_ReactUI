import { useEffect, useId, useRef } from 'react';
import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { AlertCircle, Inbox, RefreshCw, Search, X } from 'lucide-react';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  icon?: LucideIcon;
  variant?: 'secondary' | 'primary' | 'danger';
}

export function Button({ children, icon: Icon, variant = 'secondary', className = '', ...props }: ButtonProps) {
  return <button type="button" className={`btn btn-${variant} ${className}`} {...props}>
    {Icon && <Icon size={16} aria-hidden="true" />}{children}
  </button>;
}

export function PageHeading({ title, description, children }: { title: string; description: string; children?: ReactNode }) {
  return <div className="mb-7 flex flex-wrap items-center justify-between gap-4">
    <div><h1 className="text-2xl font-bold tracking-tight text-slate-900">{title}</h1>
      <p className="mt-1 text-sm text-slate-500">{description}</p></div>
    <div className="flex flex-wrap gap-2">{children}</div>
  </div>;
}

export function RefreshButton({ onClick, loading = false }: { onClick: () => void; loading?: boolean }) {
  return <Button icon={RefreshCw} disabled={loading} onClick={onClick}>
    {loading ? 'Refreshing...' : 'Refresh'}
  </Button>;
}

export function Badge({ status }: { status?: string | null }) {
  const tone = ['Complete', 'SUCCESS'].includes(status || '') ? 'green'
    : ['Failed', 'FAIL', 'NOT SAVED'].includes(status || '') ? 'red'
      : ['Running', 'Running...', 'RUNNING'].includes(status || '') ? 'blue' : 'gray';
  return <span className={`badge badge-${tone}`}><span className="size-1.5 rounded-full bg-current" />{status || 'Not run'}</span>;
}

export function ErrorBanner({ message, onDismiss }: { message?: string | null; onDismiss?: () => void }) {
  if (!message) return null;
  return <div role="alert" className="error-banner">
    <AlertCircle size={18} className="shrink-0" />
    <span className="min-w-0 flex-1 break-words">{message}</span>
    {onDismiss && <button type="button" onClick={onDismiss} aria-label="Dismiss error"><X size={17} /></button>}
  </div>;
}

export function EmptyState({ title = 'Nothing here yet', description = 'Your data will appear here.', children }: { title?: string; description?: string; children?: ReactNode }) {
  return <div className="flex flex-col items-center px-6 py-14 text-center">
    <div className="mb-4 rounded-2xl bg-slate-100 p-3 text-slate-400"><Inbox size={25} /></div>
    <h3 className="font-semibold text-slate-700">{title}</h3>
    <p className="mt-1 max-w-md text-sm text-slate-500">{description}</p>
    {children && <div className="mt-5">{children}</div>}
  </div>;
}

export function SearchInput({ value, onChange, placeholder = 'Search scenarios...' }: { value: string; onChange: (value: string) => void; placeholder?: string }) {
  return <div className="relative min-w-48 flex-1 sm:max-w-sm">
    <Search size={16} className="pointer-events-none absolute top-3 left-3 text-slate-400" />
    <input type="search" aria-label={placeholder} placeholder={placeholder} value={value}
      onChange={(event) => onChange(event.target.value)} className="input pl-9" />
  </div>;
}

export function Checkbox({ indeterminate = false, ...props }: InputHTMLAttributes<HTMLInputElement> & { indeterminate?: boolean }) {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => { if (ref.current) ref.current.indeterminate = indeterminate; }, [indeterminate]);
  return <input ref={ref} type="checkbox" {...props} />;
}

export function Modal({ title, children, onClose }: { title: string; children: ReactNode; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return <dialog ref={ref} aria-labelledby={titleId} className="modal" onCancel={(event) => { event.preventDefault(); onClose(); }}>
    <div className="flex items-center justify-between border-b border-slate-100 px-6 py-5">
      <h2 id={titleId} className="text-lg font-semibold">{title}</h2>
      <button type="button" aria-label="Close dialog" className="rounded p-1 text-slate-500 hover:bg-slate-100" onClick={onClose}><X size={20} /></button>
    </div>
    <div className="p-6">{children}</div>
  </dialog>;
}

export function ConfirmDialog({ title, description, onConfirm, onClose, busy, destructive = false, error }: {
  title: string; description: string; onConfirm: () => void; onClose: () => void; busy: boolean; destructive?: boolean; error?: string;
}) {
  return <Modal title={title} onClose={onClose}>
    <ErrorBanner message={error} />
    <p className="text-sm leading-6 text-slate-600">{description}</p>
    <div className="mt-6 flex justify-end gap-2">
      <Button disabled={busy} onClick={onClose}>Cancel</Button>
      <Button variant={destructive ? 'danger' : 'primary'} disabled={busy} onClick={onConfirm}>Confirm</Button>
    </div>
  </Modal>;
}

export function Table({ headers, children, empty, emptyTitle, emptyDescription }: {
  headers: ReactNode[]; children: ReactNode; empty?: boolean | null; emptyTitle?: string; emptyDescription?: string;
}) {
  return <div className="overflow-x-auto">
    <table className="data-table"><thead><tr>{headers.map((header, i) => <th key={i}>{header}</th>)}</tr></thead>
      <tbody>{children}</tbody></table>
    {empty && <EmptyState title={emptyTitle} description={emptyDescription} />}
  </div>;
}
