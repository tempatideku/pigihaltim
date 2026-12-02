# Blueprint Spesifikasi Produk & Master Context: Aplikasi PIGI HALTIM

---

## ZONA ATAS: SPESIFIKASI KEBUTUHAN PRODUK (BLUEPRINT AWAL)

### 1. Nama Projek & Problem Statement
- **Nama Aplikasi:** **PIGI HALTIM** (*Aplikasi Transportasi Digital Kabupaten Halmahera Timur*)
- **Latar Belakang & Masalah yang Diselesaikan:**
  Wilayah Kabupaten Halmahera Timur membutuhkan sistem transportasi digital terpadu yang fleksibel mengatur batas cakupan wilayah operasional (seperti zona Maba, Buli, Wasile, Subaim, dan perluasan kecamatan lain), jenis layanan (Ojek Motor, Mobil Reguler, Mobil Kapasitas Besar), serta validasi ketat jumlah penumpang dewasa terhadap kapasitas kendaraan—yang seluruhnya berjalan stabil, gratis dari ketergantungan biaya API peta/server berbayar, dan dapat dikelola penuh melalui ekosistem **Google Apps Script + Google Sheets + Google Drive**.

---

### 2. Peran Pengguna & Hak Akses
1. **Penumpang (`PENUMPANG`):** Registrasi/login nomor HP + OTP, menentukan titik jemput/tujuan pada peta, memilih layanan & jumlah penumpang dewasa, memesan, melacak driver, chat/telepon, bayar (Tunai/QRIS/Gateway), memberi rating/ulasan/tip, berbagi trip, SOS darurat, dan mengajukan pengaduan.
2. **Driver (`DRIVER`):** Mendaftar online (unggah foto profil, KTP, SIM, STNK, data & foto kendaraan), memantau status verifikasi administrasi & jadwal/hasil pemeriksaan fisik kendaraan, toggle Online/Offline, menerima/menolak order dengan batas waktu respons, navigasi & pembaruan tahap trip, chat/telepon, memantau pendapatan (kotor, komisi, bersih), saldo kredit, mengajukan pencairan saldo, melihat bonus/target, dan melaporkan kendala/pengaduan.
3. **Admin Pusat Layanan (Multi-Role RBAC):**
   - `SUPER_ADMIN`: Akses penuh seluruh sistem, manajemen akun & role admin, pengaturan umum, keamanan, backup data, audit log.
   - `ADMIN_OPERASIONAL`: Manajemen wilayah/polygon/zona, manajemen layanan & kendaraan, tarif & komisi, manajemen pesanan (manual assign/pengalihan/batal), banner & promo.
   - `ADMIN_DRIVER`: Verifikasi dokumen (KTP, SIM, STNK), persetujuan administrasi, penjadwalan & checklist pemeriksaan fisik kendaraan, aktivasi/penangguhan/pemblokiran driver.
   - `ADMIN_CS`: Pusat bantuan, penanganan pengaduan penumpang/driver, unggah bukti penanganan, eskalasi, manajemen penumpang.
   - `ADMIN_KEUANGAN`: Monitoring transaksi, pembayaran QRIS/Gateway, saldo & persetujuan pencairan saldo driver, refund, rekonsiliasi, ekspor laporan Excel (CSV/XLSX) & PDF.
   - `ADMIN_MONITORING`: Peta monitoring operasional real-time, pelacakan driver & perjalanan aktif, statistik & grafik analitik.
   - `SUPERVISOR`: Akses lihat seluruh statistik, laporan, audit log, dan eskalasi pengaduan lintas divisi.

---

