# FileCrave: alat PDF, gambar, OCR, dan scan, gratis, di browser
Situs statis tanpa build dan tanpa server. File diproses di browser pengguna dan tidak diunggah. Pengecualian: alat AI (Ringkas, Terjemah) mengirim teks dokumen ke penyedia AI pilihan pengguna dengan kunci API milik pengguna.

## Menjalankan
Jalankan lewat server (jangan buka file langsung): `npx serve`, lalu buka alamatnya. Deploy: unggah folder ke GitHub lalu impor ke Vercel (Framework "Other", tanpa build, output `.`) atau Cloudflare Pages (tanpa build, output `/`). Vercel Hobby hanya untuk pemakaian nonkomersial. Setelah deploy, kamera memerlukan https.

## Ganti nama
Ubah `brand` di `js/config.js`, `name` di `manifest.webmanifest`, gambar di `icons/` (logo-full, logo-mark, ikon PWA), dan `<title>` di `index.html`.

## Isi (39 tools, semua berfungsi)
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

## Changelog
- **Stage 1-2:** FileCrave rebrand (logo, favicon, PWA icons), dark theme removed, new upload box, fixed duplicate `#pv` id that broke page previews.
- **Stage 3:** Home page tabs by file type (All, PDF, Word, Excel, Images, Scan, More formats, Security, AI Assistant).
- **Stage 4:** Whole interface translated to English. AI Assistant has a step-by-step API key guide and a "Test key" button. OCR now has a language choice (English, Indonesian, or both); `eng.traineddata.gz` was added to `js/vendor/tess/lang/`. "PDF to JPG" was renamed "PDF to Images" because it outputs PNG.
- **Stage 5 (conversion quality):**
  - `js/logic/engine.js` rewritten: text color, size and font family (sans, serif, mono), highlight, underline, alignment, shaded and merged table cells, picture sizes, page breaks, custom page size and margins.
  - `js/logic/chart.js` (new): draws Office charts from the cached values in the chart XML (column, bar, stacked, line, area, pie, doughnut, scatter, combo charts, secondary axis). Other chart types show a labelled placeholder.
  - `js/logic/docx.js` (new): Word to PDF keeps colors, sizes, alignment, highlights, table shading (direct and from table styles), page size, margins, pictures and charts.
  - `js/logic/xlsx.js` (new): Excel to PDF keeps cell colors, bold/italic, alignment, column widths, merged cells, charts and pictures (placed below each sheet table). CSV and old .xls still work as plain tables.
  - `js/logic/pdf2docx.js` (new): PDF to Word has three modes (Text and graphics, Text only, Pages as pictures). Fonts, sizes, bold, italic, colors and highlights are read from the page; tables become real Word tables with cell colors; charts and pictures are cut out as PNG; bullets are cleaned up.
  - Known limits: charts become pictures (not editable charts); Word may flow PDF text onto different pages; custom fonts are replaced by standard ones in PDF output; text boxes, shapes, columns, headers and footers are not converted from Word; multi-column PDF pages are read line by line.
- **Stage 6 (scanner):**
  - Page detection (`js/logic/scan.js`) now tries three methods (bright paper, color distance from the background, region enclosed by edges) and keeps the most rectangular result. On 22 synthetic photos (dark, white, gray, cream, wood and cluttered backgrounds; perspective up to about 11%) corners were found within 3% of the diagonal in 22 of 22 cases, against 7 of 12 for the old method. Real phone photos are not covered by this test.
  - Seven filters (Original, Magic color, Lighten, No shadow, Grayscale, Black and white, Sharpen) plus brightness and contrast sliders.
  - Crop editor with a magnifier while dragging corners.
  - Scan types (Document, ID card, Receipt, Whiteboard, Book page) that pick a sensible filter; ID card mode puts front and back on one A4 sheet.
  - Quick scan: auto-crop, filter and save every new photo in one go.
  - Live camera with page outline and auto-capture (captures once the page is steady, then waits for a new page).
  - Export: file name, A4 or photo size, searchable PDF (OCR in English, Indonesian or both), Share (where the browser supports it), JPG or ZIP, and text extraction.
  - "Save on this device" is opt-in and stores scans in IndexedDB in the user's own browser only; they can be reopened, downloaded as PDF or deleted at any time.
