export const MAX_FILE_SIZE_BYTES = 3 * 1024 * 1024; // 3 MB
export const TOTAL_QUOTA_BYTES = 20 * 1024 * 1024; // 20 MB

export const ALLOWED_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.webp', '.pdf'];
export const ALLOWED_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
];

export interface FileValidationResult {
  valid: boolean;
  mimeType?: string;
  error?: string;
}

/**
 * Validates file buffer magic bytes against allowed file signatures
 */
export function validateMagicBytes(buffer: Uint8Array): { valid: boolean; detectedMime?: string } {
  if (!buffer || buffer.length < 12) {
    return { valid: false };
  }

  // 1. JPEG: FF D8 FF
  if (buffer[0] === 0xFF && buffer[1] === 0xD8 && buffer[2] === 0xFF) {
    return { valid: true, detectedMime: 'image/jpeg' };
  }

  // 2. PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4E &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0D &&
    buffer[5] === 0x0A &&
    buffer[6] === 0x1A &&
    buffer[7] === 0x0A
  ) {
    return { valid: true, detectedMime: 'image/png' };
  }

  // 3. WEBP: RIFF....WEBP
  // 'R' 'I' 'F' 'F' at 0-3, 'W' 'E' 'B' 'P' at 8-11
  if (
    buffer[0] === 0x52 &&
    buffer[1] === 0x49 &&
    buffer[2] === 0x46 &&
    buffer[3] === 0x46 &&
    buffer[8] === 0x57 &&
    buffer[9] === 0x45 &&
    buffer[10] === 0x42 &&
    buffer[11] === 0x50
  ) {
    return { valid: true, detectedMime: 'image/webp' };
  }

  // 4. PDF: %PDF (25 50 44 46)
  if (
    buffer[0] === 0x25 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x44 &&
    buffer[3] === 0x46
  ) {
    return { valid: true, detectedMime: 'application/pdf' };
  }

  return { valid: false };
}

/**
 * Validates a file before upload: size, extension, and content magic bytes
 */
export async function validateUploadedFile(
  file: File | { name: string; size: number; arrayBuffer: () => Promise<ArrayBuffer> }
): Promise<FileValidationResult> {
  // 1. Check file size
  if (file.size <= 0) {
    return { valid: false, error: 'Dosya boş olamaz.' };
  }
  if (file.size > MAX_FILE_SIZE_BYTES) {
    return {
      valid: false,
      error: `Dosya boyutu 3 MB sınırını aşıyor (${(file.size / (1024 * 1024)).toFixed(2)} MB).`,
    };
  }

  // 2. Check extension
  const fileName = file.name.toLowerCase();
  const matchedExt = ALLOWED_EXTENSIONS.find((ext) => fileName.endsWith(ext));
  if (!matchedExt) {
    return {
      valid: false,
      error: 'Desteklenmeyen dosya formatı. Sadece JPG, PNG, WEBP ve PDF dosyaları yüklenebilir.',
    };
  }

  // 3. Read first bytes for real magic bytes verification
  try {
    const arrayBuffer = await file.arrayBuffer();
    const bytes = new Uint8Array(arrayBuffer.slice(0, 32));
    const { valid, detectedMime } = validateMagicBytes(bytes);

    if (!valid || !detectedMime) {
      return {
        valid: false,
        error: 'Güvenlik uyarısı: Dosya içeriği geçerli bir JPG, PNG, WEBP veya PDF formatı ile eşleşmiyor (sahte veya bozuk dosya).',
      };
    }

    // Verify consistency between extension and magic bytes
    if (
      (matchedExt === '.pdf' && detectedMime !== 'application/pdf') ||
      ((matchedExt === '.jpg' || matchedExt === '.jpeg') && detectedMime !== 'image/jpeg') ||
      (matchedExt === '.png' && detectedMime !== 'image/png') ||
      (matchedExt === '.webp' && detectedMime !== 'image/webp')
    ) {
      return {
        valid: false,
        error: `Güvenlik uyarısı: Dosya uzantısı (${matchedExt}) ile dosyanın gerçek içeriği (${detectedMime}) uyuşmuyor!`,
      };
    }

    return {
      valid: true,
      mimeType: detectedMime,
    };
  } catch (err) {
    return {
      valid: false,
      error: `Dosya içeriği okunamadı: ${(err as Error).message}`,
    };
  }
}
