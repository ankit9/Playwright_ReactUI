import { useState } from 'react';
import { ExternalLink } from 'lucide-react';
import { api, errorMessage } from '../lib/api';
import { Button, ErrorBanner } from './UI';

export default function ReportButton({ id, kind, path }: { id: number; kind: 'batch' | 'run'; path?: string | null }) {
  const [opening, setOpening] = useState(false);
  const [error, setError] = useState('');
  if (!path) return null;

  async function openReport() {
    setError('');
    const tab = window.open('about:blank', '_blank');
    if (!tab) {
      setError('Allow pop-ups to open the HTML report.');
      return;
    }
    tab.opener = null;
    setOpening(true);
    try {
      const { url } = await api<{ url: string }>(`/api/scenario-${kind === 'batch' ? 'batches' : 'runs'}/${id}/report`, { method: 'POST' });
      if (!url.startsWith('/api/reports/') || url.includes('\\')) throw new Error('The API returned an invalid report URL.');
      tab.location.replace(url);
    } catch (error) {
      tab.close();
      setError(errorMessage(error));
    } finally {
      setOpening(false);
    }
  }

  return <div>
    <Button className="btn-small" icon={ExternalLink} disabled={opening} title={path}
      aria-label={`Open report for ${kind} ${id}`} onClick={() => void openReport()}>
      {opening ? 'Opening...' : 'Report'}
    </Button>
    <ErrorBanner message={error} onDismiss={() => setError('')} />
  </div>;
}
