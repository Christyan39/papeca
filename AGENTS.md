<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Panduan Proyek Papeca POS

Panduan ini berlaku untuk seluruh repository Papeca POS. Gunakan sebagai konteks
produk, arsitektur, dan preferensi UX sebelum mengubah fitur. Baca juga
`README.md` untuk ringkasan aplikasi dan setup lokal.

## Tujuan bisnis dan produk

Papeca POS adalah aplikasi operasional untuk usaha makanan yang menyatukan POS,
pesanan, menu/resep, persediaan, pembelian, dan pembukuan dalam satu alur.
Tujuan produk adalah membantu pemilik dan staf menjalankan transaksi harian
dengan cepat, menjaga stok tetap akurat, dan memahami pemasukan serta
pengeluaran tanpa perlu memindahkan data antar sistem.

- Setiap usaha adalah tenant terpisah. Pemilik (Owner) dapat mengelola usaha,
  lisensi, dan pengguna; manager mengelola seluruh operasional (dapat mengakses
  semua menu kecuali menambah pengguna); cashier berfokus pada ringkasan dan
  penjualan.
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
  putih/terang dan latar netral lembut, dengan oranye bakar sebagai warna
  aksi/identitas serta kuning keemasan sebagai aksen; hijau tetap dipakai untuk
  status keberhasilan. Pertahankan palet serta token yang ada di
  `src/app/globals.css`.
- Logo acuan saat ini adalah versi Papeca Nyam di `public/papeca-hood.svg`;
  gunakan juga sebagai favicon dan pertahankan bentuk/aspek aset aslinya.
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
- Aksi yang mengosongkan atau menghapus pilihan memakai tombol berlatar putih
  dengan outline dan teks merah; aksi utama memakai oranye identitas.
- Daftar menggunakan pencarian minimal berdasarkan nama, filter, pagination,
  dan pemuatan data sisi server. Pertahankan query string saat mengubah filter
  atau halaman agar state tidak hilang.
- Filter daftar pesanan secara default hanya menampilkan status `RECEIVED`,
  `PAID`, dan `PREPARING`. Penjualan langsung berstatus selesai tampil jika
  status `COMPLETED` dipilih atau semua status ditampilkan.
- **Konfirmasi Pembatalan Pesanan:** Aksi pembatalan pesanan pada daftar
  pesanan (`OrderRows`) menggunakan **modal dialog interaktif**
  (`DialogPrimitive` dari `radix-ui`), menggantikan browser alert/confirm
  native (`window.confirm`). Modal menampilkan rincian nomor pesanan, nama
  pelanggan, item pesanan, serta total nominal transaksi dengan opsi tombol Batal
  (`button button-outline-red`) dan tombol konfirmasi "Ya, batalkan pesanan"
  (`button button-danger`).
- Form edit harus menampilkan data awal yang benar setelah dibuka dari daftar
  maupun setelah refresh.
- Nilai di dalam kontrol form pada semua halaman (input teks/angka, select,
  textarea, dan combobox) memakai bobot font normal. Label field dan tombol aksi
  tetap mengikuti hierarki tipografi yang telah ditetapkan.
- Dropdown pilihan tunggal (seperti field Peran, Satuan, Urutkan) mengikuti
  tampilan kontrol aplikasi yang seragam sesuai gambar referensi: Trigger
  berketinggian 44px dengan sudut membulat 11px, ikon chevrons di kanan, serta
  ring sorotan oranye lembut (`border-color: #d9895f; box-shadow: 0 0 0 3px #b83f1018`)
  saat dalam keadaan terbuka (open/focus). Panel opsi berpermukaan putih selebar
  field trigger (`w-[var(--radix-select-trigger-width)]`), sudut membulat 18px,
  padding 8px, dan bayangan halus `0 12px 30px #203b291c`. Opsi memiliki tinggi
  52px, radius 12px, padding horizontal 16px, bersih tanpa icon checklist, serta
  berlatar oranye lembut (`#fff0e3`) dengan teks oranye gelap (`#8c2908`) saat aktif atau
  disorot hover. Filter hanya boleh memilih opsi yang tersedia; jangan menampilkan
  opsi untuk membuat nilai baru pada filter.
- Opsi membuat kategori/bahan baru hanya muncul pada combobox form yang memang
  dimaksudkan mendukung pembuatan opsi tersebut.
- Pada form tambah bahan, nama bahan memakai combobox pencarian "pilih atau
  buat": memilih bahan yang sudah ada membuka data tersebut untuk diperbarui
  (tanpa membuat duplikat), sedangkan nama baru membuat bahan baru. Form edit
  bahan tetap menampilkan nama sebagai input biasa.
