import Link from 'next/link';
import { Terminal } from 'lucide-react';
import { getTasksSafe } from '@/actions/tasks';
import { PageHeader } from '@/components/layout/page-header';
import { TaskBoard } from '@/components/tasks/task-board';

export const dynamic = 'force-dynamic';

export default async function TasksPage() {
  const { tasks, dbError } = await getTasksSafe();

  return (
    <div className="space-y-6">
      <PageHeader
        title="Görevlerim"
        description="Tüm görevlerinizi ekleyin, tamamlanma durumlarını güncelleyin veya silin."
        actions={
          <Link
            href="/konsol"
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white shadow-xs transition-colors hover:bg-indigo-700"
          >
            <Terminal className="h-3.5 w-3.5" />
            API ile Test Et
          </Link>
        }
      />

      <TaskBoard initialTasks={tasks} dbError={dbError} showStats />
    </div>
  );
}
