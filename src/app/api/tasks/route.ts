import type { NextRequest } from 'next/server';
import { verifyApiToken } from '@/lib/api/auth';
import { errorWithCors, jsonWithCors, optionsResponse } from '@/lib/api/cors';
import { createTask, listTasks } from '@/lib/tasks/service';

export const dynamic = 'force-dynamic';

export async function OPTIONS() {
  return optionsResponse();
}

export async function GET(request: NextRequest) {
  const authError = verifyApiToken(request);
  if (authError) return authError;

  try {
    const tasks = await listTasks();
    return jsonWithCors(tasks, 200);
  } catch {
    return errorWithCors('Görevler alınırken sunucu hatası oluştu', 500);
  }
}

export async function POST(request: NextRequest) {
  const authError = verifyApiToken(request);
  if (authError) return authError;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return errorWithCors('Geçersiz JSON gövdesi gönderildi', 400);
  }

  if (
    !body ||
    typeof body !== 'object' ||
    Array.isArray(body) ||
    typeof (body as { title?: unknown }).title !== 'string'
  ) {
    return errorWithCors('Görev başlığı (title) metin olarak gönderilmelidir', 400);
  }

  const title = (body as { title: string }).title.trim();
  if (!title) {
    return errorWithCors('Görev başlığı boş olamaz', 400);
  }

  try {
    const created = await createTask(title);
    return jsonWithCors(created, 201);
  } catch {
    return errorWithCors('Görev oluşturulurken sunucu hatası oluştu', 500);
  }
}
