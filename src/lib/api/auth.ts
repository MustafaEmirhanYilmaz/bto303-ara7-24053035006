import crypto from 'crypto';
import type { NextRequest, NextResponse } from 'next/server';
import { errorWithCors } from './cors';

function sha256(value: string): Buffer {
  return crypto.createHash('sha256').update(value, 'utf8').digest();
}

export function verifyApiToken(request: NextRequest): NextResponse | null {
  const configuredKey = process.env.API_KEY?.trim();

  if (!configuredKey || !configuredKey.startsWith('tk_') || configuredKey.length < 24) {
    console.error(
      '[TaskFlow API] Sunucu yapılandırma hatası: API_KEY tanımlanmamış veya geçerli formatta değil.'
    );
    return errorWithCors('Geçersiz veya eksik API anahtarı', 401);
  }

  const authHeader = request.headers.get('authorization');
  if (!authHeader) {
    return errorWithCors('Geçersiz veya eksik API anahtarı', 401);
  }

  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  if (!match) {
    return errorWithCors('Geçersiz veya eksik API anahtarı', 401);
  }

  const providedToken = match[1].trim();
  if (!providedToken) {
    return errorWithCors('Geçersiz veya eksik API anahtarı', 401);
  }

  const expectedDigest = sha256(configuredKey);
  const providedDigest = sha256(providedToken);

  if (!crypto.timingSafeEqual(expectedDigest, providedDigest)) {
    return errorWithCors('Geçersiz veya eksik API anahtarı', 401);
  }

  return null;
}
