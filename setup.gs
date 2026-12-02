/**
 * ============================================================================
 * PIGI HALTIM - setup.gs
 * Safe Migration (Idempoten & Non-Destruktif), Pemetaan Kolom Indeks (COL),
 * Inisialisasi Folder Media Drive, dan Seeding Data Awal Kabupaten Halmahera Timur.
 * ============================================================================
 */

var APP_CONSTANTS = {
  APP_NAME: 'PIGI HALTIM',
  APP_BUILD_SIGNATURE: '20261202-rev2',
  DEFAULT_APP_VERSION: '1.0.2',
  COPYRIGHT_TEXT: 'Copyright © 2026',
  DRIVE_FOLDER_NAME: 'PIGI HALTIM MEDIA',
  BACKUP_FOLDER_NAME: 'PIGI HALTIM BACKUP',
  LOCK_WAIT_MS: 12000
};

// Nama Tab Sheet Baku (DILARANG menggunakan karakter underscore "_")
var SHEET_NAMES = {
  USERS: 'Users',
  DRIVER_PROFILES: 'DriverProfiles',
  VEHICLE_SERVICES: 'VehicleServices',
  OPERATIONAL_ZONES: 'OperationalZones',
  TARIFF_RULES: 'TariffRules',
  ORDERS: 'Orders',
  ORDER_LOGS: 'OrderLogs',
  ORDER_CHATS: 'OrderChats',
  TRANSACTIONS: 'Transactions',
  PAYOUT_REQUESTS: 'PayoutRequests',
  COMPLAINTS: 'Complaints',
  PROMOS_BANNERS: 'PromosAndBanners',
  NOTIFICATIONS: 'Notifications',
  APP_SETTINGS: 'AppSettings',
  AUDIT_LOGS: 'AuditLogs'
};

