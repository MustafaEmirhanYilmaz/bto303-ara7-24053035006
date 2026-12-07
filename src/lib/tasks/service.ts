import { getServerSupabaseClient } from '@/lib/supabase/server';
import type { Task, TaskRow, TaskStats } from '@/types/task';

const INITIAL_TASKS: Array<{ title: string; done: boolean }> = [
  { title: 'Ödevi bitir', done: false },
  { title: 'Kütüphaneden kitap al', done: true },
  { title: 'Sunumu hazırla', done: false },
];

let seedInFlight: Promise<void> | null = null;
let seededInProcess = false;

export function mapTaskRow(row: TaskRow): Task {
  return {
    id: Number(row.id),
    title: String(row.title),
    done: Boolean(row.done),
    createdAt: new Date(row.created_at).toISOString(),
  };
}

export function computeTaskStats(tasks: Task[]): TaskStats {
  const total = tasks.length;
  const completed = tasks.filter((task) => task.done).length;
  const pending = total - completed;
  const completionRate = total === 0 ? 0 : Math.round((completed / total) * 100);

  return { total, completed, pending, completionRate };
}

function classifySupabaseError(errMessage: string): string {
  const lower = errMessage.toLowerCase();
  if (
    lower.includes('could not find the table') ||
    lower.includes('does not exist') ||
    lower.includes('schema cache')
  ) {
    return 'Bağlı Supabase projesinde "tasks" tablosu bulunamadı. Doğru Supabase projesinde supabase/schema.sql dosyasını çalıştırıp Vercel env değişkenlerini kontrol edin.';
  }
  if (lower.includes('row-level security')) {
    return 'Supabase RLS politikası ekleme iznini engelliyor. supabase/schema.sql dosyasının tamamını SQL Editor üzerinden çalıştırın.';
  }
  if (lower.includes('invalid api key') || lower.includes('jwt')) {
    return 'Supabase API anahtarı (NEXT_PUBLIC_SUPABASE_ANON_KEY) geçersiz görünüyor. Vercel Environment Variables ayarlarını kontrol edin.';
  }
  return 'Veritabanı bağlantısı kurulamadı. Supabase ayarlarınızı ve SQL şemasını kontrol edin.';
}

async function runInitialSeedCheck(): Promise<void> {
  if (seededInProcess) return;

  const supabase = getServerSupabaseClient();

  const { data: meta, error: metaError } = await supabase
    .from('app_meta')
    .select('value')
    .eq('key', 'initial_tasks_seeded')
    .maybeSingle();

  if (!metaError && meta?.value === true) {
    seededInProcess = true;
    return;
  }

  const { data: existingRows, error: selectError } = await supabase
    .from('tasks')
    .select('id')
    .limit(1);

  if (selectError) {
    console.error('[TaskFlow DB] Görev tablosu okunamadı:', selectError.message);
    throw new Error(classifySupabaseError(selectError.message));
  }

  if (existingRows && existingRows.length > 0) {
    if (!metaError) {
      await supabase
        .from('app_meta')
        .upsert({ key: 'initial_tasks_seeded', value: true }, { onConflict: 'key' });
    }
    seededInProcess = true;
    return;
  }

  const { error: insertError } = await supabase.from('tasks').insert(INITIAL_TASKS);
  if (insertError) {
    console.error('[TaskFlow DB] Başlangıç görevleri eklenemedi:', insertError.message);
    throw new Error(classifySupabaseError(insertError.message));
  }

  if (!metaError) {
    await supabase
      .from('app_meta')
      .upsert({ key: 'initial_tasks_seeded', value: true }, { onConflict: 'key' });
  }

  seededInProcess = true;
}

export async function ensureInitialSeed(): Promise<void> {
  if (seededInProcess) return;
  if (!seedInFlight) {
    seedInFlight = runInitialSeedCheck().finally(() => {
      seedInFlight = null;
    });
  }
  await seedInFlight;
}

export async function listTasks(): Promise<Task[]> {
  await ensureInitialSeed();
  const supabase = getServerSupabaseClient();

  const { data, error } = await supabase
    .from('tasks')
    .select('id, title, done, created_at')
    .order('id', { ascending: true });

  if (error) {
    console.error('[TaskFlow DB] Görevler listelenemedi:', error.message);
    throw new Error('Görevler veritabanından alınamadı.');
  }

  return (data ?? []).map((row) => mapTaskRow(row as TaskRow));
}

export async function getTaskById(id: number): Promise<Task | null> {
  const supabase = getServerSupabaseClient();

  const { data, error } = await supabase
    .from('tasks')
    .select('id, title, done, created_at')
    .eq('id', id)
    .maybeSingle();

  if (error) {
    console.error('[TaskFlow DB] Görev getirilemedi:', error.message);
    throw new Error('Görev veritabanından alınamadı.');
  }

  if (!data) {
    return null;
  }

  return mapTaskRow(data as TaskRow);
}

export async function createTask(title: string): Promise<Task> {
  const cleanTitle = title.trim();
  if (!cleanTitle) {
    throw new Error('Görev başlığı boş olamaz.');
  }

  const supabase = getServerSupabaseClient();

  const { data, error } = await supabase
    .from('tasks')
    .insert({ title: cleanTitle, done: false })
    .select('id, title, done, created_at')
    .single();

  if (error || !data) {
    console.error('[TaskFlow DB] Görev oluşturulamadı:', error?.message);
    throw new Error('Görev veritabanına kaydedilemedi.');
  }

  // Mark seeded so deleting all tasks later won't re-seed defaults
  if (!seededInProcess) {
    await supabase
      .from('app_meta')
      .upsert({ key: 'initial_tasks_seeded', value: true }, { onConflict: 'key' });
    seededInProcess = true;
  }

  return mapTaskRow(data as TaskRow);
}

export async function updateTask(
  id: number,
  updates: { title?: string; done?: boolean }
): Promise<Task | null> {
  const patch: { title?: string; done?: boolean } = {};

  if (updates.title !== undefined) {
    const cleanTitle = updates.title.trim();
    if (!cleanTitle) {
      throw new Error('Görev başlığı boş olamaz.');
    }
    patch.title = cleanTitle;
  }

  if (updates.done !== undefined) {
    patch.done = updates.done;
  }

  const supabase = getServerSupabaseClient();

  const { data, error } = await supabase
    .from('tasks')
    .update(patch)
    .eq('id', id)
    .select('id, title, done, created_at')
    .maybeSingle();

  if (error) {
    console.error('[TaskFlow DB] Görev güncellenemedi:', error.message);
    throw new Error('Görev güncellenemedi.');
  }

  if (!data) {
    return null;
  }

  return mapTaskRow(data as TaskRow);
}

export async function deleteTask(id: number): Promise<number | null> {
  const supabase = getServerSupabaseClient();

  const { data, error } = await supabase
    .from('tasks')
    .delete()
    .eq('id', id)
    .select('id')
    .maybeSingle();

  if (error) {
    console.error('[TaskFlow DB] Görev silinemedi:', error.message);
    throw new Error('Görev silinemedi.');
  }

  if (!data) {
    return null;
  }

  return Number(data.id);
}