### 3. Arsitektur & Lingkungan Kerja
- **Platform Hosting & Backend:** Google Apps Script Web App (`HtmlService`, `LockService`, `PropertiesService`, `DriveApp`, `SpreadsheetApp`, `MailApp`).
- **Arsitektur Kode (Modular Terstruktur):**
  Pemisahan modul backend dan antarmuka agar ringan, terstruktur, dan bebas limit parser:
  - Backend (`.gs`):
    - `setup.gs`: Safe Migration idempoten, pembuatan tab sheet tanpa `_`, kolom baru di ujung kanan, folder Google Drive otomatis untuk dokumen/foto, serta data awal wilayah Halmahera Timur (Maba, Buli, Wasile, Subaim), layanan default, tarif awal, dan akun admin/demo.
    - `code.gs`: Entry point `doGet(e)`, router include template HTML (`include(filename)`), dispatcher API terpusat, sanitasi input, serta penguncian `LockService`.
    - `authService.gs`: Registrasi, Login Nomor HP, generator & verifikasi OTP (mode fleksibel: notifikasi sistem / Email / slot API WhatsApp Gateway di `PropertiesService`), manajemen sesi token, profil, keamanan akun, RBAC Admin.
    - `mapZoneService.gs`: Validasi titik polygon (Ray-Casting algorithm di backend) & radius zona Kabupaten Halmahera Timur, manajemen zona, aturan luar area, geocoding/pencarian alamat lokal + Nominatim fallback, perhitungan jarak/durasi (Haversine + faktor jalan / OSRM).
    - `orderService.gs`: Ketersediaan layanan & validasi kapasitas penumpang dewasa, perhitungan tarif & komisi di backend, generator kode unik `ORD-YYYYMMDD-XXX`, pencarian & pencocokan driver terdekat (online + layanan cocok + kapasitas cukup), `LockService` anti-double-accept, transisi status trip, chat, pembatalan, rating/ulasan/tip, berbagi trip, SOS darurat.
    - `driverService.gs`: Pendaftaran driver online, upload berkas ke Drive, dashboard status verifikasi & jadwal cek fisik, toggle online/offline, pembaruan lokasi GPS berkala, riwayat & statistik pendapatan driver.
    - `financeService.gs`: Transaksi `TRX-YYYYMMDD-XXX`, dompet kredit driver (potongan komisi otomatis saat bayar Tunai & kredit bersih saat non-tunai), pembayaran Tunai/QRIS Statis/slot Payment Gateway, pencairan saldo `PAY-YYYYMMDD-XXX`, refund, rekonsiliasi, ekspor CSV/Excel & data PDF.
    - `adminService.gs`: Statistik & data grafik dashboard, CRUD Penumpang/Driver/Pesanan/Layanan/Tarif/Promo/Banner/Pengaduan `CMP-YYYYMMDD-XXX`, verifikasi & checklist pemeriksaan fisik kendaraan, audit log `LOG-YYYYMMDD-XXX`, backup Spreadsheet otomatis ke Google Drive.
  - Frontend (`.html` via `HtmlService` modular include):
    - `index.html`: Shell utama responsif (Mobile-First untuk Penumpang & Driver seperti referensi gambar *rideo*, serta Layout Dashboard Responsif dengan Sidebar + Grid 2–3 kolom untuk Admin), memuat Leaflet.js & OpenStreetMap.
    - `css.html`: Desain Anti-AI bergaya hijau emerald (`#16A34A`) & putih bersih, kartu mengambang bersudut halus, micro-interactions, tabel responsif dengan fluid typography, ikon SVG vektor tajam.
    - `js_core.html`: Helper `google.script.run` Promise wrapper, Client-Side In-Memory Caching + tombol Refresh Data, manajemen sesi otomatis (`localStorage`), polling cerdas sinkronisasi status/lokasi/chat, komponen peta Leaflet & Toast/Modal SVG.
    - `js_passenger.html`: Seluruh alur & komponen Mode Penumpang.
    - `js_driver.html`: Seluruh alur & komponen Mode Driver.
    - `js_admin.html`: Seluruh alur & komponen Mode Admin Pusat Layanan.
- **Database:** Google Sheets (15 tab baku tanpa karakter `_`, pembacaan berbasis indeks array `COL`).
- **Penyimpanan Media:** Google Drive (folder terstruktur `PIGI_HALTIM_MEDIA` otomatis dibuat oleh `setup.gs`, menyimpan foto profil, KTP, SIM, STNK, foto kendaraan, foto hasil cek fisik, bukti QRIS, bukti pengaduan, dan hasil backup database).
- **Mesin Peta & Rute:** Leaflet.js + OpenStreetMap + OSRM Routing (100% gratis tanpa API key), dilengkapi opsi pengaturan Google Maps API Key di panel Admin jika sewaktu-waktu diaktifkan.

---

### 4. Alur Kerja Aplikasi
1. **Onboarding & Autentikasi:**
   - Buka Web App -> Layar Splash hijau bertekstur peta bertuliskan **PIGI HALTIM** -> Masuk ke layar Login Nomor HP (dengan opsi tab **Penumpang**, **Driver**, **Admin**, atau registrasi baru).
   - Input nomor HP -> Sistem generate OTP 6 digit -> Dikirim melalui Email/WhatsApp Gateway (jika token dikonfigurasi) atau tampil di notifikasi sistem untuk verifikasi instan -> Sesi login tersimpan otomatis.
