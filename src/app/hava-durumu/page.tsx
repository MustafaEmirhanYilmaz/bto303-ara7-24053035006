import { WeatherClient } from '@/components/weather/weather-client';
import { PageHeader } from '@/components/layout/page-header';

export default function WeatherPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Hava Durumu"
        description="Open-Meteo harici API servisinden sunucu tarafı proxy endpoint'i (/api/hava) aracılığıyla alınan anlık hava durumu bilgileri."
        badge="Open-Meteo Entegrasyonu"
      />

      <WeatherClient />
    </div>
  );
}
