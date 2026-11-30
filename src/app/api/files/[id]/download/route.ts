import { createClient } from '@/lib/supabase/server';
import { checkFileAccess } from '@/lib/permissions';
import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth/session';
import {
  isLocalDbMode,
  localGetFile,
  localGetFileBuffer,
  localCheckFileAccess,
  localLogActivity,
} from '@/lib/db/local-db';

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id: fileId } = await context.params;

  if (isLocalDbMode()) {
    const user = await getCurrentUser();
    // Allow if public share or authenticated
    const file = localGetFile(fileId);
    if (!file) {
      return NextResponse.json({ error: 'Dosya bulunamadı.' }, { status: 404 });
    }

    if (user) {
      const access = localCheckFileAccess(fileId, user.id, 'viewer');
      if (!access.allowed) {
        return NextResponse.json({ error: 'Dosyaya erişim yetkiniz yok.' }, { status: 403 });
      }
      localLogActivity(user.id, 'download_file', 'file', fileId, file.name);
    }

    const buffer = localGetFileBuffer(file.storage_path);
    if (!buffer) {
      return NextResponse.json({ error: 'Dosya içeriği bulunamadı.' }, { status: 404 });
    }

    const downloadName = encodeURIComponent(file.original_name || file.name);
    return new NextResponse(new Uint8Array(buffer), {
      headers: {
        'Content-Type': file.mime_type || 'application/octet-stream',
        'Content-Disposition': `attachment; filename*=UTF-8''${downloadName}`,
      },
    });
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Yetkisiz erişim. Giriş yapmalısınız.' }, { status: 401 });
  }

  const access = await checkFileAccess(supabase, fileId, user.id, 'viewer');
  if (!access.allowed) {
    return NextResponse.json({ error: access.error || 'Dosyaya erişim yetkiniz yok.' }, { status: 403 });
  }

  const { data: file } = await supabase
    .from('files')
    .select('storage_path, name, original_name, mime_type')
    .eq('id', fileId)
    .single();

  if (!file) {
    return NextResponse.json({ error: 'Dosya bulunamadı.' }, { status: 404 });
  }

  const downloadName = file.original_name || file.name;
  const { data: signed, error: signError } = await supabase.storage
    .from('mini-drive-files')
    .createSignedUrl(file.storage_path, 300, {
      download: downloadName,
    });

  if (signError || !signed?.signedUrl) {
    return NextResponse.json({ error: 'İndirme bağlantısı oluşturulamadı.' }, { status: 500 });
  }

  return NextResponse.redirect(signed.signedUrl);
}
