import Link from 'next/link';
import { Terminal } from 'lucide-react';
import { ApiDocsClient } from '@/components/api-docs/api-docs-client';
import { PageHeader } from '@/components/layout/page-header';

export default function ApiDocsPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="API Dokümantasyonu"
        description="TaskFlow API uç noktaları, Bearer token doğrulama kuralları, CORS başlıkları ve örnek JSON yanıtları."
        badge="REST API v1"
        actions={
          <Link
            href="/konsol"
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white shadow-xs transition-colors hover:bg-indigo-700"
          >
            <Terminal className="h-3.5 w-3.5" />
            Konsolda Dene
          </Link>
        }
      />

      <ApiDocsClient />
    </div>
  );
}
