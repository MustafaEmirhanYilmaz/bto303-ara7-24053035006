import {
  validateMagicBytes,
  validateUploadedFile,
  MAX_FILE_SIZE_BYTES,
  TOTAL_QUOTA_BYTES,
} from '../src/lib/validation/file';
import { sanitizeFileName, sanitizeFolderName, formatBytes } from '../src/lib/utils/format';

let totalTests = 0;
let passedTests = 0;
let failedTests = 0;

function assert(condition: boolean, testName: string) {
  totalTests++;
  if (condition) {
    passedTests++;
    console.log(`  ✓ GEÇTİ: ${testName}`);
  } else {
    failedTests++;
    console.error(`  ✗ BAŞARISIZ: ${testName}`);
  }
}

async function runTestSuite() {
  console.log('🧪 Mini Drive - Otomatik Güvenlik ve Birim Testleri Başlatılıyor...\n');

  // =========================================================================
  // 1. GÜVENLİK & MAGIC BYTES TESTLERİ
  // =========================================================================
  console.log('📌 Test Grubu 1: Gerçek Dosya İmzası (Magic Bytes) ve Güvenlik Denetimleri');

  // PNG
  const validPng = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
  const pngCheck = validateMagicBytes(validPng);
  assert(pngCheck.valid && pngCheck.detectedMime === 'image/png', 'Geçerli PNG imzası doğru tespit edildi');

  // JPEG
  const validJpg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]);
  const jpgCheck = validateMagicBytes(validJpg);
  assert(jpgCheck.valid && jpgCheck.detectedMime === 'image/jpeg', 'Geçerli JPEG imzası doğru tespit edildi');

  // PDF
  const validPdf = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34, 0, 0, 0, 0]);
  const pdfCheck = validateMagicBytes(validPdf);
  assert(pdfCheck.valid && pdfCheck.detectedMime === 'application/pdf', 'Geçerli PDF imzası doğru tespit edildi');

  // WEBP
  // 'R' 'I' 'F' 'F' ... 'W' 'E' 'B' 'P'
  const validWebp = new Uint8Array([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50]);
  const webpCheck = validateMagicBytes(validWebp);
  assert(webpCheck.valid && webpCheck.detectedMime === 'image/webp', 'Geçerli WEBP imzası doğru tespit edildi');

  // SAHTE UZANTI / EXE DOSYASI (.exe dosyası .jpg yapılmış)
  // MZ header: 4D 5A
  const fakeExeAsJpg = new Uint8Array([0x4d, 0x5a, 0x90, 0x00, 0x03, 0x00, 0x00, 0x00, 0, 0, 0, 0]);
  const fakeCheck = validateMagicBytes(fakeExeAsJpg);
  assert(!fakeCheck.valid, 'Sahte uzantılı çalıştırılabilir (.exe) dosya başarıyla reddedildi');

  // validateUploadedFile ile tam kontrol
  const mockFakeFile = {
    name: 'guvensiz_program.jpg',
    size: 1024,
    arrayBuffer: async () => fakeExeAsJpg.buffer,
  };
  const uploadVal = await validateUploadedFile(mockFakeFile);
  assert(Boolean(!uploadVal.valid && uploadVal.error?.includes('Güvenlik uyarısı')), 'Sahte uzantılı dosya yükleme servisi tarafından engellendi');


  // =========================================================================
  // 2. DOSYA BOYUTU & KOTA SINIRLARI TESTLERİ
  // =========================================================================
  console.log('\n📌 Test Grubu 2: Dosya Boyutu ve Kota Sınırları');

  assert(MAX_FILE_SIZE_BYTES === 3 * 1024 * 1024, 'Maksimum dosya boyutu tam 3 MB olarak tanımlı');
  assert(TOTAL_QUOTA_BYTES === 20 * 1024 * 1024, 'Kullanıcı depolama kotası tam 20 MB olarak tanımlı');

  // 3 MB üzeri dosya reddi
  const oversizedFile = {
    name: 'buyuk_dosya.pdf',
    size: 3.5 * 1024 * 1024,
    arrayBuffer: async () => validPdf.buffer,
  };
  const sizeVal = await validateUploadedFile(oversizedFile);
  assert(Boolean(!sizeVal.valid && sizeVal.error?.includes('3 MB')), '3 MB üzerindeki dosya başarıyla reddedildi');

  // Boş dosya (0 byte) reddi
  const emptyFile = {
    name: 'bos_dosya.pdf',
    size: 0,
    arrayBuffer: async () => new Uint8Array(0).buffer,
  };
  const emptyVal = await validateUploadedFile(emptyFile);
  assert(Boolean(!emptyVal.valid && emptyVal.error?.includes('boş olamaz')), '0 baytlık boş dosya reddedildi');


  // =========================================================================
  // 3. DOSYA ADI TEMİZLEME & PATH TRAVERSAL GÜVENLİĞİ
  // =========================================================================
  console.log('\n📌 Test Grubu 3: Dosya Adı Temizleme ve Path Traversal Koruması');

  const maliciousPath1 = '../../../etc/passwd.jpg';
  const clean1 = sanitizeFileName(maliciousPath1);
  assert(!clean1.includes('..') && !clean1.includes('/') && clean1.endsWith('.jpg'), 'Path traversal (../../) girişimi tamamen temizlendi');

  const maliciousPath2 = '..\\..\\windows\\system32\\cmd.exe.png';
  const clean2 = sanitizeFileName(maliciousPath2);
  assert(!clean2.includes('..') && !clean2.includes('\\'), 'Ters eğik çizgi path traversal girişimi temizlendi');

  const nullByteName = 'deneme\0zararli.pdf';
  const clean3 = sanitizeFileName(nullByteName);
  assert(!clean3.includes('\0'), 'Null byte enjeksiyonu engellendi');

  const folderClean = sanitizeFolderName('   Ödevler/2024..\\Final   ');
  assert(!folderClean.includes('/') && !folderClean.includes('\\'), 'Klasör adı güvenli şekilde normalize edildi');


  // =========================================================================
  // 4. FORMAT VE KOTA BİÇİMLENDİRME TESTLERİ
  // =========================================================================
  console.log('\n📌 Test Grubu 4: Kota ve Boyut Biçimlendirme');

  assert(formatBytes(1024) === '1 KB', '1024 bayt 1 KB olarak biçimlendirildi');
  assert(formatBytes(4.2 * 1024 * 1024).includes('4,2 MB') || formatBytes(4.2 * 1024 * 1024).includes('4.2 MB'), '4.2 MB doğru gösterildi');
  assert(formatBytes(0) === '0 B', '0 bayt doğru gösterildi');


  // =========================================================================
  // SONUÇ RAPORU
  // =========================================================================
  console.log('\n' + '='.repeat(60));
  console.log(`📊 TEST SONUÇLARI: ${passedTests}/${totalTests} Test Başarılı (${failedTests} Hata)`);
  console.log('='.repeat(60) + '\n');

  if (failedTests > 0) {
    process.exit(1);
  }
}

runTestSuite().catch((err) => {
  console.error('Test hatası:', err);
  process.exit(1);
});
