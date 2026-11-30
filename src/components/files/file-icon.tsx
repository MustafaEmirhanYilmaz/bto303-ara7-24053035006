import React from 'react';
import {
  Folder,
  FileImage,
  FileText,
  File,
} from 'lucide-react';

interface FileIconProps {
  mimeType?: string;
  fileName?: string;
  isFolder?: boolean;
  className?: string;
}

export function FileIcon({ mimeType, fileName, isFolder, className = 'w-8 h-8' }: FileIconProps) {
  if (isFolder) {
    return <Folder className={`${className} text-amber-500 fill-amber-100`} />;
  }

  const name = fileName?.toLowerCase() || '';
  const mime = mimeType?.toLowerCase() || '';

  if (
    mime.includes('image') ||
    name.endsWith('.jpg') ||
    name.endsWith('.jpeg') ||
    name.endsWith('.png') ||
    name.endsWith('.webp')
  ) {
    return <FileImage className={`${className} text-emerald-600 fill-emerald-50`} />;
  }

  if (mime.includes('pdf') || name.endsWith('.pdf')) {
    return <FileText className={`${className} text-rose-600 fill-rose-50`} />;
  }

  return <File className={`${className} text-indigo-600 fill-indigo-50`} />;
}
