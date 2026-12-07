'use client';

import React, { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Clock,
  Inbox,
  ListTodo,
  Plus,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { clsx } from 'clsx';
import { toast } from 'sonner';
import {
  createTaskAction,
  deleteTaskAction,
  toggleTaskAction,
} from '@/actions/tasks';
import { Button } from '@/components/ui/button';
import type { Task } from '@/types/task';

interface TaskBoardProps {
  initialTasks: Task[];
  dbError: string | null;
  showStats?: boolean;
}

type FilterMode = 'all' | 'pending' | 'completed';

function formatTurkishDate(iso: string): string {
  try {
    return new Intl.DateTimeFormat('tr-TR', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function TaskBoard({
  initialTasks,
  dbError,
  showStats = true,
}: TaskBoardProps) {
  const router = useRouter();
  const [prevInitialTasks, setPrevInitialTasks] = useState<Task[]>(initialTasks);
  const [tasks, setTasks] = useState<Task[]>(initialTasks);
  const [title, setTitle] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [isAdding, setIsAdding] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [busyIds, setBusyIds] = useState<Record<number, boolean>>({});
  const [filter, setFilter] = useState<FilterMode>('all');

  if (prevInitialTasks !== initialTasks) {
    setPrevInitialTasks(initialTasks);
    setTasks(initialTasks);
  }

  const stats = useMemo(() => {
    const total = tasks.length;
    const completed = tasks.filter((t) => t.done).length;
    const pending = total - completed;
    const completionRate = total === 0 ? 0 : Math.round((completed / total) * 100);
    return { total, completed, pending, completionRate };
  }, [tasks]);

  const filteredTasks = useMemo(() => {
    if (filter === 'pending') return tasks.filter((t) => !t.done);
    if (filter === 'completed') return tasks.filter((t) => t.done);
    return tasks;
  }, [tasks, filter]);

  async function handleAddTask(e: React.FormEvent) {
    e.preventDefault();
    const clean = title.trim();
    if (!clean) {
      setFormError('Lütfen boş olmayan bir görev başlığı girin.');
      toast.error('Görev başlığı boş olamaz.');
      return;
    }

    setFormError(null);
    setIsAdding(true);
    try {
      const result = await createTaskAction(clean);
      if (!result.ok || !result.data) {
        const msg = result.error || 'Görev eklenemedi.';
        setFormError(msg);
        toast.error(msg);
        return;
      }

      const createdTask = result.data;
      setTasks((prev) => [...prev, createdTask]);
      setTitle('');
      toast.success(`"${createdTask.title}" görevi eklendi.`);
      router.refresh();
    } catch {
      toast.error('Sunucu ile iletişim kurulurken hata oluştu.');
    } finally {
      setIsAdding(false);
    }
  }

  async function handleToggleTask(task: Task) {
    const nextDone = !task.done;
    setBusyIds((prev) => ({ ...prev, [task.id]: true }));
    try {
      const result = await toggleTaskAction(task.id, nextDone);
      if (!result.ok || !result.data) {
        toast.error(result.error || 'Görev durumu güncellenemedi.');
        return;
      }

      const updatedTask = result.data;
      setTasks((prev) =>
        prev.map((item) => (item.id === updatedTask.id ? updatedTask : item))
      );
      toast.success(
        updatedTask.done
          ? `"${updatedTask.title}" tamamlandı olarak işaretlendi.`
          : `"${updatedTask.title}" bekleyen durumuna alındı.`
      );
      router.refresh();
    } catch {
      toast.error('Görev güncellenirken bağlantı hatası oluştu.');
    } finally {
      setBusyIds((prev) => {
        const next = { ...prev };
        delete next[task.id];
        return next;
      });
    }
  }

  async function handleDeleteTask(task: Task) {
    setBusyIds((prev) => ({ ...prev, [task.id]: true }));
    try {
      const result = await deleteTaskAction(task.id);
      if (!result.ok) {
        toast.error(result.error || 'Görev silinemedi.');
        return;
      }

      setTasks((prev) => prev.filter((item) => item.id !== task.id));
      toast.success(`"${task.title}" (#${task.id}) silindi.`);
      router.refresh();
    } catch {
      toast.error('Görev silinirken bağlantı hatası oluştu.');
    } finally {
      setBusyIds((prev) => {
        const next = { ...prev };
        delete next[task.id];
        return next;
      });
    }
  }

  function handleRefresh() {
    setIsRefreshing(true);
    router.refresh();
    window.setTimeout(() => setIsRefreshing(false), 500);
  }

  return (
    <div className="space-y-6">
      {dbError && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <div className="flex items-start gap-3">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
            <div>
              <p className="font-semibold">Veritabanı Kurulumu Gerekli</p>
              <p className="mt-1 text-amber-800">
                {dbError} Supabase SQL Editor üzerinden{' '}
                <code className="rounded bg-amber-100 px-1.5 py-0.5 font-mono text-xs">
                  supabase/schema.sql
                </code>{' '}
                dosyasını çalıştırdıktan sonra sayfayı yenileyin.
              </p>
            </div>
          </div>
        </div>
      )}

      {showStats && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <div className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium uppercase tracking-wider text-slate-500">
                Toplam Görev
              </span>
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-slate-600">
                <ListTodo className="h-4 w-4" />
              </span>
            </div>
            <p className="mt-3 text-3xl font-semibold tracking-tight text-slate-900 tabular-nums">
              {stats.total}
            </p>
            <p className="mt-1 text-xs text-slate-500">Veritabanındaki kayıtlı görev</p>
          </div>

          <div className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium uppercase tracking-wider text-slate-500">
                Yapılan Görev
              </span>
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
                <CheckCircle2 className="h-4 w-4" />
              </span>
            </div>
            <p className="mt-3 text-3xl font-semibold tracking-tight text-emerald-600 tabular-nums">
              {stats.completed}
            </p>
            <p className="mt-1 text-xs text-slate-500">Tamamlandı olarak işaretli</p>
          </div>

          <div className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium uppercase tracking-wider text-slate-500">
                Bekleyen Görev
              </span>
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-50 text-amber-600">
                <Clock className="h-4 w-4" />
              </span>
            </div>
            <p className="mt-3 text-3xl font-semibold tracking-tight text-amber-600 tabular-nums">
              {stats.pending}
            </p>
            <p className="mt-1 text-xs text-slate-500">Henüz tamamlanmadı</p>
          </div>

          <div className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium uppercase tracking-wider text-slate-500">
                Tamamlanma Oranı
              </span>
              <span className="rounded-md bg-indigo-50 px-2 py-0.5 text-xs font-semibold text-indigo-700 tabular-nums">
                %{stats.completionRate}
              </span>
            </div>
            <p className="mt-3 text-3xl font-semibold tracking-tight text-indigo-600 tabular-nums">
              %{stats.completionRate}
            </p>
            <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-indigo-600 transition-all duration-300"
                style={{ width: `${stats.completionRate}%` }}
              />
            </div>
          </div>
        </div>
      )}

      {/* Görev Defteri Kartı */}
      <section className="rounded-xl border border-slate-200/80 bg-white shadow-xs">
        <div className="flex flex-col gap-3 border-b border-slate-200/80 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Görev Defteri</h2>
            <p className="text-xs text-slate-500">
              Web arayüzü ve REST API (<code className="font-mono">/api/tasks</code>) aynı
              Supabase tablosunu kullanır.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs">
              {(
                [
                  { id: 'all', label: `Tümü (${stats.total})` },
                  { id: 'pending', label: `Bekleyen (${stats.pending})` },
                  { id: 'completed', label: `Yapılan (${stats.completed})` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilter(tab.id)}
                  className={clsx(
                    'rounded-md px-2.5 py-1 font-medium transition-colors cursor-pointer',
                    filter === tab.id
                      ? 'bg-white text-slate-900 shadow-2xs'
                      : 'text-slate-500 hover:text-slate-800'
                  )}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleRefresh}
              loading={isRefreshing}
              title="API üzerinden eklenen görevleri görmek için listeyi yenileyin"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Yenile
            </Button>
          </div>
        </div>

        {/* Yeni Görev Formu */}
        <form
          onSubmit={handleAddTask}
          className="border-b border-slate-200/80 bg-slate-50/50 px-5 py-4"
        >
          <div className="flex flex-col gap-2.5 sm:flex-row">
            <div className="flex-1">
              <label htmlFor="new-task-title" className="sr-only">
                Yeni görev başlığı
              </label>
              <input
                id="new-task-title"
                type="text"
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  if (formError) setFormError(null);
                }}
                placeholder="Yeni görev başlığı yazın (ör. API dokümantasyonunu incele)..."
                className={clsx(
                  'w-full rounded-lg border bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2',
                  formError
                    ? 'border-rose-300 focus:border-rose-500 focus:ring-rose-200'
                    : 'border-slate-300 focus:border-indigo-500 focus:ring-indigo-100'
                )}
                disabled={isAdding || Boolean(dbError)}
              />
            </div>
            <Button
              type="submit"
              variant="primary"
              loading={isAdding}
              disabled={Boolean(dbError)}
              className="shrink-0"
            >
              <Plus className="h-4 w-4" />
              {isAdding ? 'Ekleniyor...' : 'Görev Ekle'}
            </Button>
          </div>
          {formError && (
            <p className="mt-2 flex items-center gap-1.5 text-xs font-medium text-rose-600">
              <AlertCircle className="h-3.5 w-3.5" />
              {formError}
            </p>
          )}
        </form>

        {/* Görev Listesi */}
        {filteredTasks.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
              <Inbox className="h-6 w-6" />
            </div>
            <h3 className="mt-4 text-sm font-semibold text-slate-900">
              {tasks.length === 0
                ? 'Henüz hiç görev bulunmuyor'
                : 'Bu filtreye uygun görev yok'}
            </h3>
            <p className="mt-1 max-w-sm text-xs text-slate-500">
              {tasks.length === 0
                ? 'Yukarıdaki alandan yeni bir görev ekleyebilir veya REST API üzerinden POST /api/tasks isteği gönderebilirsiniz.'
                : 'Farklı bir durum filtresi seçerek diğer görevlerinizi görüntüleyebilirsiniz.'}
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-slate-200/80">
            {filteredTasks.map((task) => {
              const isBusy = Boolean(busyIds[task.id]);
              return (
                <li
                  key={task.id}
                  className={clsx(
                    'flex items-center justify-between gap-4 px-5 py-3.5 transition-colors hover:bg-slate-50/70',
                    isBusy && 'opacity-60'
                  )}
                >
                  <div className="flex min-w-0 flex-1 items-start gap-3.5">
                    <button
                      type="button"
                      onClick={() => void handleToggleTask(task)}
                      disabled={isBusy}
                      aria-label={
                        task.done
                          ? `"${task.title}" görevini yapılmadı olarak işaretle`
                          : `"${task.title}" görevini tamamlandı olarak işaretle`
                      }
                      className={clsx(
                        'mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors cursor-pointer',
                        task.done
                          ? 'border-indigo-600 bg-indigo-600 text-white'
                          : 'border-slate-300 bg-white hover:border-indigo-500'
                      )}
                    >
                      {task.done && <Check className="h-3.5 w-3.5 stroke-[2.5]" />}
                    </button>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] font-medium text-slate-600">
                          #{task.id}
                        </span>
                        <p
                          className={clsx(
                            'text-sm font-medium break-words',
                            task.done
                              ? 'text-slate-400 line-through'
                              : 'text-slate-900'
                          )}
                        >
                          {task.title}
                        </p>
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-slate-400">
                        <span>{formatTurkishDate(task.createdAt)}</span>
                        <span
                          className={clsx(
                            'inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium',
                            task.done
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-amber-50 text-amber-700'
                          )}
                        >
                          {task.done ? 'Yapıldı' : 'Bekliyor'}
                        </span>
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => void handleDeleteTask(task)}
                    disabled={isBusy}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-transparent px-2.5 py-1.5 text-xs font-medium text-slate-500 transition-colors hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 disabled:pointer-events-none cursor-pointer"
                    aria-label={`"${task.title}" görevini sil`}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Sil</span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