2. **Alur Mode Penumpang:**
   - Beranda menampilkan peta posisi GPS (atau titik pusat zona aktif jika GPS ditolak/sandbox), posisi driver online di sekitar, tombol menu drawer, notifikasi, dan bar *"Mau pergi ke mana?"*.
   - Pilih Penjemputan (GPS/geser pin/pencarian alamat/Rumah/Kantor/Favorit/Riwayat) & Tujuan (+ opsional Titik Pemberhentian).
   - Backend memvalidasi apakah titik jemput & tujuan masuk dalam Polygon/Radius zona Halmahera Timur atau memicu aturan/notifikasi luar wilayah.
   - Penumpang mengatur **Jumlah Orang Dewasa (`-` / `+`)** -> Pilihan kendaraan menyesuaikan otomatis (mis. > 1 orang menyembunyikan/menonaktifkan Ojek Motor; > 4 orang mengarahkan ke Mobil Kapasitas Besar) dengan validasi kapasitas maksimum.
   - Tampil rute di peta, estimasi jarak & waktu, estimasi tarif & rincian biaya, input kode promo/voucher, pilihan metode bayar (Tunai / QRIS / Payment Gateway).
   - Klik **Pesan Sekarang** -> Backend membuat order `ORD-YYYYMMDD-XXX` -> Mencari driver terdekat yang cocok -> Driver menerima -> Pelacakan lokasi driver berkala di peta, Chat, Telepon (`tel:` / `wa.me`), Bagikan Info Perjalanan, Tombol Darurat/SOS, ubah tujuan / tambah pemberhentian (jika diaktifkan), atau Batalkan dengan alasan.
   - Perjalanan selesai -> Bukti bayar / upload bukti QRIS -> Beri Rating Bintang, Ulasan, & Tip -> Masuk ke Riwayat Perjalanan & Transaksi.
3. **Alur Mode Driver:**
   - Driver mendaftar online (isi identitas, alamat, data & kapasitas kendaraan, unggah foto profil, KTP, SIM, STNK, foto kendaraan) -> Pantau *Dashboard Status Pendaftaran* (Menunggu Verifikasi -> Perbaikan Dokumen jika ditolak -> Undangan & Lokasi Cek Fisik Kendaraan -> Lulus/Perbaiki/Cek Ulang -> Aktif).
   - Setelah aktif: Toggle Online/Offline -> Peta menampilkan posisi GPS & batas area operasional Halmahera Timur -> Pesanan baru muncul dengan countdown batas waktu respons & detail lengkap (jemput, tujuan, jumlah orang dewasa, kategori, estimasi jarak, waktu, pendapatan).
   - Klik Terima (dikunci `LockService` agar tidak diambil 2 driver) -> Navigasi ke Jemput -> Konfirmasi Tiba -> Konfirmasi Penumpang Dijemput -> Mulai Perjalanan -> Navigasi ke Tujuan -> Selesaikan Perjalanan.
   - Pantau Dashboard Pendapatan (Harian/Mingguan/Bulanan: kotor, komisi, bersih), Saldo Kredit Driver, Pengajuan Pencairan Saldo, Bonus/Insentif & Target, Rating dari penumpang, dan Pusat Bantuan/Pengaduan.
4. **Alur Mode Admin Pusat Layanan:**
   - Dashboard metrik 2–3 kolom + 4 grafik analitik + Peta Monitoring Operasional.
   - Kelola Penumpang, Driver (Verifikasi dokumen & Checklist Cek Fisik Kendaraan dengan foto), Pesanan (pantau peta, manual assign, alihkan driver, batalkan dengan alasan), Wilayah Operasional (gambar/edit polygon & radius Halmahera Timur, aturan luar area), Layanan & Kapasitas Penumpang, Tarif & Komisi, Keuangan (validasi QRIS, pencairan saldo, refund, rekonsiliasi, ekspor Excel/CSV & PDF), Customer Service/Pengaduan, serta Sistem (Multi-Role RBAC, Banner, Promo, Pengaturan Umum/Notifikasi/Keamanan, Backup Data, Audit Log).

---

### 5. Desain Basis Data (Google Sheets — Tanpa Karakter `_`)

Seluruh tab sheet wajib bernama PascalCase tanpa karakter underscore (`_`), dan seluruh pembacaan backend wajib menggunakan konstanta indeks array `COL` (0-based).

