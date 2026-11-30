import { createClient } from '@/lib/supabase/server';
import { checkFileAccess } from '@/lib/permissions';
import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth/session';
import {
  isLocalDbMode,
  localGetFile,
  localGetFileBuffer,
  localCheckFileAccess,
} from '@/lib/db/local-db';

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id: fileId } = await context.params;

  if (isLocalDbMode()) {
    const user = await getCurrentUser();
    const file = localGetFile(fileId);
    if (!file) {
      return NextResponse.json({ error: 'Dosya bulunamadı.' }, { status: 404 });
    }

    if (user) {
      const access = localCheckFileAccess(fileId, user.id, 'viewer');
      if (!access.allowed) {
        return NextResponse.json({ error: 'Dosyaya erişim yetkiniz yok.' }, { status: 403 });
      }
    }

    const buffer = localGetFileBuffer(file.storage_path);
    if (!buffer) {
      return NextResponse.json({ error: 'Dosya içeriği bulunamadı.' }, { status: 404 });
    }

    return new NextResponse(new Uint8Array(buffer), {
      headers: {
        'Content-Type': file.mime_type || 'application/octet-stream',
        'Content-Disposition': 'inline',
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
    .select('storage_path, name, mime_type')
    .eq('id', fileId)
    .single();

  if (!file) {
    return NextResponse.json({ error: 'Dosya bulunamadı.' }, { status: 404 });
  }

  const { data: signed, error: signError } = await supabase.storage
    .from('mini-drive-files')
    .createSignedUrl(file.storage_path, 600);

  if (signError || !signed?.signedUrl) {
    return NextResponse.json({ error: 'Önizleme bağlantısı oluşturulamadı.' }, { status: 500 });
  }

  return NextResponse.redirect(signed.signedUrl);
}
