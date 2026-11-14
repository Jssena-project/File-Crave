# Alat Berkas (nama sementara): alat PDF dan Scan, gratis, di browser
Situs statis tanpa build dan tanpa server. File diproses di browser pengguna dan tidak diunggah. Pengecualian: alat AI (Ringkas, Terjemah) mengirim teks dokumen ke penyedia AI pilihan pengguna dengan kunci API milik pengguna.

## Menjalankan
Jalankan lewat server (jangan buka file langsung): `npx serve`, lalu buka alamatnya. Deploy: unggah folder ke GitHub lalu impor ke Vercel (Framework "Other", tanpa build, output `.`) atau Cloudflare Pages (tanpa build, output `/`). Vercel Hobby hanya untuk pemakaian nonkomersial. Setelah deploy, kamera memerlukan https.

## Ganti nama
Ubah `brand` di `js/config.js` (bagian tebal, bagian tipis) dan `name` di `manifest.webmanifest`.

## Isi (35 alat, semua berfungsi)
- Atur: Gabung, Pisah (ZIP), Hapus Halaman, Ambil Halaman, Susun Ulang, Scan ke PDF
- Optimalkan: Kompres (ringan / kuat / ke ukuran target dalam KB), Perbaiki (3 cara berurutan), OCR bahasa Indonesia (+PDF bisa dicari)
- Ubah ke PDF: JPG, Word (.docx), Excel/CSV, HTML
- Ubah dari PDF: JPG, Word (teks), PowerPoint (slide gambar), Excel (tabel sederhana), Markdown
- Gambar: Kompres Gambar ke ukuran target (KB), Ubah Ukuran, Ubah Format (JPG/PNG/WebP), Foto Pas (2x3, 3x4, 4x6) + lembar cetak A4/4R
- Edit: Putar, Nomor Halaman, Watermark, Potong, Edit PDF (teks, sorot, penutup), Formulir
- Keamanan: Buka Kunci, Lindungi (AES-256), Tanda Tangan (visual), Sensor permanen, Bandingkan (teks)
- Cerdas: Ringkas dan Terjemah (kunci AI milik pengguna; Groq gratis bisa dipanggil langsung dari browser)
- Scan: kamera atau galeri, deteksi sudut otomatis (kertas terang di latar lebih gelap) + potong manual, filter Dokumen/Abu-abu/Hitam-putih, multi-halaman, ekspor PDF/JPG, mode kartu KTP/KK 2 sisi dalam satu A4 dengan watermark
Tidak dibuat (tidak realistis gratis di browser): PowerPoint ke PDF dan PDF ke PDF/A.

## Alur terhubung
- Setelah satu alat selesai, muncul "Lanjutkan dengan hasil ini": klik alat berikutnya dan berkasnya langsung terisi, tanpa unduh dan unggah ulang.
- Di alat lain, tombol "Pakai" menawarkan berkas hasil terakhir bila jenisnya cocok.
- Beranda punya pintu file pintar: seret file apa pun, situs menyarankan alat yang cocok (kode di `js/flow.js`).
- Kompres ke ukuran target mencari kualitas terbaik di bawah batas KB (cocok untuk unggahan pendaftaran): PDF dicoba kompres ringan dulu (teks tetap), lalu mode gambar bertahap; gambar menurunkan skala dan kualitas bersama-sama. Logika di `js/logic/fit.js`.

## Batas yang jujur
- Kompres ke target untuk PDF yang butuh mode gambar membuat teks tidak bisa dipilih lagi. Target yang terlalu kecil bisa tidak tercapai; hasil terkecil tetap diberikan beserta pesannya.
- Word/Excel/HTML ke PDF: konversi dasar (judul, paragraf, daftar, tabel, gambar). Kolom, kotak teks, warna, rumus, grafik, dan CSS tidak ikut.
- PDF ke Word: hanya teks. PDF ke Excel: tabel rata kiri di PDF berbasis teks. PDF hasil scan perlu OCR dulu.
- Tanda Tangan adalah tanda tangan visual, bukan tanda tangan elektronik tersertifikasi. Edit PDF tidak mengubah teks asli.
- Kompres kuat dan Sensor mengubah halaman menjadi gambar (teks tidak bisa dipilih lagi).
- OCR: pertama kali memuat sekitar 4 MB mesin + 1 MB data bahasa (lalu tersimpan di cache); hasil tidak selalu sempurna. Maksimal 30 halaman per proses.
- Alat yang memutar halaman: Tanda Tangan dan Edit PDF menolak halaman yang diputar (normalkan dulu dengan Putar).
- Gemini lewat endpoint kompatibel-OpenAI dilaporkan bermasalah CORS dari browser; gunakan Groq atau penyedia lain yang mengizinkan panggilan browser.

## Struktur
`js/hub.js` beranda + router (daftar alat di `CATS`), `js/scan.js` + `js/logic/scan.js` Scan, `js/pdftools*.js` halaman alat, `js/logic/*.js` logika murni (pdf, pdf2, pdf3, engine, convert, ai), `js/vendor/` pustaka lokal: pdf-lib (MIT), pdf.js (Apache-2.0), fflate (MIT), qpdf WASM (Apache-2.0), Tesseract.js dan data bahasa (Apache-2.0/MIT), SheetJS (Apache-2.0), mammoth (BSD-2), pptxgenjs (MIT). `sw.js` + `manifest.webmanifest` = PWA; pustaka berat (OCR, qpdf, Excel, Word, PowerPoint) disimpan di cache saat pertama dipakai. Naikkan `V` di `sw.js` setiap rilis.

## Belum diuji di perangkat nyata
Kamera langsung, geser titik dengan sentuhan, menggambar tanda tangan dengan jari, pratinjau halaman, kecepatan di HP murah, dan tampilan visual. Logika semua alat sudah diuji otomatis (termasuk OCR, qpdf, dan ekspor).
