import Link from 'next/link';
import { FileCode2 } from 'lucide-react';
import { ApiConsoleClient } from '@/components/api-console/api-console-client';
import { PageHeader } from '@/components/layout/page-header';

export default function ConsolePage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="API Test Konsolu"
        description="Kendi API uç noktalarınızı veya sınıf arkadaşlarınızın Vercel API adreslerini tarayıcıdan gerçek CORS istekleriyle test edin."
        badge="Canlı REST İstemcisi"
        actions={
          <Link
            href="/api-dokumantasyonu"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50"
          >
            <FileCode2 className="h-3.5 w-3.5" />
            Endpoint Sözleşmesi
          </Link>
        }
      />

      <ApiConsoleClient />
    </div>
  );
}
