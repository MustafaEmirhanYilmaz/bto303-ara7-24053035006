export type ItemType = 'file' | 'folder';
export type SharePermission = 'viewer' | 'editor';

export interface Profile {
  id: string;
  full_name: string;
  email: string;
  created_at: string;
  updated_at: string;
}

export interface Folder {
  id: string;
  name: string;
  owner_id: string;
  parent_id: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
  is_starred: boolean;
  owner?: Profile;
  shares?: Share[];
}

export interface FileItem {
  id: string;
  name: string;
  original_name: string;
  mime_type: string;
  size: number;
  owner_id: string;
  folder_id: string | null;
  storage_path: string;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
  is_starred: boolean;
  owner?: Profile;
  shares?: Share[];
  preview_url?: string;
}

export interface Share {
  id: string;
  owner_id: string;
  shared_with_user_id: string;
  item_type: ItemType;
  item_id: string;
  permission: SharePermission;
  created_at: string;
  updated_at: string;
  owner?: Profile;
  shared_with?: Profile;
}

export interface ActivityLog {
  id: string;
  user_id: string;
  action: string;
  item_type: ItemType;
  item_id: string;
  item_name?: string;
  created_at: string;
}

export interface PublicLink {
  id: string;
  token: string;
  item_type: ItemType;
  item_id: string;
  owner_id: string;
  created_at: string;
  expires_at: string | null;
  is_active: boolean;
}

export interface StorageQuota {
  usedBytes: number;
  totalBytes: number; // 20 MB (20,971,520 bytes)
  usedFormatted: string;
  totalFormatted: string;
  percentage: number;
  remainingBytes: number;
  isFull: boolean;
}

export interface BreadcrumbItem {
  id: string | null; // null represents Root / Ana Klasör
  name: string;
}

export interface ActionResult<T = unknown> {
  success: boolean;
  message?: string;
  data?: T;
  error?: string;
}