// Pemetaan Indeks Kolom 0-Based (Anti-Bug Perubahan Header Manual)
var COL = {
  USERS: {
    USER_ID: 0, ROLE: 1, ADMIN_SUB_ROLE: 2, NAMA_LENGKAP: 3, NOMOR_HP: 4,
    EMAIL: 5, PIN_HASH: 6, FOTO_PROFIL_URL: 7, STATUS_AKUN: 8, SALDO_DOMPET: 9,
    ALAMAT_RUMAH_JSON: 10, ALAMAT_KANTOR_JSON: 11, LOKASI_FAVORIT_JSON: 12,
    RIWAYAT_CARI_JSON: 13, OTP_CODE: 14, OTP_EXPIRY: 15, SESSION_TOKEN: 16,
    CREATED_AT: 17, UPDATED_AT: 18, KONTAK_DARURAT_JSON: 19
  },
  DRIVER_PROFILES: {
    DRIVER_ID: 0, USER_ID: 1, ALAMAT_LENGKAP: 2, NIK_KTP: 3, FOTO_KTP_URL: 4,
    NOMOR_SIM: 5, FOTO_SIM_URL: 6, NOMOR_STNK: 7, FOTO_STNK_URL: 8,
    SERVICE_ID: 9, KATEGORI_KENDARAAN: 10, MEREK_TIPE: 11, TAHUN_KENDARAAN: 12,
    WARNA_KENDARAAN: 13, NOMOR_POLISI: 14, KAPASITAS_DEWASA: 15, FOTO_KENDARAAN_URL: 16,
    STATUS_PENDAFTARAN: 17, CATATAN_ADMIN: 18, JADWAL_CEK_FISIK: 19, LOKASI_CEK_FISIK: 20,
    CHECKLIST_FISIK_JSON: 21, FOTO_HASIL_CEK_URL: 22, HASIL_CEK_FISIK: 23,
    STATUS_ONLINE: 24, LAT_TERAKHIR: 25, LNG_TERAKHIR: 26, LAST_LOCATION_AT: 27,
    ZONA_AKTIF_ID: 28, RATING_RATA: 29, TOTAL_TRIP: 30, UPDATED_AT: 31,
    PENGAJUAN_UBAH_KENDARAAN_JSON: 32
  },
  VEHICLE_SERVICES: {
    SERVICE_ID: 0, KODE_LAYANAN: 1, NAMA_LAYANAN: 2, KATEGORI_KENDARAAN: 3,
    KAPASITAS_MAX_DEWASA: 4, PERSYARATAN: 5, IKON_TIPE: 6, URUTAN_TAMPIL: 7,
    STATUS_TERSEDIA: 8, IZINKAN_TITIP_SINGGAH: 9, UPDATED_AT: 10
  },
  OPERATIONAL_ZONES: {
    ZONA_ID: 0, NAMA_ZONA: 1, KABUPATEN: 2, PUSAT_LAT: 3, PUSAT_LNG: 4,
    RADIUS_KM: 5, POLYGON_JSON: 6, ATURAN_LUAR_WILAYAH: 7, PESAN_LUAR_WILAYAH: 8,
    PENGALI_TARIF: 9, STATUS_AKTIF: 10, UPDATED_AT: 11
  },
  TARIFF_RULES: {
    TARIF_ID: 0, SERVICE_ID: 1, ZONA_ID: 2, TARIF_DASAR: 3, TARIF_PER_KM: 4,
    TARIF_PER_MENIT: 5, TARIF_MINIMUM: 6, BIAYA_TAMBAHAN: 7, TARIF_WAKTU_SIBUK_PERSEN: 8,
    KOMISI_APLIKASI_PERSEN: 9, PERSENTASE_DRIVER: 10, TARGET_HARIAN_DRIVER: 11,
    BONUS_TARGET: 12, UPDATED_AT: 13, BIAYA_PENUMPANG_TAMBAHAN: 14
  },
  ORDERS: {
    ORDER_ID: 0, PASSENGER_ID: 1, DRIVER_ID: 2, SERVICE_ID: 3, ZONA_ID: 4,
    JUMLAH_DEWASA: 5, PICKUP_ALAMAT: 6, PICKUP_LAT: 7, PICKUP_LNG: 8,
    TUJUAN_ALAMAT: 9, TUJUAN_LAT: 10, TUJUAN_LNG: 11, TITIK_SINGGAH_JSON: 12,
    JARAK_KM: 13, DURASI_MENIT: 14, RINCIAN_BIAYA_JSON: 15, KODE_PROMO: 16,
    DISKON_NOMINAL: 17, TOTAL_TARIF: 18, KOMISI_NOMINAL: 19, PENDAPATAN_DRIVER: 20,
    TIP_DRIVER: 21, METODE_BAYAR: 22, STATUS_BAYAR: 23, BUKTI_BAYAR_URL: 24,
    STATUS_ORDER: 25, ALASAN_BATAL: 26, DIBATALKAN_OLEH: 27, RATING: 28,
    ULASAN: 29, SHARE_TOKEN: 30, SOS_STATUS: 31, OFFER_EXPIRES_AT: 32,
    CREATED_AT: 33, UPDATED_AT: 34, RATING_PENUMPANG_OLEH_DRIVER: 35, ULASAN_PENUMPANG: 36
  },
  ORDER_LOGS: {
    LOG_ID: 0, ORDER_ID: 1, STATUS_SEBELUMNYA: 2, STATUS_BARU: 3,
    OLEH_USER_ID: 4, CATATAN: 5, TIMESTAMP: 6
  },
  ORDER_CHATS: {
    CHAT_ID: 0, ORDER_ID: 1, SENDER_ID: 2, SENDER_ROLE: 3, PESAN: 4, TIMESTAMP: 5
  },
  TRANSACTIONS: {
    TRX_ID: 0, USER_ID: 1, ORDER_ID: 2, JENIS_TRX: 3, ARAH: 4,
    NOMINAL: 5, METODE: 6, STATUS_REKONSILIASI: 7, KETERANGAN: 8, CREATED_AT: 9
  },
  PAYOUT_REQUESTS: {
    PAYOUT_ID: 0, DRIVER_USER_ID: 1, NOMINAL: 2, BANK_ATAU_EWALLET: 3,
    NOMOR_REKENING: 4, NAMA_PEMILIK: 5, STATUS: 6, CATATAN_ADMIN: 7,
    PROCESSED_BY: 8, CREATED_AT: 9, PROCESSED_AT: 10
  },
  COMPLAINTS: {
    COMPLAINT_ID: 0, PELAPOR_ID: 1, PELAPOR_ROLE: 2, ORDER_ID: 3, KATEGORI: 4,
    JUDUL: 5, DESKRIPSI: 6, BUKTI_URL: 7, PETUGAS_ID: 8, BALASAN: 9,
    STATUS: 10, ESKALASI_KE: 11, RIWAYAT_JSON: 12, CREATED_AT: 13, UPDATED_AT: 14
  },
  PROMOS_BANNERS: {
    ITEM_ID: 0, TIPE: 1, JUDUL: 2, KODE_VOUCHER: 3, DISKON_PERSEN: 4,
    DISKON_MAX: 5, TARGET_ROLE: 6, GAMBAR_URL: 7, KONTEN: 8,
    BERLAKU_SAMPAI: 9, STATUS_AKTIF: 10, CREATED_AT: 11
  },
  NOTIFICATIONS: {
    NOTIF_ID: 0, USER_ID: 1, TARGET_ROLE: 2, JUDUL: 3, PESAN: 4,
    TIPE: 5, REF_ID: 6, DIBACA: 7, CREATED_AT: 8
  },
  APP_SETTINGS: {
    KEY: 0, VALUE: 1, KETERANGAN: 2, UPDATED_AT: 3
  },
  AUDIT_LOGS: {
    AUDIT_ID: 0, ACTOR_ID: 1, ACTOR_ROLE: 2, MODUL: 3, AKSI: 4, DETAIL: 5, CREATED_AT: 6
  }
};

