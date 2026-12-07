'use server';

import { revalidatePath } from 'next/cache';
import {
  createTask,
  deleteTask,
  listTasks,
  updateTask,
} from '@/lib/tasks/service';
import type { Task } from '@/types/task';

export interface ActionResult<T = unknown> {
  ok: boolean;
  data?: T;
  error?: string;
}

export async function getTasksSafe(): Promise<{
  tasks: Task[];
  dbError: string | null;
}> {
  try {
    const tasks = await listTasks();
    return { tasks, dbError: null };
  } catch (err) {
    const message =
      err instanceof Error
        ? err.message
        : 'Supabase veritabanına bağlanılamadı.';
    return { tasks: [], dbError: message };
  }
}

export async function createTaskAction(title: string): Promise<ActionResult<Task>> {
  const cleanTitle = title.trim();
  if (!cleanTitle) {
    return { ok: false, error: 'Görev başlığı boş bırakılamaz.' };
  }

  try {
    const task = await createTask(cleanTitle);
    revalidatePath('/');
    revalidatePath('/gorevler');
    return { ok: true, data: task };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Görev eklenirken bir hata oluştu.',
    };
  }
}

export async function toggleTaskAction(
  id: number,
  done: boolean
): Promise<ActionResult<Task>> {
  if (!Number.isInteger(id) || id <= 0) {
    return { ok: false, error: 'Geçersiz görev kimliği.' };
  }

  try {
    const updated = await updateTask(id, { done });
    if (!updated) {
      return { ok: false, error: 'Görev bulunamadı.' };
    }
    revalidatePath('/');
    revalidatePath('/gorevler');
    return { ok: true, data: updated };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error ? err.message : 'Görev durumu güncellenemedi.',
    };
  }
}

export async function deleteTaskAction(
  id: number
): Promise<ActionResult<{ deleted: number }>> {
  if (!Number.isInteger(id) || id <= 0) {
    return { ok: false, error: 'Geçersiz görev kimliği.' };
  }

  try {
    const deletedId = await deleteTask(id);
    if (deletedId === null) {
      return { ok: false, error: 'Görev bulunamadı.' };
    }
    revalidatePath('/');
    revalidatePath('/gorevler');
    return { ok: true, data: { deleted: deletedId } };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Görev silinirken bir hata oluştu.',
    };
  }
}
