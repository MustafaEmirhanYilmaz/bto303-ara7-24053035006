import { jsonWithCors, optionsResponse } from '@/lib/api/cors';

export const dynamic = 'force-dynamic';

export async function OPTIONS() {
  return optionsResponse();
}

export async function GET() {
  return jsonWithCors({ ok: true }, 200);
}