1. **`Users`**
   - Kolom: `UserId` (0), `Role` (1), `AdminSubRole` (2), `NamaLengkap` (3), `NomorHP` (4), `Email` (5), `PinHash` (6), `FotoProfilUrl` (7), `StatusAkun` (8), `SaldoDompet` (9), `AlamatRumahJson` (10), `AlamatKantorJson` (11), `LokasiFavoritJson` (12), `RiwayatCariJson` (13), `OtpCode` (14), `OtpExpiry` (15), `SessionToken` (16), `CreatedAt` (17), `UpdatedAt` (18)
   - Contoh: `USR-20261202-001 | PENUMPANG | - | Budi Santoso | 081234567890 | budi@mail.com | ... | https://drive... | AKTIF | 0 | {...} | {...} | [...] | [...] | 482910 | 2026-12-02T15:30:00Z | tok_...`

2. **`DriverProfiles`**
   - Kolom: `DriverId` (0), `UserId` (1), `AlamatLengkap` (2), `NikKtp` (3), `FotoKtpUrl` (4), `NomorSim` (5), `FotoSimUrl` (6), `NomorStnk` (7), `FotoStnkUrl` (8), `ServiceId` (9), `KategoriKendaraan` (10), `MerekTipe` (11), `TahunKendaraan` (12), `WarnaKendaraan` (13), `NomorPolisi` (14), `KapasitasDewasa` (15), `FotoKendaraanUrl` (16), `StatusPendaftaran` (17), `CatatanAdmin` (18), `JadwalCekFisik` (19), `LokasiCekFisik` (20), `ChecklistFisikJson` (21), `FotoHasilCekUrl` (22), `HasilCekFisik` (23), `StatusOnline` (24), `LatTerakhir` (25), `LngTerakhir` (26), `LastLocationAt` (27), `ZonaAktifId` (28), `RatingRata` (29), `TotalTrip` (30), `UpdatedAt` (31)

3. **`VehicleServices`**
   - Kolom: `ServiceId` (0), `KodeLayanan` (1), `NamaLayanan` (2), `KategoriKendaraan` (3), `KapasitasMaxDewasa` (4), `Persyaratan` (5), `IkonTipe` (6), `UrutanTampil` (7), `StatusTersedia` (8), `IzinkanTitipSinggah` (9), `UpdatedAt` (10)
   - Contoh: `SRV-001 | OJEK | Ojek Motor | Motor | 1 | SIM C aktif, helm standar | motor | 1 | AKTIF | TIDAK`

4. **`OperationalZones`**
   - Kolom: `ZonaId` (0), `NamaZona` (1), `Kabupaten` (2), `PusatLat` (3), `PusatLng` (4), `RadiusKm` (5), `PolygonJson` (6), `AturanLuarWilayah` (7), `PesanLuarWilayah` (8), `PengaliTarif` (9), `StatusAktif` (10), `UpdatedAt` (11)
   - Contoh: `ZON-001 | Maba & Kota Maba | Halmahera Timur | 0.7069 | 128.2886 | 25 | [[0.85,128.15],...] | IZINKAN_SURCHARGE | Area berada di luar zona utama, tarif penyesuaian berlaku | 1.0 | AKTIF`

5. **`TariffRules`**
   - Kolom: `TarifId` (0), `ServiceId` (1), `ZonaId` (2), `TarifDasar` (3), `TarifPerKm` (4), `TarifPerMenit` (5), `TarifMinimum` (6), `BiayaTambahan` (7), `TarifWaktuSibukPersen` (8), `KomisiAplikasiPersen` (9), `PersentaseDriver` (10), `TargetHarianDriver` (11), `BonusTarget` (12), `UpdatedAt` (13)

6. **`Orders`**
   - Kolom: `OrderId` (0), `PassengerId` (1), `DriverId` (2), `ServiceId` (3), `ZonaId` (4), `JumlahDewasa` (5), `PickupAlamat` (6), `PickupLat` (7), `PickupLng` (8), `TujuanAlamat` (9), `TujuanLat` (10), `TujuanLng` (11), `TitikSinggahJson` (12), `JarakKm` (13), `DurasiMenit` (14), `RincianBiayaJson` (15), `KodePromo` (16), `DiskonNominal` (17), `TotalTarif` (18), `KomisiNominal` (19), `PendapatanDriver` (20), `TipDriver` (21), `MetodeBayar` (22), `StatusBayar` (23), `BuktiBayarUrl` (24), `StatusOrder` (25), `AlasanBatal` (26), `DibatalkanOleh` (27), `Rating` (28), `Ulasan` (29), `ShareToken` (30), `SosStatus` (31), `OfferExpiresAt` (32), `CreatedAt` (33), `UpdatedAt` (34)

7. **`OrderLogs`**
   - Kolom: `LogId` (0), `OrderId` (1), `StatusSebelumnya` (2), `StatusBaru` (3), `OlehUserId` (4), `Catatan` (5), `Timestamp` (6)

