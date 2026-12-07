import { HowItWorksClient } from '@/components/how-it-works/how-it-works-client';
import { PageHeader } from '@/components/layout/page-header';

export default function HowItWorksPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Nasıl Çalışır?"
        description="REST API mimarisi, Bearer token doğrulaması, harici Open-Meteo proxy yapısı ve sınıf içi API test sürecinin sade özeti."
        badge="Sistem Mimarisi"
      />

      <HowItWorksClient />
    </div>
  );
}