var SHEET_HEADERS = {};
SHEET_HEADERS[SHEET_NAMES.USERS] = [
  'UserId', 'Role', 'AdminSubRole', 'NamaLengkap', 'NomorHP', 'Email', 'PinHash',
  'FotoProfilUrl', 'StatusAkun', 'SaldoDompet', 'AlamatRumahJson', 'AlamatKantorJson',
  'LokasiFavoritJson', 'RiwayatCariJson', 'OtpCode', 'OtpExpiry', 'SessionToken',
  'CreatedAt', 'UpdatedAt', 'KontakDaruratJson'
];
SHEET_HEADERS[SHEET_NAMES.DRIVER_PROFILES] = [
  'DriverId', 'UserId', 'AlamatLengkap', 'NikKtp', 'FotoKtpUrl', 'NomorSim', 'FotoSimUrl',
  'NomorStnk', 'FotoStnkUrl', 'ServiceId', 'KategoriKendaraan', 'MerekTipe',
  'TahunKendaraan', 'WarnaKendaraan', 'NomorPolisi', 'KapasitasDewasa', 'FotoKendaraanUrl',
  'StatusPendaftaran', 'CatatanAdmin', 'JadwalCekFisik', 'LokasiCekFisik',
  'ChecklistFisikJson', 'FotoHasilCekUrl', 'HasilCekFisik', 'StatusOnline',
  'LatTerakhir', 'LngTerakhir', 'LastLocationAt', 'ZonaAktifId', 'RatingRata',
  'TotalTrip', 'UpdatedAt', 'PengajuanUbahKendaraanJson'
];
SHEET_HEADERS[SHEET_NAMES.VEHICLE_SERVICES] = [
  'ServiceId', 'KodeLayanan', 'NamaLayanan', 'KategoriKendaraan', 'KapasitasMaxDewasa',
  'Persyaratan', 'IkonTipe', 'UrutanTampil', 'StatusTersedia', 'IzinkanTitipSinggah', 'UpdatedAt'
];
SHEET_HEADERS[SHEET_NAMES.OPERATIONAL_ZONES] = [
  'ZonaId', 'NamaZona', 'Kabupaten', 'PusatLat', 'PusatLng', 'RadiusKm', 'PolygonJson',
  'AturanLuarWilayah', 'PesanLuarWilayah', 'PengaliTarif', 'StatusAktif', 'UpdatedAt'
];
SHEET_HEADERS[SHEET_NAMES.TARIFF_RULES] = [
  'TarifId', 'ServiceId', 'ZonaId', 'TarifDasar', 'TarifPerKm', 'TarifPerMenit',
  'TarifMinimum', 'BiayaTambahan', 'TarifWaktuSibukPersen', 'KomisiAplikasiPersen',
  'PersentaseDriver', 'TargetHarianDriver', 'BonusTarget', 'UpdatedAt', 'BiayaPenumpangTambahan'
];
SHEET_HEADERS[SHEET_NAMES.ORDERS] = [
  'OrderId', 'PassengerId', 'DriverId', 'ServiceId', 'ZonaId', 'JumlahDewasa',
  'PickupAlamat', 'PickupLat', 'PickupLng', 'TujuanAlamat', 'TujuanLat', 'TujuanLng',
  'TitikSinggahJson', 'JarakKm', 'DurasiMenit', 'RincianBiayaJson', 'KodePromo',
  'DiskonNominal', 'TotalTarif', 'KomisiNominal', 'PendapatanDriver', 'TipDriver',
  'MetodeBayar', 'StatusBayar', 'BuktiBayarUrl', 'StatusOrder', 'AlasanBatal',
  'DibatalkanOleh', 'Rating', 'Ulasan', 'ShareToken', 'SosStatus', 'OfferExpiresAt',
  'CreatedAt', 'UpdatedAt', 'RatingPenumpangOlehDriver', 'UlasanPenumpang'
];
SHEET_HEADERS[SHEET_NAMES.ORDER_LOGS] = [
  'LogId', 'OrderId', 'StatusSebelumnya', 'StatusBaru', 'OlehUserId', 'Catatan', 'Timestamp'
];
SHEET_HEADERS[SHEET_NAMES.ORDER_CHATS] = [
  'ChatId', 'OrderId', 'SenderId', 'SenderRole', 'Pesan', 'Timestamp'
];
SHEET_HEADERS[SHEET_NAMES.TRANSACTIONS] = [
  'TrxId', 'UserId', 'OrderId', 'JenisTrx', 'Arah', 'Nominal', 'Metode',
  'StatusRekonsiliasi', 'Keterangan', 'CreatedAt'
];
SHEET_HEADERS[SHEET_NAMES.PAYOUT_REQUESTS] = [
  'PayoutId', 'DriverUserId', 'Nominal', 'BankAtauEwallet', 'NomorRekening',
  'NamaPemilik', 'Status', 'CatatanAdmin', 'ProcessedBy', 'CreatedAt', 'ProcessedAt'
];
SHEET_HEADERS[SHEET_NAMES.COMPLAINTS] = [
  'ComplaintId', 'PelaporId', 'PelaporRole', 'OrderId', 'Kategori', 'Judul',
  'Deskripsi', 'BuktiUrl', 'PetugasId', 'Balasan', 'Status', 'EskalasiKe',
  'RiwayatJson', 'CreatedAt', 'UpdatedAt'
];
SHEET_HEADERS[SHEET_NAMES.PROMOS_BANNERS] = [
  'ItemId', 'Tipe', 'Judul', 'KodeVoucher', 'DiskonPersen', 'DiskonMax',
  'TargetRole', 'GambarUrl', 'Konten', 'BerlakuSampai', 'StatusAktif', 'CreatedAt'
];
SHEET_HEADERS[SHEET_NAMES.NOTIFICATIONS] = [
  'NotifId', 'UserId', 'TargetRole', 'Judul', 'Pesan', 'Tipe', 'RefId', 'Dibaca', 'CreatedAt'
];
SHEET_HEADERS[SHEET_NAMES.APP_SETTINGS] = [
  'Key', 'Value', 'Keterangan', 'UpdatedAt'
];
SHEET_HEADERS[SHEET_NAMES.AUDIT_LOGS] = [
  'AuditId', 'ActorId', 'ActorRole', 'Modul', 'Aksi', 'Detail', 'CreatedAt'
];

