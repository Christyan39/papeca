<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Panduan Proyek Papeca

Panduan ini berlaku untuk seluruh repository Papeca. Gunakan sebagai konteks
produk, arsitektur, dan preferensi UX sebelum mengubah fitur. Baca juga
`README.md` untuk ringkasan aplikasi dan setup lokal.

## Tujuan bisnis dan produk

Papeca adalah aplikasi operasional untuk usaha makanan yang menyatukan POS,
pesanan, menu/resep, persediaan, pembelian, dan pembukuan dalam satu alur.
Tujuan produk adalah membantu pemilik dan staf menjalankan transaksi harian
dengan cepat, menjaga stok tetap akurat, dan memahami pemasukan serta
pengeluaran tanpa perlu memindahkan data antar sistem.

- Setiap usaha adalah tenant terpisah. Pemilik dapat mengelola usaha dan
  pengguna; manager mengelola operasional; cashier berfokus pada penjualan.
- Pesanan biasa mendukung data pelanggan dan pengiriman/pengambilan.
- Penjualan langsung adalah alur kasir yang ringkas: pilih menu, jumlah, dan
  selesaikan transaksi tanpa meminta nama atau nomor telepon pembeli.
- Penjualan, pembayaran, jurnal, dan pengurangan bahan resep harus konsisten.
- Menu/resep menghubungkan produk yang dijual ke bahan dan satuan stok.
- Pembelian mencatat biaya dan, bila bahan dilacak, menambah stok.
- Pembukuan menyediakan gambaran transaksi dan ringkasan periode untuk
  membantu pemilik memahami kinerja usaha.
- Pengalaman harus mudah dipahami staf usaha kecil, termasuk pengguna yang
  tidak terbiasa dengan software akuntansi.

## Preferensi UI/UX produk

Preferensi berikut disimpulkan dari arahan eksplisit pengguna selama
pengembangan. Perlakukan sebagai keputusan produk, bukan kesempatan untuk
mengganti arah desain secara sepihak.

- Antarmuka terasa bersih, ramah, praktis, dan profesional: dominan permukaan
  putih/terang, latar netral lembut, hijau sebagai warna aksi/identitas, dan
  aksen hangat seperlunya. Pertahankan palet serta token yang ada di
  `src/app/globals.css`.
- Prioritaskan keterbacaan dan hierarki yang jelas. Gunakan ruang yang cukup,
  ukuran kontrol konsisten, label yang eksplisit, dan komponen yang mudah
  dipindai; hindari dekorasi berlebihan, warna mencolok, atau kepadatan yang
  membuat alur operasional lambat.
- Dashboard dibagi berdasarkan tugas/halaman. Jangan mengembalikan semua menu
  dan submenu menjadi satu halaman panjang atau menyembunyikan form utama di
  dalam expandable/collapsible tanpa permintaan.
- Navigasi samping harus tetap dapat discroll saat daftar menu lebih tinggi
  daripada viewport. Pastikan layout tetap usable di layar kecil.
- Di setiap halaman daftar, tombol tambah berada di kanan atas. Filter dan
  pencarian tetap mudah ditemukan; aksi utama form berada di kanan bawah:
  submit dan batalkan.
- Daftar menggunakan pencarian minimal berdasarkan nama, filter, pagination,
  dan pemuatan data sisi server. Pertahankan query string saat mengubah filter
  atau halaman agar state tidak hilang.
- Form edit harus menampilkan data awal yang benar setelah dibuka dari daftar
  maupun setelah refresh.
- Dropdown pilihan tunggal mengikuti tampilan kontrol aplikasi yang seragam.
  Filter hanya boleh memilih opsi yang tersedia; jangan menampilkan opsi untuk
  membuat nilai baru pada filter.
- Opsi membuat kategori/bahan baru hanya muncul pada combobox form yang memang
  dimaksudkan mendukung pembuatan opsi tersebut.
- Halaman penjualan langsung menampilkan kategori sebagai tab; `All` berada di
  paling kiri dan menjadi default, kategori lainnya diurutkan alfabetis.
  Produk ditampilkan sebagai tile dengan gambar bila tersedia. Gambar menu
  menggunakan URL HTTP/HTTPS opsional, bukan upload file.
- Filter periode pembukuan harus memperbarui jurnal dan seluruh kartu ringkasan,
  bukan hanya tabel. Label metrik menyebut periode aktif.
- Date-range picker menampilkan dua kalender berdampingan dengan rentang yang
  terlihat jelas. Setelah tanggal pertama dipilih, tunggu tanggal kedua sebelum
  menerapkan filter/navigasi. Tanggal sama dua kali berarti rentang satu hari.
- Gunakan bahasa Indonesia untuk label UI dan format lokal, termasuk mata uang
  Rupiah dan format angka/satuan yang sudah digunakan.
- Berikan status/error/sukses yang terlihat. Jangan membuat aksi gagal tampak
  seolah berhasil atau menghilangkan umpan balik.

## Stack dan arsitektur

