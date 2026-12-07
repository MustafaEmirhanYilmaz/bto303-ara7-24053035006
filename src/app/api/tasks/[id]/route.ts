import type { NextRequest } from 'next/server';
import { verifyApiToken } from '@/lib/api/auth';
import { errorWithCors, jsonWithCors, optionsResponse } from '@/lib/api/cors';
import { deleteTask, getTaskById, updateTask } from '@/lib/tasks/service';

export const dynamic = 'force-dynamic';

function parseTaskId(rawId: string): number | null {
  if (!/^\d+$/.test(rawId)) {
    return null;
  }
  const parsed = Number(rawId);
  if (!Number.isSafeInteger(parsed) || parsed <= 0) {
    return null;
  }
  return parsed;
}

export async function OPTIONS() {
  return optionsResponse();
}

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const authError = verifyApiToken(request);
  if (authError) return authError;

  const { id: rawId } = await context.params;
  const id = parseTaskId(rawId);
  if (id === null) {
    return errorWithCors('Geçersiz görev ID değeri', 400);
  }

  try {
    const task = await getTaskById(id);
    if (!task) {
      return errorWithCors('Görev bulunamadı', 404);
    }
    return jsonWithCors(task, 200);
  } catch {
    return errorWithCors('Görev alınırken sunucu hatası oluştu', 500);
  }
}

export async function PUT(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const authError = verifyApiToken(request);
  if (authError) return authError;

  const { id: rawId } = await context.params;
  const id = parseTaskId(rawId);
  if (id === null) {
    return errorWithCors('Geçersiz görev ID değeri', 400);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return errorWithCors('Geçersiz JSON gövdesi gönderildi', 400);
  }

  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return errorWithCors('İstek gövdesi geçerli bir JSON nesnesi olmalıdır', 400);
  }

  const payload = body as Record<string, unknown>;
  const hasTitle = Object.prototype.hasOwnProperty.call(payload, 'title');
  const hasDone = Object.prototype.hasOwnProperty.call(payload, 'done');

  if (!hasTitle && !hasDone) {
    return errorWithCors(
      'Güncelleme için title veya done alanlarından en az biri gönderilmelidir',
      400
    );
  }

  const updates: { title?: string; done?: boolean } = {};

  if (hasTitle) {
    if (typeof payload.title !== 'string') {
      return errorWithCors('Görev başlığı (title) metin olmalıdır', 400);
    }
    const cleanTitle = payload.title.trim();
    if (!cleanTitle) {
      return errorWithCors('Görev başlığı boş olamaz', 400);
    }
    updates.title = cleanTitle;
  }

  if (hasDone) {
    if (typeof payload.done !== 'boolean') {
      return errorWithCors('Tamamlanma durumu (done) boolean olmalıdır', 400);
    }
    updates.done = payload.done;
  }

  try {
    const updated = await updateTask(id, updates);
    if (!updated) {
      return errorWithCors('Görev bulunamadı', 404);
    }
    return jsonWithCors(updated, 200);
  } catch {
    return errorWithCors('Görev güncellenirken sunucu hatası oluştu', 500);
  }
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const authError = verifyApiToken(request);
  if (authError) return authError;

  const { id: rawId } = await context.params;
  const id = parseTaskId(rawId);
  if (id === null) {
    return errorWithCors('Geçersiz görev ID değeri', 400);
  }

  try {
    const deletedId = await deleteTask(id);
    if (deletedId === null) {
      return errorWithCors('Görev bulunamadı', 404);
    }
    return jsonWithCors({ deleted: deletedId }, 200);
  } catch {
    return errorWithCors('Görev silinirken sunucu hatası oluştu', 500);
  }
}