- **Stage 7 (new tools, now 39 in total):**
  - **Edit Image** (`js/tools7.js`): crop with a draggable box and aspect ratios, rotate, flip (the crop follows the image), save as JPG, PNG or WebP.
  - **QR Code**: text or link, Wi-Fi, email and phone codes drawn locally with the MIT-licensed `qrcode-generator` library (`js/vendor/qrcode.js`, UTF-8 add-on included). Download PNG or SVG. Tested by decoding the output with OpenCV, including accents and emoji.
  - **PDF Info and Metadata**: shows pages, size and dates; edits title, author, subject, keywords, creator and producer; removes all metadata including the XMP block.
  - **PDF Page Size**: resizes every page to A3, A4, A5, Letter or Legal with a margin, orientation choice and an optional shrink-only mode. Links and form fields are not kept, and rotated pages must be normalized first.
- **Stage 8 (ease of use):** `js/ux.js` adds, on every tool page that takes a file:
  - a 3-step bar (Choose file, Set options, Download) that follows progress and turns green when done;
  - drop a file anywhere on the page (with a drop overlay; a wrong file type gets a clear message);
  - a file summary under the picker: name, size, image dimensions, or first-page thumbnail and page count for PDFs;
  - plain-language errors for common failures (not a PDF, password protected, wrong Office type, out of memory, network, unreadable image or spreadsheet);
  - a spinner while working and the clicked button disabled until the job ends (no double runs);
  - a bottom navigation bar on phones (Tools, PDF, Convert, Images, Scan) with the active section marked;
  - the browser tab title now shows the current tool.
  A missed Indonesian option label in Compress PDF ("Sedang", "Tinggi") was translated.
- **Stage 9 (bug sweep and tests):**
  - **Service worker rewritten.** App files (HTML, CSS, JS) are fetched network-first so a new release is picked up when online, with the cache as the offline fallback; large libraries and icons are cache-first. A failed request no longer returns `index.html` for scripts, and error responses are no longer cached. The cache name and file lists live in `js/offline-list.js`, generated by `python3 tools/gen_offline_list.py fc-vN` (run it and bump the name on every release).
  - **Save for offline use:** a footer button caches the large libraries (OCR, Word, Excel, PowerPoint and qpdf engines; about 15 MB). Verified with the network switched off: merge, Word to PDF, Excel to PDF, PDF to PowerPoint, Protect PDF, OCR and QR all ran offline. An update banner appears when a new version is installed.
  - **Security:** file names and PDF text/metadata containing HTML (`"><img onerror=...>`, `<script>`) were pushed through all 39 tools, the scanner and the home upload box; nothing was injected or executed.
  - **Damaged files:** truncated, empty, junk and wrongly-named files were tried on 23 PDF tools (92 cases). No tool hung or threw an uncaught error; raw library messages are now translated into plain advice (empty file, damaged PDF, missing offline library).
  - **Heavy files:** a 300-page PDF (split into 300 files in 1 s), a 72 MB image-only PDF, and 8000 and 12000 px photos were handled; tools with memory limits (PDF to Images 30 pages, Reorder 60 pages, strong compress 150 pages) say so clearly. Edit Image tells the person when a photo is reduced to 6000 px.
  - Compress PDF now explains when a PDF is mostly images and Light mode cannot shrink it. Download links are cleaned up after use (no leaked object URLs). Keyboard focus outlines were added. The manifest has an id, categories and app shortcuts (Scan, Merge, Compress).
  - **Smoke test:** 31 end-to-end checks with the output files validated (page counts, encryption, text content, images and Office file structure) all pass.