- Next.js 16 App Router, React 19, TypeScript, Prisma 5, dan MySQL.
- `src/app/dashboard/page.tsx` dan `src/app/dashboard/[...section]/page.tsx`
  merutekan halaman ke `src/app/dashboard/dashboard-content.tsx`.
- `src/components/dashboard.tsx` berisi UI dashboard, navigasi, form, daftar,
  filter, dan kontrol tanggal. `src/app/globals.css` berisi styling global.
- `src/app/actions.ts` berisi server actions; `prisma/schema.prisma` adalah
  sumber skema basis data.
- Komponen UI bersama berada di `src/components/ui/`; konversi satuan berada
  di `src/lib/units.ts`.
- `src/lib/auth.ts` mengatur autentikasi dan `src/lib/db.ts` menyediakan client
  Prisma. Gunakan implementasi/pola ini alih-alih membuat jalur akses data atau
  autentikasi paralel.
- Route dashboard yang dikenal:
  - `/dashboard` — ringkasan operasional.
  - `/dashboard/orders/create` — tambah pesanan dengan pelanggan.
  - `/dashboard/sales/create` — penjualan langsung tanpa identitas pembeli.
  - `/dashboard/orders/list` — daftar pesanan.
  - `/dashboard/menu/create`, `/dashboard/menu/list`.
  - `/dashboard/stock/create`, `/dashboard/stock/list`.
  - `/dashboard/purchases/create`, `/dashboard/purchases/list`.
  - `/dashboard/books` — jurnal dan ringkasan pembukuan.
  - `/dashboard/users` — manajemen pengguna usaha.

## Perilaku produk yang perlu dipertahankan

- Perubahan transaksi yang melibatkan beberapa entitas harus tetap atomik:
  order/line, pembayaran atau jurnal, dan perubahan stok resep.
- Pertahankan status pesanan, aturan role, pagination/filter, serta perilaku
  route yang sudah berjalan saat menambah fitur.
- Jangan mengubah semantik transaksi langsung menjadi pesanan dengan kewajiban
  pengiriman atau data pelanggan.
- Date/filter state yang berasal dari URL perlu validasi dan tetap sinkron
  dengan tampilan setelah navigasi/refresh.

## Keamanan dan data

- Semua data usaha wajib dibatasi oleh `tenantId` dari sesi autentikasi; jangan
  mempercayai tenant ID dari input browser.
- Server actions harus memvalidasi input (gunakan pola Zod yang sudah ada),
  memeriksa sesi, tenant, dan role yang diizinkan, serta mengembalikan error
  yang terlihat sesuai pola action yang sudah ada.
- Pertahankan transaksi basis data untuk operasi yang mengubah beberapa entitas
  (misalnya penjualan, jurnal, dan stok).
- Jangan mempercayai role, tenant, harga, total transaksi, atau identitas
  pengguna yang dikirim dari browser; hitung dan otorisasi ulang di server.
- Jangan menampilkan, menulis, atau menyimpan secret. Jangan menjalankan
  `npm run db:push` sebelum memastikan `DATABASE_URL` mengarah ke database lokal
  yang dimaksud; perintah itu mengubah skema database.

## Cara kerja perubahan

- Sebelum mengubah kode Next.js, baca dokumentasi versi terpasang di
  `node_modules/next/dist/docs/` sesuai topik; versi proyek dapat berbeda dari
  pola Next.js lama.
- Sebelum mengedit, periksa `git status` dan baca seluruh file terkait. Repo
  dapat memiliki perubahan yang belum di-commit; jangan membuang, menimpa, atau
  mengasumsikan perubahan tersebut milik sesi saat ini.
- Ikuti komponen, validasi, pola respons, dan gaya yang sudah digunakan. Ubah
  semua permukaan yang terkait (route, UI, server action, query, dan skema jika
  memang diperlukan); jangan menggandakan sumber logika.
- Buat perubahan sekecil mungkin namun lengkap. Jangan mengubah perilaku atau
  desain yang telah disetujui tanpa alasan produk dan validasi.
- Jika perubahan memengaruhi alur pengguna, uji interaksi sebenarnya di browser
  bila lingkungan tersedia, bukan hanya memeriksa tampilan atau tipe.
- Untuk memeriksa perubahan dari folder aplikasi:
  - `npm run lint`
  - `npx tsc --noEmit`
  - `git diff --check`
- Skrip `package.json` yang tersedia: `npm run dev`, `npm run build`,
  `npm run start`, `npm run lint`, dan `npm run db:push`. Tidak ada skrip test
  otomatis khusus saat panduan ini ditulis; jangan mengarang nama command test.

## Menjalankan lokal

- Ikuti instruksi `README.md` untuk `.env`, instalasi dependency, dan database.
- Jalankan `npm run dev` dari folder aplikasi. Jika pengguna menjalankan server
  di terminal terpisah, jangan hentikan atau mulai ulang server tanpa diminta;
  setelah perubahan UI, refresh halaman.
- Jangan menjalankan perintah yang mengubah database sebelum memastikan target
  database memang lokal dan aman digunakan.
