import Link from 'next/link';
import { BookOpen, Terminal } from 'lucide-react';
import { getTasksSafe } from '@/actions/tasks';
import { LiveStatusCards } from '@/components/dashboard/live-status-cards';
import { PageHeader } from '@/components/layout/page-header';
import { TaskBoard } from '@/components/tasks/task-board';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const { tasks, dbError } = await getTasksSafe();
  const recentTasks = [...tasks].sort((a, b) => b.id - a.id).slice(0, 3);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Genel Bakış ve Görev Defteri"
        description="Görevlerinizi Supabase veritabanı üzerinden yönetin, sistem durumunu ve REST API sağlığını canlı izleyin."
        badge="BTÖ-303 Ara Uygulama 7"
        actions={
          <>
            <Link
              href="/api-dokumantasyonu"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50"
            >
              <BookOpen className="h-3.5 w-3.5" />
              API Dokümanı
            </Link>
            <Link
              href="/konsol"
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white shadow-xs transition-colors hover:bg-indigo-700"
            >
              <Terminal className="h-3.5 w-3.5" />
              API Test Konsolu
            </Link>
          </>
        }
      />

      <TaskBoard initialTasks={tasks} dbError={dbError} showStats />

      <LiveStatusCards recentTasks={recentTasks} />
    </div>
  );
}
