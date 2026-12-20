# Exhilaration X PPLG 3

[Panduan admin database](PANDUAN-ADMIN-DATABASE.md) mencakup pengelolaan akun, reset kata sandi, tabel, kas, dan pencadangan.

Aplikasi kelas SMK MARHAS MARGAHAYU tahun ajaran 2026/2027. Proyek React, TypeScript, Vite, React Router, TanStack Query dan Supabase. Formulir menggunakan React Hook Form, validasi Zod dan batasan PostgreSQL.

## Menjalankan aplikasi

Gunakan Node modern yang mendukung TypeScript bawaan untuk pengujian. Lingkungan ini memakai Node 26. Jalankan dari folder proyek.

```powershell
npm ci
npm run dev -- --host 127.0.0.1
npm test
npm run build
npm run preview
```

Konfigurasi lokal ada di `.env.local`. Variabel yang diperlukan tercantum di `.env.example`. Gunakan URL proyek dan publishable key. Jangan pernah menaruh kunci backend di variabel VITE. Hasil build ada di `dist/`. Vercel menggunakan `vercel.json` untuk rute SPA. Situs belum diterbitkan.

## Akun dan akses

1. Buka **Masuk**, gunakan NIS dan kata sandi awal. Fachri Fadillah adalah satu-satunya admin. Semua siswa, termasuk admin dan pengurus, wajib mengganti sandi sebelum membuka fitur lain. Masukkan sandi pribadi minimal 12 karakter, konfirmasikan, lalu pilih **Simpan dan lanjutkan**. Hapus salinan sandi awal setelah berhasil. Simpan di pengelola kata sandi.
2. Di **Akun → Kelola akun siswa**, pilih siswa yang identitasnya telah diverifikasi. Buat sandi awal unik minimal 12 karakter. Serahkan secara pribadi. Setelah reset oleh admin, siswa wajib mengganti sandi lagi. Status **Wajib ganti sandi** terlihat di daftar akun.
3. Dua bendahara memperoleh akses keuangan ketika akun mereka dibuat. Pengurus lain termasuk ketua mendapat akses editor. Admin bisa menonaktifkan peran dan mereset sandi siswa. Peran admin tidak dapat dialihkan lewat aplikasi.
4. Supabase Auth menggunakan alias internal NIS dengan domain khusus `.invalid`. Login tidak membutuhkan Gmail atau pengiriman email. Pendaftaran bebas dinonaktifkan lewat trigger. Edge Function `kelas-account` memeriksa token dengan Auth serta peran pemanggil di database sebelum menerbitkan undangan sekali pakai. Fungsi mengambil kredensial backend dari lingkungan Supabase.
5. Akun wali kelas belum dibuat karena tidak ada NIS guru di sumber. Akun admin sudah ada di Web-Kelas. Migration saja tidak memindahkan akun Auth saat menyalin database.

## Halaman publik

Pengunjung dapat membuka /anggota, mencari nama dan melihat foto serta jabatan. Pengaturan visibilitas direktori tetap berlaku. View v_public_members hanya mengirimkan slug, nama dan URL foto. NIS, kontak, informasi akun dan keuangan tidak disertakan.

Halaman /jadwal menampilkan jadwal pelajaran Senin–Sabtu tanpa login. View v_public_lessons membatasi akses tamu pada hari, waktu, mata pelajaran, guru dan ruang, serta nomor jam pelajaran. Hanya pengurus yang berwenang dapat mengubah jadwal setelah masuk.

Halaman /piket menampilkan jadwal Senin–Sabtu tanpa login. Seluruh isian nama petugas, kelompok, hari dan keterangan piket dapat dibaca pengunjung melalui v_public_pickets. Jangan masukkan data pribadi ke kolom ini. Pengurus mengelola jadwal setelah masuk. Siswa yang masuk dengan sandi sementara tetap wajib mengganti sandi terlebih dahulu.

## Alur kas

- Tentukan tarif, hari sekolah, tempo, bukti transfer dan batas verifikasi di **Kas Kelas → Pengaturan**. Ringkasan publik mati secara default. Hanya admin dapat mengaktifkannya.
- Tandai pengecualian di **Kalender**. Format impor sederhana satu baris per tanggal, misalnya `2027-01-01,Libur,Tahun baru`. Periksa hari efektif sebelum membuat periode.
- Di **Periode**, periksa tanggal awal, akhir dan jatuh tempo. Mode manual tersedia jika nominal khusus diperlukan. Periode tidak boleh bertumpang tindih. Kalender dan tarif disalin saat periode dibuat. Perubahan kalender tidak mengubah tagihan lama. Hitung ulang hanya untuk periode otomatis tanpa riwayat pembayaran.
- Di **Iuran** pilih satu siswa untuk cicilan atau beberapa untuk pelunasan. Tanggal bayar memakai WIB. Bukti JPG, PNG atau PDF maksimal 5 MB disimpan di bucket privat. Tautan bukti berlaku 60 detik.
- Pembatalan memerlukan alasan. Jangan mengubah pembayaran lewat Table Editor. Transaksi otomatis mengikuti perubahan pembayaran. Entri lain dicatat di **Buku kas**. Ambang persetujuan kedua berlaku pada transaksi manual.
- Rekap dan cetak tersedia di **Laporan**. Filter **Tunggakan** di **Iuran** untuk menyalin pengingat satu per satu. Tidak ada pesan otomatis.
- Rekonsiliasi saldo fisik, putuskan sisa tunggakan dan isi alasan di **Periode → Tutup buku**. Hanya admin dapat membuka kembali. **Riwayat** menampilkan sampai 100 perubahan terbaru sesuai filter dan hak akses.

