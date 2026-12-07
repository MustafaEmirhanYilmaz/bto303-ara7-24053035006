import 'dotenv/config';
import { createClient } from '@supabase/supabase-js';

async function main() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey =
    process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseKey) {
    console.error('NEXT_PUBLIC_SUPABASE_URL ve Supabase anahtarı tanımlanmalıdır.');
    process.exit(1);
  }

  const supabase = createClient(supabaseUrl, supabaseKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const { data: meta } = await supabase
    .from('app_meta')
    .select('value')
    .eq('key', 'initial_tasks_seeded')
    .maybeSingle();

  if (meta?.value === true) {
    console.log('Başlangıç görevleri daha önce eklenmiş. Tekrar ekleme yapılmadı.');
    return;
  }

  const { count, error: countError } = await supabase
    .from('tasks')
    .select('id', { count: 'exact', head: true });

  if (countError) {
    console.error('Veritabanı okunamadı:', countError.message);
    process.exit(1);
  }

  if ((count ?? 0) > 0) {
    await supabase
      .from('app_meta')
      .upsert({ key: 'initial_tasks_seeded', value: true }, { onConflict: 'key' });
    console.log('Tabloda zaten görev bulunuyor. Seed durumu işaretlendi.');
    return;
  }

  const initialTasks = [
    { title: 'Ödevi bitir', done: false },
    { title: 'Kütüphaneden kitap al', done: true },
    { title: 'Sunumu hazırla', done: false },
  ];

  const { error: insertError } = await supabase.from('tasks').insert(initialTasks);
  if (insertError) {
    console.error('Başlangıç görevleri eklenemedi:', insertError.message);
    process.exit(1);
  }

  await supabase
    .from('app_meta')
    .upsert({ key: 'initial_tasks_seeded', value: true }, { onConflict: 'key' });

  console.log('3 başlangıç görevi başarıyla eklendi.');
}

main();