8. **`OrderChats`**
   - Kolom: `ChatId` (0), `OrderId` (1), `SenderId` (2), `SenderRole` (3), `Pesan` (4), `Timestamp` (5)

9. **`Transactions`**
   - Kolom: `TrxId` (0), `UserId` (1), `OrderId` (2), `JenisTrx` (3), `Arah` (4), `Nominal` (5), `Metode` (6), `StatusRekonsiliasi` (7), `Keterangan` (8), `CreatedAt` (9)

10. **`PayoutRequests`**
    - Kolom: `PayoutId` (0), `DriverUserId` (1), `Nominal` (2), `BankAtauEwallet` (3), `NomorRekening` (4), `NamaPemilik` (5), `Status` (6), `CatatanAdmin` (7), `ProcessedBy` (8), `CreatedAt` (9), `ProcessedAt` (10)

11. **`Complaints`**
    - Kolom: `ComplaintId` (0), `PelaporId` (1), `PelaporRole` (2), `OrderId` (3), `Kategori` (4), `Judul` (5), `Deskripsi` (6), `BuktiUrl` (7), `PetugasId` (8), `Balasan` (9), `Status` (10), `EskalasiKe` (11), `RiwayatJson` (12), `CreatedAt` (13), `UpdatedAt` (14)

12. **`PromosAndBanners`**
    - Kolom: `ItemId` (0), `Tipe` (1), `Judul` (2), `KodeVoucher` (3), `DiskonPersen` (4), `DiskonMax` (5), `TargetRole` (6), `GambarUrl` (7), `Konten` (8), `BerlakuSampai` (9), `StatusAktif` (10), `CreatedAt` (11)

13. **`Notifications`**
    - Kolom: `NotifId` (0), `UserId` (1), `TargetRole` (2), `Judul` (3), `Pesan` (4), `Tipe` (5), `RefId` (6), `Dibaca` (7), `CreatedAt` (8)

14. **`AppSettings`**
    - Kolom: `Key` (0), `Value` (1), `Keterangan` (2), `UpdatedAt` (3)

15. **`AuditLogs`**
    - Kolom: `AuditId` (0), `ActorId` (1), `ActorRole` (2), `Modul` (3), `Aksi` (4), `Detail` (5), `CreatedAt` (6)

---

### 6. Aturan Validasi & Logika Khusus
1. **Penomoran Kode Unik Otomatis & Anti-Tabrakan (`LockService`):**
   - Format `PREFIX-YYYYMMDD-XXX`: `ORD-...`, `TRX-...`, `PAY-...`, `CMP-...`, `USR-...`, `DRV-...`, `LOG-...`.
   - Dihitung di backend dengan memindai nomor urut tertinggi (`MAX + 1`) pada tanggal berjalan, dilindungi `LockService.getScriptLock()` (`waitLock(10000)`).
2. **Pencegahan Double-Accept Order & Penguncian Tulis:**
   - Saat 2 driver menekan "Terima Pesanan" bersamaan, `LockService` mengantrekan proses. Driver pertama mengubah `StatusOrder` menjadi `DITERIMA`, driver kedua otomatis mendapat penolakan terkendali: *"Pesanan sudah diambil driver lain."*
3. **Validasi Wilayah di Backend (`mapZoneService.gs`):**
   - Titik Jemput & Titik Tujuan dicek terhadap polygon zona aktif (algoritma Ray-Casting) atau radius dari titik pusat.
   - Bila di luar wilayah, backend menerapkan aturan zona (`TOLAK` = blokir order; `IZINKAN_SURCHARGE` = izinkan dengan pemberitahuan & biaya tambahan otomatis; `IZINKAN` = izinkan).
4. **Validasi Kapasitas Penumpang Dewasa di Backend:**
   - Backend memvalidasi `JumlahDewasa >= 1` dan `JumlahDewasa <= Service.KapasitasMaxDewasa` serta saat driver ditugaskan/menerima, memastikan `DriverProfile.KapasitasDewasa >= JumlahDewasa`.
5. **Perhitungan Tarif, Komisi & Dompet Kredit Driver (Anti-Inkonsistensi):**
   - Tarif dihitung ulang 100% di backend berdasarkan jarak rute, estimasi durasi, tarif dasar, tarif/km, tarif/menit, tarif minimum, pengali zona, waktu sibuk, biaya tambahan, dan validasi voucher promo.
   - **Pembayaran Tunai:** Penumpang membayar penuh tunai ke driver; sistem otomatis memotong **Komisi Aplikasi** dari `SaldoDompet` driver (dan mencatat transaksi komisi), sehingga komisi aplikasi tetap tercatat & aman.
   - **Pembayaran QRIS / Payment Gateway:** Penumpang membayar ke kas aplikasi; setelah terverifikasi, `PendapatanDriver` (Tarif - Komisi + Tip) otomatis ditambahkan ke `SaldoDompet` driver untuk dicairkan via `PayoutRequests`.