## Data dan kebijakan

- `src/features/cash/api.ts` menangani pemanggilan RPC kas dan Storage. Uang dikirim sebagai string desimal, dihitung menggunakan bigint dan dijumlahkan di view. Satu kunci permintaan dipakai ulang saat mencoba kembali formulir yang sama.
- `supabase/migrations/` berisi 14 migration yang sudah diterapkan sesuai riwayat Web-Kelas. Jangan jalankan ulang pada proyek ini. Tabel dilindungi RLS. Implementasi berhak tinggi berada di skema internal. Akses kas anggota dibatasi oleh peran dan relasi akun dengan siswa. Buku kas anggota mengelompokkan iuran per tanggal dan periode.
- Data NIS dan asal sekolah berada pada seed privat yang diabaikan Git. Untuk membuatnya kembali di lingkungan tepercaya dengan PRD asli dan foto lengkap, jalankan `node scripts/seed.mjs`. Perintah ini juga menulis ulang seed identitas dan JSON lokal. Jangan menerbitkan PRD, daftar hadir, berkas kredensial atau seed privat.
- Nama Niswah dan Zaskia mengikuti ejaan masing-masing daftar siswa dan organisasi. Slug menghubungkan kedua sumber. Rayyatul Husnaa memakai inisial. Foto bawaan menggunakan aset statis di public/images. Foto pengganti memakai Storage. Berkas statis dapat diakses langsung bila alamatnya diketahui. Tinjau persetujuan publikasi foto sebelum deployment.
- Tabel class_posts menyimpan jadwal, piket, tugas, materi, galeri dan pengumuman. Lampiran materi privat memakai signed URL. Pesan saran hanya bisa dibaca admin. Saran anonim tidak menyimpan nama pada pesan. Pembatasan frekuensi memakai penanda sementara.

## Pengujian

`npm test` memeriksa perhitungan kalender dan format rupiah. `npm run build` menjalankan TypeScript strict dan produksi Vite. Alat QA berikut dipasang terpisah dari dependensi aplikasi di direktori sementara Windows. Untuk pengujian browser, jalankan Vite pada 127.0.0.1 port 5173 dan gunakan Chrome.

```powershell
$qa = Join-Path $env:TEMP 'kelas-qa-tools'
$pg = Join-Path $qa 'node_modules/@electric-sql/pglite/dist/index.js'
$browser = Join-Path $qa 'node_modules/playwright-core/index.mjs'
node tests/run-db.mjs $pg
node tests/browser.mjs $pg $browser
& "$qa/node_modules/.bin/oxlint.cmd" src scripts tests --deny-warnings
```

Kedua pengujian memakai PostgreSQL sementara dengan objek Auth dan Storage simulasi. Tes browser mencegat permintaan Supabase. Data uji tidak diunggah ke kelas. Tes mencakup pembatasan akun bersandi sementara, akses URL langsung, validasi konfirmasi, pembukaan akses setelah pergantian sandi dan penguncian kembali setelah reset. Status must_change_password ditetapkan oleh database melalui trigger Auth dan diperiksa oleh RLS serta fungsi pengelola akun. Pengujian mencakup 36 tagihan, status, pelunasan massal, cicilan, pembatalan, idempotensi, hak akses, persetujuan kedua, kalender, penutupan dan pembatasan saran.

Pengujian langsung dilakukan untuk login admin, logout, navigasi dan penolakan akses tamu. Chrome diperiksa pada lebar 360, 768 dan 1280 piksel. Safari, Firefox, Edge, unggahan nyata, siklus akun siswa nyata, performa jaringan 4G dan seluruh kombinasi peran masih perlu validasi sebelum rilis.

## Batasan versi ini

- Pemeriksaan kata sandi bocor di Supabase Auth belum aktif. Tinjau pengaturan Auth sebelum rilis.
- Admin mengelola akun berdasarkan daftar resmi. Penambahan siswa di luar daftar serta penggantian jabatan memerlukan perubahan data terkontrol.
- Pengumuman memakai teks biasa. Galeri mendukung label album per item, pratinjau, video dan penutupan dengan geser. Pengelolaan album terpisah, editor rich text dan kuitansi PDF khusus belum tersedia.
- Laporan tahunan mengikuti satu angkatan. Koreksi periode yang sudah dibayar tidak dilakukan otomatis. Kategori baru dapat ditambahkan tanpa menghapus riwayat.
- Gunakan proyek staging terpisah untuk uji unggahan dan transaksi riil sebelum penggunaan harian.




