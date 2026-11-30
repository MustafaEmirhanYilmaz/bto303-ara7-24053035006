'use client';

import { Toaster } from 'sonner';

export function ToastProvider() {
  return (
    <Toaster
      position="top-right"
      toastOptions={{
        style: {
          borderRadius: '0.75rem',
          padding: '12px 16px',
          fontSize: '0.875rem',
        },
      }}
      richColors
      closeButton
    />
  );
}