6. **Search, Filter & Pagination Murni di Backend:**
   - Semua daftar tabel Admin dan riwayat Penumpang/Driver mendukung parameter `search`, `filter`, `limit`, `offset` di backend dan *Lazy Loading* di frontend.
7. **Keamanan & Sanitasi:**
   - Token/API Key eksternal (WhatsApp Gateway, Google Maps API Key, Payment Gateway Key) disimpan di `PropertiesService.getScriptProperties()` (tidak di-hardcode di kode sumber).
   - Semua input string disanitasi dari karakter berbahaya / formula injection spreadsheet (`=`, `+`, `-`, `@` di awal sel).

---

### 7. Rencana Antarmuka & Gaya Visual (Sesuai Gambar Referensi)
- **Estetika Visual:** Mengadaptasi desain *rideo* pada gambar referensi yang diunggah:
  - Palet **Hijau Emerald (`#16A34A` / `#15803D`)** dan **Putih Bersih (`#FFFFFF`)**, aksen slate lembut (`#F8FAFC`, `#0F172A`), sudut kartu melengkung (`16px–20px`), bayangan lembut, dan ikon SVG vektor tajam (tanpa emoticon berlebihan).
- **Layout Responsif Multi-Perangkat:**
  - **Mode Penumpang & Mode Driver:** Tampilan *Mobile-First* (di layar PC tampil elegan terpusat menyerupai bingkai ponsel modern maksimal `430px` atau full-width di HP): peta interaktif full-screen di belakang, header mengambang transparan/hijau, *bottom sheet* putih yang bisa ditarik/digulir untuk input lokasi, pilihan jumlah penumpang dewasa, daftar kartu kendaraan, info profil/kendaraan driver + tombol chat/telepon/bagikan/SOS, daftar alasan pembatalan, pilihan metode bayar, dan layar rating bintang.
  - **Mode Admin Pusat Layanan:** Layout Dashboard lebar di Laptop/PC (Sidebar navigasi di kiri, konten utama dengan kartu metrik Grid 2–3 kolom agar tidak bertumpuk vertikal, grafik analitik, peta monitoring & editor polygon, serta tabel responsif dengan *fluid typography*) yang tetap rapi saat dibuka di HP melalui tombol menu drawer.
- **Performa UI:** Menggunakan *Client-Side In-Memory Caching* per menu sehingga perpindahan tab/halaman terasa instan (0 detik) dilengkapi tombol kecil **Refresh Data**.

---

### 8. Kriteria Pengujian (Checklist Verifikasi)
1. `setupDatabase()` di `setup.gs` dapat dijalankan berulang kali tanpa menghapus data eksisting dan membuat 15 tab tanpa `_` beserta folder Drive.
2. Penumpang dapat registrasi/login Nomor HP + OTP, memilih lokasi di peta Halmahera Timur, mengubah jumlah penumpang dewasa (`-`/`+`) dan melihat opsi kendaraan menyesuaikan kapasitas secara otomatis.
3. Order di luar batas polygon/radius memicu aturan pemberitahuan/validasi wilayah dari backend.
4. Driver dapat mendaftar lengkap dengan upload dokumen, Admin memverifikasi & mengisi checklist pemeriksaan fisik kendaraan, lalu Driver dapat Online dan menerima order (2 driver klik bersamaan hanya 1 yang berhasil).
5. Pembayaran Tunai memotong komisi dari saldo driver secara akurat; pembayaran QRIS statis + upload bukti bayar menambah pendapatan bersih driver setelah konfirmasi; pencairan saldo & ekspor Excel/PDF berjalan normal.
6. Multi-Role Admin (Super Admin, Operasional, Driver, CS, Keuangan, Monitoring, Supervisor) membatasi akses menu sesuai hak aksesnya dan seluruh aksi penting tercatat di `AuditLogs`.

---

## ZONA BAWAH: MASTER CONTEXT & LOGIKA SISTEM TERKINI (LIVING CONTEXT)

