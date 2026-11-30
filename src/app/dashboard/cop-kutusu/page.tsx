import React from 'react';
import { listTrash } from '@/actions/trash';
import { TrashBrowser } from '@/components/dashboard/trash-browser';

export default async function TrashPage() {
  const trashData = await listTrash();

  return <TrashBrowser folders={trashData.folders} files={trashData.files} />;
}
