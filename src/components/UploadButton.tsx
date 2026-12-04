import { useRef } from 'react';
import { Upload } from 'lucide-react';
import { Button } from './UI';

export default function UploadButton({ disabled, onUpload, label = 'Upload Excel' }: {
  disabled: boolean; onUpload: (file: File) => void | Promise<void>; label?: string;
}) {
  const ref = useRef<HTMLInputElement>(null);
  return <>
    <input ref={ref} type="file" accept=".xlsx" className="hidden" aria-label={label}
      onChange={async (event) => {
        const file = event.target.files?.[0];
        event.target.value = '';
        if (file) await onUpload(file);
      }} />
    <Button icon={Upload} disabled={disabled} onClick={() => ref.current?.click()}>{label}</Button>
  </>;
}
