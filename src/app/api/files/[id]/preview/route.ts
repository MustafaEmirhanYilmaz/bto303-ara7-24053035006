import { createClient } from '@/lib/supabase/server';
import { checkFileAccess } from '@/lib/permissions';
import { NextRequest, NextResponse } from 'next/server';

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id: fileId } = await context.params;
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

  // Create signed URL for secure preview (10 minutes)
  const { data: signed, error: signError } = await supabase.storage
    .from('mini-drive-files')
    .createSignedUrl(file.storage_path, 600);

  if (signError || !signed?.signedUrl) {
    return NextResponse.json({ error: 'Önizleme bağlantısı oluşturulamadı.' }, { status: 500 });
  }

  return NextResponse.redirect(signed.signedUrl);
}