- Form tambah persediaan bahan (`/dashboard/stock/create`) mendukung penginputan
  dan penyimpanan banyak bahan sekaligus (multiple items) dalam satu transaksi
  atomik, dilengkapi tombol tambah baris dan hapus baris. Tombol "Batal" pada form
  bahan (tambah maupun edit) memakai tombol latar putih dengan outline merah
  (`button-outline-red`). Validasi mendeteksi nama duplikat sebelum submit dan di
  server action `saveIngredientAction`.
- **Semua tombol Batal/reset di seluruh form dashboard** menggunakan
  `className="button button-outline-red"` (bg putih, outline merah). Ini berlaku
  untuk form pesanan, menu, bahan (tambah & edit), dan pembelian. Jangan
  menggunakan `button-quiet` untuk tombol batal/reset.
- **Bug fix (2026-11-16):** Form "Ubah bahan" error "Invalid input: expected
  string, received null" diperbaiki dengan memprioritaskan state `ingredientUnit`
  (React state yang terjaga) di atas `form.get("unit")` dari FormData, karena
  `UnitSelect` adalah komponen Radix (bukan `<select>` native). Pola:
  `unit: ingredientUnit || String(form.get("unit") ?? "")`.
- Halaman manajemen pengguna (`/dashboard/users`) menampilkan kartu status tenant
  (Nama usaha, status akun aktif, tanggal terdaftar, dan masa berlaku) beserta
  peringatan status lisensi Lifetime (selamanya tanpa batas waktu). Form tambah
  pengguna ditampilkan dalam **modal dialog** (bukan inline panel) yang dibuka
  dengan tombol "+ Tambah pengguna" di panel "Tim bisnis". Modal menggunakan
  `DialogPrimitive` dari `radix-ui` dengan CSS kustom (`.modal-overlay`,
  `.modal-content`, `.modal-title`, `.modal-subtitle`) agar konsisten dengan
  sistem styling proyek. Tombol Batal di modal menutup dialog via
  `DialogPrimitive.Close`. Modal HANYA muncul untuk peran Owner. Manager dapat
  mengakses halaman ini untuk melihat status bisnis dan tim, tetapi tidak dapat
  menambah pengguna atau mengubah status aktif akun. Kasir hanya memiliki akses
  ke menu Ringkasan dan Penjualan.
- Halaman penjualan langsung menampilkan kategori sebagai tab; `All` berada di
  paling kiri dan menjadi default, kategori lainnya diurutkan alfabetis.
  Produk ditampilkan sebagai tile dengan gambar bila tersedia. Gambar menu
  menggunakan URL HTTP/HTTPS opsional, bukan upload file.
- Filter periode pembukuan harus memperbarui jurnal dan seluruh kartu ringkasan,
  bukan hanya tabel. Label metrik menyebut periode aktif.
- **Desain Kartu Ringkasan Metrik:** Kartu metrik ringkasan (4 kotak pada dashboard
  dan 3 kotak pada pembukuan) menggunakan struktur modern: header atas memuat ikon
  kecil dan label metrik di sisi kiri serta tombol aksi opsi `···` di sisi kanan;
  bagian isi memuat nilai angka utama yang besar dan tegas di sisi kiri serta badge
  tren persentase fix di sisi kanan kartu (`justify-content: space-between`, `margin-left: auto`, `flex-shrink: 0`,
  hijau dengan panah `↗` untuk pertumbuhan positif atau merah dengan panah `↘` untuk penurunan,
  disejajarkan tepat di tengah vertikal `align-items: center` agar proporsional); bagian bawah memuat keterangan detail yang halus.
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
- Konten dashboard dirender di sisi client dan memuat data melalui Server
  Action yang memvalidasi sesi, role, dan tenant; akses database tetap di server.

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
- Setiap entitas data yang diinsert (pesanan, menu, bahan, pembelian, pergerakan
  stok, jurnal pembukuan, dan akun pengguna) wajib mencatat relasi `createdById`
  dari ID aktor sesi autentikasi. Seluruh tabel daftar (pesanan, menu, bahan,
  pembelian, jurnal, dan pengguna) menampilkan kolom "Dibuat oleh".

## Cara kerja perubahan

- Sebelum mengubah kode Next.js, baca dokumentasi versi terpasang di
  `node_modules/next/dist/docs/` sesuai topik; versi proyek dapat berbeda dari
  pola Next.js lama.
- Selalu perbarui `AGENTS.md` pada setiap interaksi/prompt jika ada keputusan,
  perbaikan bug, konvensi baru, atau perubahan perilaku sistem agar konteks agen
  selalu sinkron.
- Komponen input/select khusus (seperti `UnitSelect`) yang berada di dalam form
  wajib menyertakan atribut `name` agar nilai terkirim dengan benar ke `FormData`
  dan tidak memicu error validasi null pada server action.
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
