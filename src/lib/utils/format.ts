import { format } from 'date-fns';
import { tr } from 'date-fns/locale';

export function formatBytes(bytes: number, decimals = 1): string {
  if (!bytes || bytes === 0) return '0 B';
  const k = 1024;
  const dm = decimals < 0 ? 0 : decimals;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));

  const val = parseFloat((bytes / Math.pow(k, i)).toFixed(dm));
  // Turkish formatting with comma if decimal
  return `${val.toString().replace('.', ',')} ${sizes[i]}`;
}

export function formatDate(dateString: string | null | undefined): string {
  if (!dateString) return '-';
  try {
    const d = new Date(dateString);
    return format(d, 'd MMM yyyy, HH:mm', { locale: tr });
  } catch {
    return '-';
  }
}

export function sanitizeFileName(name: string): string {
  if (!name) return 'adsiz_dosya';
  // Remove null bytes, path traversal sequences
  let clean = name.replace(/\0/g, '').replace(/(\.\.[\/\\])+/g, '');
  // Extract only basename
  clean = clean.split(/[/\\]/).pop() || 'dosya';
  // Replace unsafe characters
  clean = clean.replace(/[^a-zA-Z0-9._\- üğışçöÜĞİŞÇÖ]/g, '_');
  // Trim spaces and dots
  clean = clean.trim().replace(/^\.+/, '');
  // Limit length to 120 chars
  if (clean.length > 120) {
    const extIndex = clean.lastIndexOf('.');
    if (extIndex > -1 && clean.length - extIndex <= 10) {
      const ext = clean.substring(extIndex);
      clean = clean.substring(0, 120 - ext.length) + ext;
    } else {
      clean = clean.substring(0, 120);
    }
  }
  return clean || 'dosya';
}

export function sanitizeFolderName(name: string): string {
  if (!name) return 'Yeni Klasör';
  let clean = name.replace(/\0/g, '').replace(/(\.\.[\/\\])+/g, '');
  clean = clean.split(/[/\\]/).pop() || 'Yeni Klasör';
  clean = clean.replace(/[^a-zA-Z0-9._\- üğışçöÜĞİŞÇÖ]/g, '_');
  clean = clean.trim();
  if (clean.length > 80) {
    clean = clean.substring(0, 80);
  }
  return clean || 'Yeni Klasör';
}