/**
 * Mengambil Spreadsheet utama (Container-Bound maupun Standalone).
 */
function getDb() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  if (ss) return ss;
  var props = PropertiesService.getScriptProperties();
  var ssId = props.getProperty('SPREADSHEET_ID');
  if (ssId) {
    try {
      return SpreadsheetApp.openById(ssId);
    } catch (err) {
      // Lanjut buat baru jika file sebelumnya dihapus
    }
  }
  ss = SpreadsheetApp.create('Database PIGI HALTIM');
  props.setProperty('SPREADSHEET_ID', ss.getId());
  return ss;
}

/**
 * Safe Migration Idempoten:
 * - Membuat tab baru jika belum ada
 * - Menambah kolom baru di posisi paling kanan tanpa menghapus/menimpa data
 * - Mengisi data awal HANYA jika tab benar-benar baru / kosong (<= 1 baris)
 */
function setupDatabase() {
  var lock = LockService.getScriptLock();
  lock.waitLock(APP_CONSTANTS.LOCK_WAIT_MS);
  try {
    var ss = getDb();
    var newlyCreated = {};
    var keys = Object.keys(SHEET_NAMES);
    for (var i = 0; i < keys.length; i++) {
      var sheetName = SHEET_NAMES[keys[i]];
      var expectedHeaders = SHEET_HEADERS[sheetName];
      var sheet = ss.getSheetByName(sheetName);
      if (!sheet) {
        sheet = ss.insertSheet(sheetName);
        sheet.getRange(1, 1, 1, expectedHeaders.length).setValues([expectedHeaders]);
        sheet.getRange(1, 1, 1, expectedHeaders.length)
          .setFontWeight('bold')
          .setBackground('#15803D')
          .setFontColor('#FFFFFF');
        sheet.setFrozenRows(1);
        newlyCreated[sheetName] = true;
      } else {
        var lastCol = sheet.getLastColumn();
        if (lastCol === 0) {
          sheet.getRange(1, 1, 1, expectedHeaders.length).setValues([expectedHeaders]);
          sheet.getRange(1, 1, 1, expectedHeaders.length)
            .setFontWeight('bold')
            .setBackground('#15803D')
            .setFontColor('#FFFFFF');
          sheet.setFrozenRows(1);
        } else if (lastCol < expectedHeaders.length) {
          var missingHeaders = expectedHeaders.slice(lastCol);
          sheet.getRange(1, lastCol + 1, 1, missingHeaders.length).setValues([missingHeaders]);
          sheet.getRange(1, lastCol + 1, 1, missingHeaders.length)
            .setFontWeight('bold')
            .setBackground('#15803D')
            .setFontColor('#FFFFFF');
        }
        newlyCreated[sheetName] = (sheet.getLastRow() <= 1);
      }
    }

    // Hapus tab default Sheet1 jika masih kosong dan bukan bagian dari skema
    var defaultSheet = ss.getSheetByName('Sheet1');
    if (defaultSheet && ss.getSheets().length > 1 && defaultSheet.getLastRow() === 0) {
      ss.deleteSheet(defaultSheet);
    }

    // Pastikan folder media Google Drive tersedia
    ensureDriveFolder_(APP_CONSTANTS.DRIVE_FOLDER_NAME);
    ensureDriveFolder_(APP_CONSTANTS.BACKUP_FOLDER_NAME);

    // Seed data awal secara bersyarat (hanya jika sheet masih kosong)
    seedInitialData_(ss, newlyCreated);

    // Pastikan format kolom teks & normalisasi awalan 0 nomor HP serta auto-versi
    repairPhoneColumnsAndSyncVersion_(ss);

    return {
      ok: true,
      spreadsheetUrl: ss.getUrl(),
      spreadsheetId: ss.getId(),
      message: 'Safe migration PIGI HALTIM berhasil dijalankan.'
    };
  } finally {
    lock.releaseLock();
  }
}