### Status Arsitektur & Lingkungan Aktif
- **Status Projek:** Implementasi Lengkap (Fase 1 selesai: 8 berkas `.gs` + 6 berkas `.html` siap deploy di Google Apps Script).
- **Lingkungan Target:** Google Apps Script Web App (Modular `.gs` + `.html`), Google Sheets (Database 15 tab tanpa `_`), Google Drive (Media & Backup), Leaflet.js + OpenStreetMap/OSRM (Peta & Rute gratis tanpa API Key).
- **Target Viewport:** Responsif Keduanya (Mobile-first bergaya *rideo* hijau-putih untuk Penumpang & Driver; Dashboard Sidebar + Grid 2–3 kolom untuk Admin).

### Skema Kolom Database Terkini (Indeks Array `COL` 0-Based)
- Mengacu penuh pada Bagian 5 Zona Atas dan konstanta `COL` di [setup.gs](file:///c:/Users/tempa/.gemini/antigravity-ide/project/PIGI%20HALTIM/setup.gs) (`Users`, `DriverProfiles`, `VehicleServices`, `OperationalZones`, `TariffRules`, `Orders`, `OrderLogs`, `OrderChats`, `Transactions`, `PayoutRequests`, `Complaints`, `PromosAndBanners`, `Notifications`, `AppSettings`, `AuditLogs`), dengan penambahan kolom `KontakDaruratJson` (19) pada `Users`, `PengajuanUbahKendaraanJson` (32) pada `DriverProfiles`, serta `RatingPenumpangOlehDriver` (35) & `UlasanPenumpang` (36) pada `Orders`.

### Logika Bisnis & Formula Hitung Berlaku Saat Ini
- **ID Generator:** `PREFIX-YYYYMMDD-XXX` menggunakan `MAX + 1` di bawah `LockService`.
- **Format Nomor HP & Kontak (Plain Text `@`):** Seluruh penyimpanan `NomorHP` (`Users`) dan `CS_WHATSAPP` (`AppSettings`) dipaksa berformat teks `@` melalui `writeTextCell_()` agar awalan `0` (`08...`) tetap tersimpan utuh di Google Sheets, dan `sanitizePhone_()` menormalisasi nomor `8...` lama ke `08...`.
- **Auto-Versioning WebApp:** `repairPhoneColumnsAndSyncVersion_()` di [setup.gs](file:///c:/Users/tempa/.gemini/antigravity-ide/project/PIGI%20HALTIM/setup.gs) membandingkan `APP_CONSTANTS.APP_BUILD_SIGNATURE` dengan `ScriptProperties`; setiap kali signature berubah pada kode baru, `APP_VERSION` di `AppSettings` otomatis naik (`bumpSemverPatch_`) dan tampil bersama `COPYRIGHT_TEXT` (`Copyright © 2026`) di halaman login.
- **Tarif:** `Total = max(TarifMinimum, round((TarifDasar + (JarakKm * TarifPerKm) + (DurasiMenit * TarifPerMenit) + BiayaTambahan + (max(0, JumlahDewasa - 1) * BiayaPenumpangTambahan) + LuarArea) * (1 + JamSibuk%) * PengaliZona / 500) * 500) - DiskonPromo`.
- **Komisi:** `Komisi = round(TotalSetelahDiskon * KomisiAplikasiPersen / 100)`; `PendapatanDriver = TotalSetelahDiskon - Komisi + Tip`.
- **Validasi Wilayah:** Ray-Casting Point-in-Polygon (jika `PolygonJson` tersedia) atau jarak Haversine `<= RadiusKm`.
- **Mode Hybrid Vercel + GAS API Bridge:** `code.gs` menyediakan `doPost(e)` JSON API (request `text/plain` bebas preflight CORS) untuk diakses oleh frontend statis Vercel (`public/index.html` hasil build `build-vercel.js`), sementara `js_core.html` otomatis memilih `google.script.run` (saat di Apps Script) atau `fetch(PIGI_GAS_API_URL)` (saat di Vercel).

### Log Pembaruan Resmi
- `2026-12-02`: Inisialisasi `ZettBOT.md` dan penyusunan Blueprint Awal `prd.md` untuk aplikasi **PIGI HALTIM**.
- `2026-12-02`: Implementasi penuh seluruh modul backend (`setup.gs`, `code.gs`, `authService.gs`, `mapZoneService.gs`, `orderService.gs`, `driverService.gs`, `financeService.gs`, `adminService.gs`) dan frontend (`index.html`, `css.html`, `js_core.html`, `js_passenger.html`, `js_driver.html`, `js_admin.html`) beserta verifikasi sintaks.
- `2026-12-02 (Revisi 1)`: Normalisasi Nomor HP awalan `0` berformat Plain Text (`@`) di database & perbaikan data lama `8...` -> `08...`, pemasangan Logo resmi Kab. Halmahera Timur di atas `PIGI HALTIM`, pembaruan catatan login menjadi `Melayani Wilayah Kab. Halmahera Timur`, tampilan Versi otomatis + `Copyright © 2026`, serta tombol Bantuan / Kontak WhatsApp dinamis (`081270202911`) yang dapat diubah melalui menu Super Admin.
- `2026-12-02 (Revisi 2)`: Penambahan layanan kendaraan **Bajaj (Maks 2 penumpang dewasa)** (`SRV-004`, `TRF-004`) dan kolom `BiayaPenumpangTambahan` pada `TariffRules` agar harga tergantung jumlah penumpang (1 vs 2 orang); peningkatan Peta Monitoring Admin/Operator/Super Admin dengan status warna (`Online Standby`, `Penjemputan`, `Pengantaran`, `Offline`), legenda ikon dalam peta, dan tabel koordinat terakhir armada; serta pemasangan Logo Kab. Halmahera Timur di semua header menu Penumpang, Driver, dan Admin.
- `2026-12-02 (Revisi 3 - Vercel & GitHub)`: Penambahan `doPost(e)` JSON API di `code.gs`, dual-transport `apiCall` di `js_core.html`, script `build-vercel.js`, `package.json`, `vercel.json`, `.gitignore`, dan `README.md`, serta integrasi repository GitHub dan deployment produksi Vercel.
- `2026-12-02 (Revisi 4 - Filter Area 25km, Search Responsif, Tombol Kembali, & Peta Satelit)`: Pembatasan ketat daftar saran & hasil pencarian lokasi di bawah peta agar hanya menampilkan titik di dalam area/radius operasional aktif (misal `<= 25 km`, dengan pengurutan jarak terdekat & badge `jarakKm`), pencarian responsif 0 ms filter lokal + debounce 350 ms + proteksi race-condition + bounded Nominatim OSM, penambahan tombol navigasi `← Dashboard` di tahap pilih lokasi dan `← Kembali` + `Dashboard` di tahap pilih kendaraan/tarif, serta konversi seluruh peta (Penumpang, Driver, Shared Trip, Monitoring Admin, Editor Zona) ke mode **Satelit Hybrid** (Esri World Imagery + label jalan/tempat dengan switcher `Satelit` / `Peta Jalan`) dan lingkaran radius tipis menggantikan kotak zona hijau solid.
- `2026-12-02 (Revisi 5 - Kunci GPS Awal, Khusus Area Kota Maba <= 25 km Jalan, & Jalur Rute Jalan Langsung)`: Mengunci otomatis titik penjemputan driver pada koordinat GPS perangkat saat penumpang membuka aplikasi (input & pin `J` terkunci `readonly`/`draggable: false` + tombol `Kunci GPS Saya` bila izin belum diberikan), membatasi daftar tujuan & peta penumpang khusus wilayah **Kota Maba** dengan jarak tempuh jalan raya sebenarnya via OSRM Table API (`<= 25 km`, mengeluarkan area Buli/Bandara/Wasile/Maba Selatan meski garis lurus udaranya < 25 km), serta menampilkan jalur jalan raya (`fetchRoadRouteGeometry`) langsung begitu lokasi tujuan ditentukan di peta penumpang maupun dua segmen rute (jalur penjemputan biru putus-putus `Driver -> Jemput` & jalur pengantaran hijau `Jemput -> Tujuan`) di peta Penumpang & Driver.
- `2026-12-02 (Revisi 6 - Header Tetap Penumpang/Driver, GPS Terbaru Saat Masuk, & Geofence Radius Driver)`: Mengubah workspace peta Penumpang dan Driver menjadi fixed viewport (`100dvh`) dengan `.map-top-bar` sebagai Header persisten di atas `.map-body-stage` agar navigasi selalu terlihat; menambahkan `getLatestDevicePosition()` serta pemanggilan otomatis `detectDriverGps(false)` saat Driver masuk aplikasi; menambahkan validasi ketat `checkDriverCoverageRadius_()` pada backend `driverToggleOnline_`, `driverUpdateLocation_`, `driverPollIncomingOrders_`, serta `mapGetNearbyDrivers_` sehingga status Online hanya dapat diaktifkan di dalam radius zona operasional; serta mengunci viewport peta Driver ke `maxBounds` wilayah cakupan operasi dan menampilkan overlay `#drv-area-lock` yang menonaktifkan menu peta/area bila Driver berada di luar area.