function ensureDriveFolder_(folderName) {
  var folders = DriveApp.getFoldersByName(folderName);
  if (folders.hasNext()) return folders.next();
  return DriveApp.createFolder(folderName);
}

function seedInitialData_(ss, newlyCreated) {
  var now = new Date().toISOString();
  var todayCompact = Utilities.formatDate(new Date(), 'Asia/Jayapura', 'yyyyMMdd');

  // 1. VehicleServices
  var srvSheet = ss.getSheetByName(SHEET_NAMES.VEHICLE_SERVICES);
  if (newlyCreated[SHEET_NAMES.VEHICLE_SERVICES] || srvSheet.getLastRow() <= 1) {
    srvSheet.getRange(2, 1, 4, SHEET_HEADERS[SHEET_NAMES.VEHICLE_SERVICES].length).setValues([
      ['SRV-001', 'OJEK', 'Ojek Motor', 'Motor', 1, 'Motor sehat, helm standar SNI, SIM C aktif, STNK hidup', 'motor', 1, 'AKTIF', 'TIDAK', now],
      ['SRV-002', 'CAR_REG', 'Mobil Reguler', 'Mobil Kecil / MPV', 4, 'Mobil bersih AC dingin, tahun min 2014, SIM A aktif, STNK hidup', 'car', 2, 'AKTIF', 'YA', now],
      ['SRV-003', 'CAR_BIG', 'Mobil Kapasitas Besar', 'Minibus / SUV Besar', 7, 'Kapasitas min 6-7 kursi dewasa, AC merata, SIM A aktif, STNK hidup', 'van', 3, 'AKTIF', 'YA', now],
      ['SRV-004', 'BAJAJ', 'Bajaj (Maks 2 Orang)', 'Bajaj Roda 3', 2, 'Bajaj layak jalan, atap & kursi bersih, SIM aktif, STNK hidup', 'bajaj', 4, 'AKTIF', 'YA', now]
    ]);
  }

  // 2. OperationalZones (Kabupaten Halmahera Timur)
  var zonSheet = ss.getSheetByName(SHEET_NAMES.OPERATIONAL_ZONES);
  if (newlyCreated[SHEET_NAMES.OPERATIONAL_ZONES] || zonSheet.getLastRow() <= 1) {
    zonSheet.getRange(2, 1, 4, SHEET_HEADERS[SHEET_NAMES.OPERATIONAL_ZONES].length).setValues([
      [
        'ZON-001', 'Maba & Kota Maba', 'Halmahera Timur', 0.7069, 128.2886, 25,
        JSON.stringify([[0.85, 128.12], [0.85, 128.45], [0.58, 128.45], [0.58, 128.12]]),
        'IZINKAN_SURCHARGE', 'Perjalanan lintas/luar batas zona utama Maba dikenakan penyesuaian jarak.', 1.0, 'AKTIF', now
      ],
      [
        'ZON-002', 'Buli (Maba Tengah)', 'Halmahera Timur', 0.8753, 128.2869, 22,
        JSON.stringify([[0.99, 128.14], [0.99, 128.44], [0.76, 128.44], [0.76, 128.14]]),
        'IZINKAN_SURCHARGE', 'Perjalanan di luar area Buli dikenakan tarif penyesuaian.', 1.05, 'AKTIF', now
      ],
      [
        'ZON-003', 'Wasile & Subaim', 'Halmahera Timur', 1.1244, 128.1497, 28,
        JSON.stringify([[1.28, 127.98], [1.28, 128.34], [0.96, 128.34], [0.96, 127.98]]),
        'IZINKAN_SURCHARGE', 'Perjalanan di luar area Wasile/Subaim dikenakan penyesuaian.', 1.05, 'AKTIF', now
      ],
      [
        'ZON-004', 'Maba Selatan (Bicoli)', 'Halmahera Timur', 0.5067, 128.5675, 22,
        JSON.stringify([[0.64, 128.40], [0.64, 128.72], [0.38, 128.72], [0.38, 128.40]]),
        'TOLAK', 'Maaf, titik lokasi berada di luar jangkauan layanan zona Maba Selatan.', 1.1, 'AKTIF', now
      ]
    ]);
  }

  // 3. TariffRules
  var trfSheet = ss.getSheetByName(SHEET_NAMES.TARIFF_RULES);
  if (newlyCreated[SHEET_NAMES.TARIFF_RULES] || trfSheet.getLastRow() <= 1) {
    trfSheet.getRange(2, 1, 4, SHEET_HEADERS[SHEET_NAMES.TARIFF_RULES].length).setValues([
      ['TRF-001', 'SRV-001', 'ALL', 5000, 3000, 300, 10000, 0, 10, 15, 85, 150000, 25000, now, 0],
      ['TRF-002', 'SRV-002', 'ALL', 10000, 5500, 500, 20000, 2000, 15, 15, 85, 350000, 50000, now, 0],
      ['TRF-003', 'SRV-003', 'ALL', 15000, 7500, 700, 30000, 5000, 15, 15, 85, 500000, 75000, now, 0],
      ['TRF-004', 'SRV-004', 'ALL', 7000, 4000, 350, 12000, 0, 10, 15, 85, 200000, 30000, now, 5000]
    ]);
  }

  // 4. Users (Super Admin, Demo Penumpang, Demo Driver)
  var usrSheet = ss.getSheetByName(SHEET_NAMES.USERS);
  if (newlyCreated[SHEET_NAMES.USERS] || usrSheet.getLastRow() <= 1) {
    var defaultPinHash = hashString_('123456');
    var adminId = 'USR-' + todayCompact + '-001';
    var passId = 'USR-' + todayCompact + '-002';
    var drvUsrId = 'USR-' + todayCompact + '-003';
    usrSheet.getRange(2, COL.USERS.NOMOR_HP + 1, 3, 1).setNumberFormat('@');
    usrSheet.getRange(2, 1, 3, SHEET_HEADERS[SHEET_NAMES.USERS].length).setValues([
      [
        adminId, 'ADMIN', 'SUPER_ADMIN', 'Admin Utama Haltim', '081100000001', 'admin@pigihaltim.id',
        defaultPinHash, '', 'AKTIF', 0, '{}', '{}', '[]', '[]', '', '', '', now, now,
        JSON.stringify({ nama: 'Posko Dishub Haltim', hp: '081100000001' })
      ],
      [
        passId, 'PENUMPANG', '-', 'Budi Maba (Penumpang)', '081200000001', 'budi@pigihaltim.id',
        defaultPinHash, '', 'AKTIF', 0,
        JSON.stringify({ label: 'Rumah (Soagimalaha, Kota Maba)', lat: 0.7069, lng: 128.2886 }),
        JSON.stringify({ label: 'Kantor Bupati Halmahera Timur', lat: 0.7135, lng: 128.2942 }),
        JSON.stringify([
          { label: 'Pelabuhan Buli', lat: 0.8753, lng: 128.2869 },
          { label: 'Pasar Subaim', lat: 1.1244, lng: 128.1497 }
        ]),
        '[]', '', '', '', now, now,
        JSON.stringify({ nama: 'Keluarga Darurat', hp: '081299998888' })
      ],
      [
        drvUsrId, 'DRIVER', '-', 'Rahmat Buli (Driver)', '081300000001', 'rahmat@pigihaltim.id',
        defaultPinHash, '', 'AKTIF', 250000, '{}', '{}', '[]', '[]', '', '', '', now, now,
        JSON.stringify({ nama: 'Posko Driver Maba', hp: '081100000001' })
      ]
    ]);

    // 5. DriverProfiles untuk Driver Demo agar langsung siap uji online & terima order
    var drvSheet = ss.getSheetByName(SHEET_NAMES.DRIVER_PROFILES);
    if (newlyCreated[SHEET_NAMES.DRIVER_PROFILES] || drvSheet.getLastRow() <= 1) {
      drvSheet.getRange(2, 1, 1, SHEET_HEADERS[SHEET_NAMES.DRIVER_PROFILES].length).setValues([
        [
          'DRV-' + todayCompact + '-001', drvUsrId, 'Jl. Trans Halmahera, Maba', '8206010101900001', '',
          '900108120001', '', 'DG 1456 HT', '', 'SRV-002', 'Mobil Kecil / MPV',
          'Toyota Avanza', '2022', 'Putih Mutiara', 'DG 1456 HT', 4, '',
          'DISETUJUI', 'Dokumen & fisik kendaraan lengkap dan layak jalan.', now, 'Posko Kota Maba',
          JSON.stringify({ rem: true, lampu: true, ban: true, ac: true, surat: true }), '', 'LULUS',
          'ONLINE', 0.7082, 128.2901, now, 'ZON-001', 4.9, 12, now, ''
        ]
      ]);
    }
  }

  // 6. PromosAndBanners
  var prmSheet = ss.getSheetByName(SHEET_NAMES.PROMOS_BANNERS);
  if (newlyCreated[SHEET_NAMES.PROMOS_BANNERS] || prmSheet.getLastRow() <= 1) {
    prmSheet.getRange(2, 1, 2, SHEET_HEADERS[SHEET_NAMES.PROMOS_BANNERS].length).setValues([
      ['PRM-001', 'VOUCHER', 'Diskon Perdana PIGI HALTIM 20%', 'HALTIMHEMAT', 20, 15000, 'PENUMPANG', '', 'Potongan 20% hingga Rp 15.000 untuk perjalanan di wilayah Halmahera Timur.', '2027-12-31', 'AKTIF', now],
      ['BNR-001', 'BANNER', 'Selamat Datang di PIGI HALTIM', '', 0, 0, 'ALL', '', 'Transportasi digital aman & nyaman untuk wilayah Maba, Buli, Wasile, Subaim, dan sekitarnya.', '2027-12-31', 'AKTIF', now]
    ]);
  }

  // 7. AppSettings
  var setSheet = ss.getSheetByName(SHEET_NAMES.APP_SETTINGS);
  if (newlyCreated[SHEET_NAMES.APP_SETTINGS] || setSheet.getLastRow() <= 1) {
    setSheet.getRange(2, COL.APP_SETTINGS.VALUE + 1, 12, 1).setNumberFormat('@');
    setSheet.getRange(2, 1, 12, SHEET_HEADERS[SHEET_NAMES.APP_SETTINGS].length).setValues([
      ['APP_NAME', 'PIGI HALTIM', 'Nama resmi aplikasi', now],
      ['APP_VERSION', APP_CONSTANTS.DEFAULT_APP_VERSION, 'Versi aplikasi WebApp otomatis', now],
      ['COPYRIGHT_TEXT', APP_CONSTANTS.COPYRIGHT_TEXT, 'Teks copyright resmi di halaman login', now],
      ['EMERGENCY_PHONE', '110', 'Nomor telepon darurat pusat', now],
      ['CS_WHATSAPP', '081270202911', 'Nomor WhatsApp Bantuan & Kontak Pusat Layanan', now],
      ['DRIVER_OFFER_TIMEOUT_SEC', '45', 'Batas waktu respons pesanan baru driver (detik)', now],
      ['MIN_DRIVER_CREDIT', '-50000', 'Batas minimal saldo kredit driver agar tetap bisa menerima order tunai', now],
      ['QRIS_STATIC_URL', '', 'URL gambar QRIS statis resmi PIGI HALTIM', now],
      ['QRIS_MERCHANT_NAME', 'PIGI HALTIM OFFICIAL', 'Nama merchant pada tampilan QRIS', now],
      ['PAYMENT_GATEWAY_ENABLED', 'TIDAK', 'Status integrasi Payment Gateway otomatis (YA/TIDAK)', now],
      ['OTP_MODE', 'FLEKSIBEL', 'Mode pengiriman OTP (FLEKSIBEL / EMAIL / WA_GATEWAY)', now],
      ['ALLOW_DESTINATION_CHANGE', 'YA', 'Izinkan penumpang ubah tujuan selama perjalanan sebelum selesai', now]
    ]);
  }
}

/**
 * Memastikan kolom NomorHP & AppSettings Value berformat teks (@),
 * memperbaiki nomor 8... lama di sheet menjadi 08..., serta menaikkan versi otomatis.
 */
function repairPhoneColumnsAndSyncVersion_(ss) {
  var now = new Date().toISOString();
  var usrSheet = ss.getSheetByName(SHEET_NAMES.USERS);
  if (usrSheet) {
    var lastUsrRow = usrSheet.getLastRow();
    usrSheet.getRange(2, COL.USERS.NOMOR_HP + 1, Math.max(100, lastUsrRow), 1).setNumberFormat('@');
    if (lastUsrRow > 1) {
      var hpRange = usrSheet.getRange(2, COL.USERS.NOMOR_HP + 1, lastUsrRow - 1, 1);
      var hpVals = hpRange.getValues();
      var changed = false;
      for (var i = 0; i < hpVals.length; i++) {
        var raw = String(hpVals[i][0] || '').trim();
        if (raw) {
          var clean = sanitizePhone_(raw);
          if (raw !== clean || typeof hpVals[i][0] === 'number') {
            hpVals[i][0] = clean;
            changed = true;
          }
        }
      }
      if (changed) {
        hpRange.setNumberFormat('@');
        hpRange.setValues(hpVals);
      }
    }
  }

  var setSheet = ss.getSheetByName(SHEET_NAMES.APP_SETTINGS);
  if (setSheet) {
    var lastSetRow = setSheet.getLastRow();
    setSheet.getRange(2, COL.APP_SETTINGS.VALUE + 1, Math.max(50, lastSetRow), 1).setNumberFormat('@');
    var props = PropertiesService.getScriptProperties();
    var prevSig = props.getProperty('APP_BUILD_SIGNATURE') || '';
    var sigChanged = (prevSig !== APP_CONSTANTS.APP_BUILD_SIGNATURE);

    var keyRowMap = {};
    if (lastSetRow > 1) {
      var sVals = setSheet.getRange(2, 1, lastSetRow - 1, 2).getValues();
      for (var j = 0; j < sVals.length; j++) {
        keyRowMap[String(sVals[j][0])] = { rowNum: j + 2, val: String(sVals[j][1] || ''), rawVal: sVals[j][1] };
      }
    }

    // Pastikan CS_WHATSAPP berformat 08... & ganti default lama 628110000001 ke 081270202911
    if (!keyRowMap['CS_WHATSAPP']) {
      setSheet.appendRow(['CS_WHATSAPP', '081270202911', 'Nomor WhatsApp Bantuan & Kontak Pusat Layanan', now]);
      writeTextCell_(setSheet, setSheet.getLastRow(), COL.APP_SETTINGS.VALUE + 1, '081270202911');
    } else {
      var curWa = sanitizePhone_(keyRowMap['CS_WHATSAPP'].val);
      if (!curWa || curWa === '081100000001') curWa = '081270202911';
      if (keyRowMap['CS_WHATSAPP'].val !== curWa || typeof keyRowMap['CS_WHATSAPP'].rawVal === 'number') {
        writeTextCell_(setSheet, keyRowMap['CS_WHATSAPP'].rowNum, COL.APP_SETTINGS.VALUE + 1, curWa);
      }
    }

    if (!keyRowMap['COPYRIGHT_TEXT']) {
      setSheet.appendRow(['COPYRIGHT_TEXT', APP_CONSTANTS.COPYRIGHT_TEXT, 'Teks copyright resmi di halaman login', now]);
    }

    if (!keyRowMap['APP_VERSION']) {
      setSheet.appendRow(['APP_VERSION', APP_CONSTANTS.DEFAULT_APP_VERSION, 'Versi aplikasi WebApp otomatis', now]);
      props.setProperty('APP_BUILD_SIGNATURE', APP_CONSTANTS.APP_BUILD_SIGNATURE);
    } else if (sigChanged) {
      var bumped = bumpSemverPatch_(keyRowMap['APP_VERSION'].val || APP_CONSTANTS.DEFAULT_APP_VERSION);
      setSheet.getRange(keyRowMap['APP_VERSION'].rowNum, COL.APP_SETTINGS.VALUE + 1).setNumberFormat('@').setValue(bumped);
      setSheet.getRange(keyRowMap['APP_VERSION'].rowNum, COL.APP_SETTINGS.UPDATED_AT + 1).setValue(now);
      props.setProperty('APP_BUILD_SIGNATURE', APP_CONSTANTS.APP_BUILD_SIGNATURE);
    }
  }

  // Safe migration: pastikan kolom BiayaPenumpangTambahan & layanan Bajaj (SRV-004) tersedia di sheet lama
  var srvSh = ss.getSheetByName(SHEET_NAMES.VEHICLE_SERVICES);
  if (srvSh && srvSh.getLastRow() > 1) {
    var srvIds = srvSh.getRange(2, 1, srvSh.getLastRow() - 1, 1).getValues();
    var hasBajaj = false;
    for (var s = 0; s < srvIds.length; s++) {
      if (String(srvIds[s][0]) === 'SRV-004') { hasBajaj = true; break; }
    }
    if (!hasBajaj) {
      srvSh.appendRow(['SRV-004', 'BAJAJ', 'Bajaj (Maks 2 Orang)', 'Bajaj Roda 3', 2, 'Bajaj layak jalan, atap & kursi bersih, SIM aktif, STNK hidup', 'bajaj', 4, 'AKTIF', 'YA', now]);
    }
  }

  var trfSh = ss.getSheetByName(SHEET_NAMES.TARIFF_RULES);
  if (trfSh) {
    var expectedTrfCols = SHEET_HEADERS[SHEET_NAMES.TARIFF_RULES];
    if (trfSh.getLastColumn() < expectedTrfCols.length) {
      var missingTrf = expectedTrfCols.slice(trfSh.getLastColumn());
      trfSh.getRange(1, trfSh.getLastColumn() + 1, 1, missingTrf.length).setValues([missingTrf])
        .setFontWeight('bold').setBackground('#15803D').setFontColor('#FFFFFF');
    }
    if (trfSh.getLastRow() > 1) {
      var trfSrvIds = trfSh.getRange(2, 2, trfSh.getLastRow() - 1, 1).getValues();
      var hasBajajTarif = false;
      for (var t = 0; t < trfSrvIds.length; t++) {
        if (String(trfSrvIds[t][0]) === 'SRV-004') { hasBajajTarif = true; break; }
      }
      if (!hasBajajTarif) {
        trfSh.appendRow(['TRF-004', 'SRV-004', 'ALL', 7000, 4000, 350, 12000, 0, 10, 15, 85, 200000, 30000, now, 5000]);
      }
    }
  }
}

function bumpSemverPatch_(ver) {
  var parts = String(ver || '1.0.0').replace(/[^0-9.]/g, '').split('.');
  var maj = parseInt(parts[0] || '1', 10);
  var min = parseInt(parts[1] || '0', 10);
  var pat = parseInt(parts[2] || '0', 10) + 1;
  return maj + '.' + min + '.' + pat;
}

function hashString_(str) {
  var raw = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(str || ''), Utilities.Charset.UTF_8);
  var hex = '';
  for (var i = 0; i < raw.length; i++) {
    var b = (raw[i] + 256) % 256;
    hex += ('0' + b.toString(16)).slice(-2);
  }
  return hex;
}
