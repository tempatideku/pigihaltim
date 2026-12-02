/**
 * ============================================================================
 * PIGI HALTIM - driverService.gs
 * Registrasi Driver Online, Status Verifikasi & Cek Fisik Kendaraan,
 * Online/Offline, GPS Driver, Offer Pesanan dengan LockService, Tahap Trip,
 * Rating Penumpang, dan Pengajuan Perubahan Kendaraan.
 * ============================================================================
 */

function mapDriverRow_(r, rowNum) {
  return {
    rowNum: rowNum,
    driverId: String(r[COL.DRIVER_PROFILES.DRIVER_ID]),
    userId: String(r[COL.DRIVER_PROFILES.USER_ID]),
    alamatLengkap: String(r[COL.DRIVER_PROFILES.ALAMAT_LENGKAP] || ''),
    nikKtp: String(r[COL.DRIVER_PROFILES.NIK_KTP] || ''),
    fotoKtpUrl: String(r[COL.DRIVER_PROFILES.FOTO_KTP_URL] || ''),
    nomorSim: String(r[COL.DRIVER_PROFILES.NOMOR_SIM] || ''),
    fotoSimUrl: String(r[COL.DRIVER_PROFILES.FOTO_SIM_URL] || ''),
    nomorStnk: String(r[COL.DRIVER_PROFILES.NOMOR_STNK] || ''),
    fotoStnkUrl: String(r[COL.DRIVER_PROFILES.FOTO_STNK_URL] || ''),
    serviceId: String(r[COL.DRIVER_PROFILES.SERVICE_ID] || ''),
    kategoriKendaraan: String(r[COL.DRIVER_PROFILES.KATEGORI_KENDARAAN] || ''),
    merekTipe: String(r[COL.DRIVER_PROFILES.MEREK_TIPE] || ''),
    tahunKendaraan: String(r[COL.DRIVER_PROFILES.TAHUN_KENDARAAN] || ''),
    warnaKendaraan: String(r[COL.DRIVER_PROFILES.WARNA_KENDARAAN] || ''),
    nomorPolisi: String(r[COL.DRIVER_PROFILES.NOMOR_POLISI] || ''),
    kapasitasDewasa: Number(r[COL.DRIVER_PROFILES.KAPASITAS_DEWASA] || 1),
    fotoKendaraanUrl: String(r[COL.DRIVER_PROFILES.FOTO_KENDARAAN_URL] || ''),
    statusPendaftaran: String(r[COL.DRIVER_PROFILES.STATUS_PENDAFTARAN] || 'MENUNGGU_VERIFIKASI'),
    catatanAdmin: String(r[COL.DRIVER_PROFILES.CATATAN_ADMIN] || ''),
    jadwalCekFisik: String(r[COL.DRIVER_PROFILES.JADWAL_CEK_FISIK] || ''),
    lokasiCekFisik: String(r[COL.DRIVER_PROFILES.LOKASI_CEK_FISIK] || ''),
    checklistFisik: parseJsonSafe_(r[COL.DRIVER_PROFILES.CHECKLIST_FISIK_JSON], {}),
    fotoHasilCekUrl: String(r[COL.DRIVER_PROFILES.FOTO_HASIL_CEK_URL] || ''),
    hasilCekFisik: String(r[COL.DRIVER_PROFILES.HASIL_CEK_FISIK] || ''),
    statusOnline: String(r[COL.DRIVER_PROFILES.STATUS_ONLINE] || 'OFFLINE'),
    latTerakhir: Number(r[COL.DRIVER_PROFILES.LAT_TERAKHIR] || 0),
    lngTerakhir: Number(r[COL.DRIVER_PROFILES.LNG_TERAKHIR] || 0),
    lastLocationAt: String(r[COL.DRIVER_PROFILES.LAST_LOCATION_AT] || ''),
    zonaAktifId: String(r[COL.DRIVER_PROFILES.ZONA_AKTIF_ID] || ''),
    ratingRata: Number(r[COL.DRIVER_PROFILES.RATING_RATA] || 5),
    totalTrip: Number(r[COL.DRIVER_PROFILES.TOTAL_TRIP] || 0),
    updatedAt: String(r[COL.DRIVER_PROFILES.UPDATED_AT] || ''),
    pengajuanUbahKendaraan: parseJsonSafe_(r[COL.DRIVER_PROFILES.PENGAJUAN_UBAH_KENDARAAN_JSON], null)
  };
}

function getDriverProfileByUserId_(userId) {
  var rows = getAllRows_(SHEET_NAMES.DRIVER_PROFILES);
  for (var i = 0; i < rows.length; i++) {
    if (String(rows[i][COL.DRIVER_PROFILES.USER_ID]) === String(userId)) {
      return mapDriverRow_(rows[i], i + 2);
    }
  }
  return null;
}

function findDriverByDriverId_(driverId) {
  var rows = getAllRows_(SHEET_NAMES.DRIVER_PROFILES);
  for (var i = 0; i < rows.length; i++) {
    if (String(rows[i][COL.DRIVER_PROFILES.DRIVER_ID]) === String(driverId)) {
      return mapDriverRow_(rows[i], i + 2);
    }
  }
  return null;
}

function driverRegisterOnline_(payload) {
  var lock = LockService.getScriptLock();
  lock.waitLock(APP_CONSTANTS.LOCK_WAIT_MS);
  try {
    var hp = sanitizePhone_(payload.nomorHP);
    var nama = sanitizeInput_(payload.namaLengkap);
    var email = sanitizeInput_(payload.email);
    var pin = String(payload.pin || '123456');

    if (!hp || hp.length < 9) throw new Error('Nomor HP driver tidak valid.');
    if (!nama) throw new Error('Nama lengkap driver wajib diisi.');
    if (!payload.nikKtp || !payload.nomorSim || !payload.nomorStnk || !payload.nomorPolisi) {
      throw new Error('Data KTP, SIM, STNK, dan Nomor Polisi wajib diisi.');
    }

    var existing = findUserByPhoneAndRole_(hp, 'DRIVER');
    if (existing) throw new Error('Nomor HP sudah terdaftar sebagai Driver. Silakan login.');

    var services = getActiveServices_();
    var srv = null;
    for (var i = 0; i < services.length; i++) {
      if (services[i].serviceId === payload.serviceId) {
        srv = services[i];
        break;
      }
    }
    if (!srv) throw new Error('Layanan kendaraan tidak ditemukan.');

    var cap = Math.min(srv.kapasitasMaxDewasa, Math.max(1, Number(payload.kapasitasDewasa || srv.kapasitasMaxDewasa)));
    var now = new Date().toISOString();
    var userId = generateNextId_(SHEET_NAMES.USERS, COL.USERS.USER_ID, 'USR');
    var driverId = generateNextId_(SHEET_NAMES.DRIVER_PROFILES, COL.DRIVER_PROFILES.DRIVER_ID, 'DRV');
    var otp = String(Math.floor(100000 + Math.random() * 900000));
    var expiry = new Date(Date.now() + 10 * 60 * 1000).toISOString();

    var usrSheet = getDb().getSheetByName(SHEET_NAMES.USERS);
    usrSheet.appendRow([
      userId, 'DRIVER', '-', nama, hp, email, hashString_(pin),
      sanitizeInput_(payload.fotoProfilUrl || ''), 'MENUNGGU_VERIFIKASI', 0,
      '{}', '{}', '[]', '[]', otp, expiry, '', now, now,
      JSON.stringify({ nama: 'Posko Halmahera Timur', hp: '081100000001' })
    ]);
    writeTextCell_(usrSheet, usrSheet.getLastRow(), COL.USERS.NOMOR_HP + 1, hp);

    getDb().getSheetByName(SHEET_NAMES.DRIVER_PROFILES).appendRow([
      driverId, userId, sanitizeInput_(payload.alamatLengkap),
      sanitizeInput_(payload.nikKtp), sanitizeInput_(payload.fotoKtpUrl || ''),
      sanitizeInput_(payload.nomorSim), sanitizeInput_(payload.fotoSimUrl || ''),
      sanitizeInput_(payload.nomorStnk), sanitizeInput_(payload.fotoStnkUrl || ''),
      srv.serviceId, srv.kategoriKendaraan,
      sanitizeInput_(payload.merekTipe), sanitizeInput_(payload.tahunKendaraan),
      sanitizeInput_(payload.warnaKendaraan), sanitizeInput_(payload.nomorPolisi).toUpperCase(),
      cap, sanitizeInput_(payload.fotoKendaraanUrl || ''),
      'MENUNGGU_VERIFIKASI', 'Formulir pendaftaran diterima, menunggu pemeriksaan administrasi admin.',
      '', '', '{}', '', 'BELUM_DIPERIKSA',
      'OFFLINE', 0.7069, 128.2886, now, 'ZON-001', 5.0, 0, now, ''
    ]);

    createNotification_('ALL', 'ADMIN', 'Pendaftaran Driver Baru', nama + ' (' + payload.nomorPolisi + ') mendaftar sebagai driver ' + srv.namaLayanan, 'DRIVER_REG', driverId);
    var dispatchInfo = dispatchOtpMessage_(hp, email, nama, otp);

    return {
      userId: userId,
      driverId: driverId,
      nomorHP: hp,
      otpDispatchedVia: dispatchInfo.via,
      otpPreview: dispatchInfo.previewCode,
      message: 'Formulir pendaftaran driver berhasil dikirim! Verifikasi OTP untuk memantau status pendaftaran.'
    };
  } finally {
    lock.releaseLock();
  }
}

function checkDriverCoverageRadius_(lat, lng) {
  var nLat = Number(lat || 0);
  var nLng = Number(lng || 0);
  if (!nLat || !nLng) {
    return {
      allowed: false,
      zoneName: 'Halmahera Timur',
      radiusKm: 25,
      distanceKm: 0,
      reason: 'Koordinat GPS driver belum terbaca.'
    };
  }
  var zEval = validateLocationAgainstZones_(nLat, nLng);
  var z = zEval && zEval.zone ? zEval.zone : {};
  var maxRad = Number(z.radiusKm || 25);
  var distKm = Number(zEval.distanceFromCenterKm !== undefined ? zEval.distanceFromCenterKm : haversineKm_(nLat, nLng, Number(z.pusatLat || 0.7069), Number(z.pusatLng || 128.2886)));
  var allowed = Boolean(zEval.insideAny && z.aturanLuarWilayah !== 'TOLAK' && distKm <= maxRad);
  return {
    allowed: allowed,
    eval: zEval,
    zoneName: z.namaZona || 'Area Operasional',
    radiusKm: maxRad,
    distanceKm: Math.round(distKm * 10) / 10,
    reason: allowed ? '' : ('Lokasi Anda (' + (Math.round(distKm * 10) / 10) + ' km dari ' + (z.namaZona || 'zona aktif') + ') berada di luar radius cakupan ' + maxRad + ' km.')
  };
}

function driverGetDashboard_(sessionUser) {
  var profile = getDriverProfileByUserId_(sessionUser.userId);
  if (!profile) throw new Error('Profil driver tidak ditemukan.');
  var activeOrder = orderGetActiveForUser_(sessionUser);
  var zones = getActiveZones_();
  var cov = checkDriverCoverageRadius_(profile.latTerakhir, profile.lngTerakhir);
  var zoneEval = cov.eval || validateLocationAgainstZones_(0.7069, 128.2886);
  zoneEval.insideCoverage = cov.allowed;
  zoneEval.outsideCoverageReason = cov.reason;

  // Ambil riwayat penilaian penumpang
  var ordRows = getAllRows_(SHEET_NAMES.ORDERS);
  var reviews = [];
  for (var i = ordRows.length - 1; i >= 0; i--) {
    if (String(ordRows[i][COL.ORDERS.DRIVER_ID]) === profile.driverId && Number(ordRows[i][COL.ORDERS.RATING] || 0) > 0) {
      reviews.push({
        orderId: String(ordRows[i][COL.ORDERS.ORDER_ID]),
        rating: Number(ordRows[i][COL.ORDERS.RATING]),
        ulasan: String(ordRows[i][COL.ORDERS.ULASAN] || ''),
        createdAt: String(ordRows[i][COL.ORDERS.CREATED_AT])
      });
      if (reviews.length >= 15) break;
    }
  }

  return {
    user: findUserById_(sessionUser.userId),
    profile: profile,
    activeOrder: activeOrder,
    currentZone: zoneEval,
    zones: zones,
    reviews: reviews
  };
}

function driverResubmitDocuments_(sessionUser, payload) {
  var profile = getDriverProfileByUserId_(sessionUser.userId);
  if (!profile) throw new Error('Profil driver tidak ditemukan.');
  var sheet = getDb().getSheetByName(SHEET_NAMES.DRIVER_PROFILES);
  var now = new Date().toISOString();

  if (payload.fotoKtpUrl) sheet.getRange(profile.rowNum, COL.DRIVER_PROFILES.FOTO_KTP_URL + 1).setValue(sanitizeInput_(payload.fotoKtpUrl));
  if (payload.fotoSimUrl) sheet.getRange(profile.rowNum, COL.DRIVER_PROFILES.FOTO_SIM_URL + 1).setValue(sanitizeInput_(payload.fotoSimUrl));
  if (payload.fotoStnkUrl) sheet.getRange(profile.rowNum, COL.DRIVER_PROFILES.FOTO_STNK_URL + 1).setValue(sanitizeInput_(payload.fotoStnkUrl));
  if (payload.fotoKendaraanUrl) sheet.getRange(profile.rowNum, COL.DRIVER_PROFILES.FOTO_KENDARAAN_URL + 1).setValue(sanitizeInput_(payload.fotoKendaraanUrl));
  if (payload.alamatLengkap) sheet.getRange(profile.rowNum, COL.DRIVER_PROFILES.ALAMAT_LENGKAP + 1).setValue(sanitizeInput_(payload.alamatLengkap));

  var nextStatus = (profile.statusPendaftaran === 'PERLU_CEK_ULANG') ? 'MENUNGGU_CEK_ULANG' : 'MENUNGGU_VERIFIKASI';
  sheet.getRange(profile.rowNum, COL.DRIVER_PROFILES.STATUS_PENDAFTARAN + 1).setValue(nextStatus);
  sheet.getRange(profile.rowNum, COL.DRIVER_PROFILES.CATATAN_ADMIN + 1).setValue('Perbaikan berkas dikirim ulang oleh driver pada ' + now.substring(0, 10));
  sheet.getRange(profile.rowNum, COL.DRIVER_PROFILES.UPDATED_AT + 1).setValue(now);

  createNotification_('ALL', 'ADMIN', 'Perbaikan Dokumen Driver', sessionUser.namaLengkap + ' mengirim ulang dokumen/kendaraan untuk diverifikasi.', 'DRIVER_REG', profile.driverId);
  return getDriverProfileByUserId_(sessionUser.userId);
}

function driverRequestVehicleChange_(sessionUser, payload) {
  var profile = getDriverProfileByUserId_(sessionUser.userId);
  if (!profile) throw new Error('Profil driver tidak ditemukan.');
  var reqObj = {
    serviceId: sanitizeInput_(payload.serviceId || profile.serviceId),
    merekTipe: sanitizeInput_(payload.merekTipe),
    tahunKendaraan: sanitizeInput_(payload.tahunKendaraan),
    warnaKendaraan: sanitizeInput_(payload.warnaKendaraan),
    nomorPolisi: sanitizeInput_(payload.nomorPolisi).toUpperCase(),
    kapasitasDewasa: Number(payload.kapasitasDewasa || profile.kapasitasDewasa),
    fotoKendaraanUrl: sanitizeInput_(payload.fotoKendaraanUrl || profile.fotoKendaraanUrl),
    status: 'MENUNGGU_PERSETUJUAN',
    requestedAt: new Date().toISOString()
  };
  var sheet = getDb().getSheetByName(SHEET_NAMES.DRIVER_PROFILES);
  sheet.getRange(profile.rowNum, COL.DRIVER_PROFILES.PENGAJUAN_UBAH_KENDARAAN_JSON + 1).setValue(JSON.stringify(reqObj));
  createNotification_('ALL', 'ADMIN', 'Pengajuan Ubah Kendaraan', sessionUser.namaLengkap + ' mengajukan perubahan data kendaraan (' + reqObj.nomorPolisi + ').', 'DRIVER_VEH', profile.driverId);
  return getDriverProfileByUserId_(sessionUser.userId);
}

function driverToggleOnline_(sessionUser, payload) {
  var profile = getDriverProfileByUserId_(sessionUser.userId);
  if (!profile) throw new Error('Profil driver tidak ditemukan.');
  if (profile.statusPendaftaran !== 'DISETUJUI') {
    throw new Error('Akun driver belum disetujui penuh oleh Admin (Status: ' + profile.statusPendaftaran + ').');
  }
  if (sessionUser.statusAkun !== 'AKTIF') {
    throw new Error('Akun Anda berstatus ' + sessionUser.statusAkun + '.');
  }

  var targetStatus = payload.online ? 'ONLINE' : 'OFFLINE';
  var sheet = getDb().getSheetByName(SHEET_NAMES.DRIVER_PROFILES);
  var checkLat = Number(payload.lat || profile.latTerakhir || 0);
  var checkLng = Number(payload.lng || profile.lngTerakhir || 0);

  if (targetStatus === 'ONLINE') {
    var cov = checkDriverCoverageRadius_(checkLat, checkLng);
    if (!cov.allowed) {
      throw new Error(cov.reason || 'Anda berada di luar radius operasional sistem. Status Online tidak dapat diaktifkan.');
    }
    var settings = getSettingsMap_();
    var minCredit = Number(settings.MIN_DRIVER_CREDIT || -50000);
    if (sessionUser.saldoDompet < minCredit) {
      throw new Error('Saldo kredit Anda (' + sessionUser.saldoDompet + ') di bawah batas minimum (' + minCredit + '). Hubungi admin untuk topup saldo.');
    }
  }

  sheet.getRange(profile.rowNum, COL.DRIVER_PROFILES.STATUS_ONLINE + 1).setValue(targetStatus);
  if (payload.lat && payload.lng) {
    var zCov = checkDriverCoverageRadius_(payload.lat, payload.lng);
    sheet.getRange(profile.rowNum, COL.DRIVER_PROFILES.LAT_TERAKHIR + 1).setValue(Number(payload.lat));
    sheet.getRange(profile.rowNum, COL.DRIVER_PROFILES.LNG_TERAKHIR + 1).setValue(Number(payload.lng));
    sheet.getRange(profile.rowNum, COL.DRIVER_PROFILES.LAST_LOCATION_AT + 1).setValue(new Date().toISOString());
    if (zCov.eval && zCov.eval.zone) {
      sheet.getRange(profile.rowNum, COL.DRIVER_PROFILES.ZONA_AKTIF_ID + 1).setValue(zCov.eval.zone.zonaId);
    }
  }
  sheet.getRange(profile.rowNum, COL.DRIVER_PROFILES.UPDATED_AT + 1).setValue(new Date().toISOString());
  return getDriverProfileByUserId_(sessionUser.userId);
}

function driverUpdateLocation_(sessionUser, payload) {
  var profile = getDriverProfileByUserId_(sessionUser.userId);
  if (!profile) throw new Error('Profil driver tidak ditemukan.');
  var lat = Number(payload.lat);
  var lng = Number(payload.lng);
  if (!lat || !lng) return profile;

  var cov = checkDriverCoverageRadius_(lat, lng);
  var zoneEval = cov.eval || validateLocationAgainstZones_(lat, lng);
  zoneEval.insideCoverage = cov.allowed;
  zoneEval.outsideCoverageReason = cov.reason;

  var sheet = getDb().getSheetByName(SHEET_NAMES.DRIVER_PROFILES);
  var now = new Date().toISOString();
  sheet.getRange(profile.rowNum, COL.DRIVER_PROFILES.LAT_TERAKHIR + 1).setValue(lat);
  sheet.getRange(profile.rowNum, COL.DRIVER_PROFILES.LNG_TERAKHIR + 1).setValue(lng);
  sheet.getRange(profile.rowNum, COL.DRIVER_PROFILES.LAST_LOCATION_AT + 1).setValue(now);
  if (zoneEval && zoneEval.zone) {
    sheet.getRange(profile.rowNum, COL.DRIVER_PROFILES.ZONA_AKTIF_ID + 1).setValue(zoneEval.zone.zonaId);
  }
  if (!cov.allowed && profile.statusOnline === 'ONLINE') {
    sheet.getRange(profile.rowNum, COL.DRIVER_PROFILES.STATUS_ONLINE + 1).setValue('OFFLINE');
  }
  return { lat: lat, lng: lng, zone: zoneEval, insideCoverage: cov.allowed, outsideCoverageReason: cov.reason };
}

function driverPollIncomingOrders_(sessionUser) {
  var profile = getDriverProfileByUserId_(sessionUser.userId);
  if (!profile || profile.statusPendaftaran !== 'DISETUJUI' || profile.statusOnline !== 'ONLINE') {
    return [];
  }
  var cov = checkDriverCoverageRadius_(profile.latTerakhir, profile.lngTerakhir);
  if (!cov.allowed) return [];
  // Jika sudah ada order aktif, jangan tawarkan order baru
  var active = orderGetActiveForUser_(sessionUser);
  if (active) return [];

  var rows = getAllRows_(SHEET_NAMES.ORDERS);
  var services = getActiveServices_();
  var srvMap = {};
  for (var s = 0; s < services.length; s++) srvMap[services[s].serviceId] = services[s];

  var offers = [];
  for (var i = rows.length - 1; i >= 0; i--) {
    var st = String(rows[i][COL.ORDERS.STATUS_ORDER]);
    if (st !== 'MENUNGGU_DRIVER') continue;
    var ord = mapOrderRow_(rows[i], i + 2);
    if (ord.serviceId !== profile.serviceId) continue;
    if (ord.jumlahDewasa > profile.kapasitasDewasa) continue;

    var distToPickup = haversineKm_(profile.latTerakhir || ord.pickupLat, profile.lngTerakhir || ord.pickupLng, ord.pickupLat, ord.pickupLng);
    var srv = srvMap[ord.serviceId];
    var remainingSec = ord.offerExpiresAt ? Math.max(0, Math.round((new Date(ord.offerExpiresAt).getTime() - Date.now()) / 1000)) : 45;
    if (remainingSec === 0) remainingSec = 30; // Perpanjangan antrean otomatis jika masih menunggu

    offers.push({
      orderId: ord.orderId,
      pickupAlamat: ord.pickupAlamat,
      pickupLat: ord.pickupLat,
      pickupLng: ord.pickupLng,
      tujuanAlamat: ord.tujuanAlamat,
      tujuanLat: ord.tujuanLat,
      tujuanLng: ord.tujuanLng,
      jumlahDewasa: ord.jumlahDewasa,
      kategoriKendaraan: srv ? srv.namaLayanan : profile.kategoriKendaraan,
      jarakKm: ord.jarakKm,
      durasiMenit: ord.durasiMenit,
      totalTarif: ord.totalTarif,
      pendapatanDriver: ord.pendapatanDriver,
      metodeBayar: ord.metodeBayar,
      jarakKeJemputKm: Math.round(distToPickup * 10) / 10,
      remainingSec: remainingSec
    });
  }
  return offers;
}

function driverRespondOrder_(sessionUser, payload) {
  var lock = LockService.getScriptLock();
  lock.waitLock(APP_CONSTANTS.LOCK_WAIT_MS);
  try {
    var profile = getDriverProfileByUserId_(sessionUser.userId);
    if (!profile || profile.statusPendaftaran !== 'DISETUJUI') throw new Error('Driver tidak valid.');
    var detail = orderGetDetail_(sessionUser, payload.orderId);
    var ord = detail.order;

    if (payload.accept === false) {
      appendOrderLog_(ord.orderId, ord.statusOrder, ord.statusOrder, sessionUser.userId, 'Driver ' + sessionUser.namaLengkap + ' menolak pesanan.');
      return { declined: true, orderId: ord.orderId };
    }

    // Pencegahan pesanan diterima dua driver (Atomic Check under LockService)
    if (ord.statusOrder !== 'MENUNGGU_DRIVER' || ord.driverId) {
      throw new Error('Pesanan sudah diterima oleh driver lain atau dibatalkan.');
    }
    if (ord.jumlahDewasa > profile.kapasitasDewasa) {
      throw new Error('Kapasitas kendaraan Anda tidak mencukupi untuk ' + ord.jumlahDewasa + ' penumpang dewasa.');
    }

    var sheet = getDb().getSheetByName(SHEET_NAMES.ORDERS);
    var now = new Date().toISOString();
    sheet.getRange(ord.rowNum, COL.ORDERS.DRIVER_ID + 1).setValue(profile.driverId);
    sheet.getRange(ord.rowNum, COL.ORDERS.STATUS_ORDER + 1).setValue('DITERIMA');
    sheet.getRange(ord.rowNum, COL.ORDERS.UPDATED_AT + 1).setValue(now);

    appendOrderLog_(ord.orderId, 'MENUNGGU_DRIVER', 'DITERIMA', sessionUser.userId, 'Diterima oleh driver ' + sessionUser.namaLengkap + ' (' + profile.nomorPolisi + ')');
    createNotification_(ord.passengerId, 'PENUMPANG', 'Driver Ditemukan!', sessionUser.namaLengkap + ' (' + profile.merekTipe + ' - ' + profile.nomorPolisi + ') menerima pesanan Anda.', 'ORDER', ord.orderId);

    return orderGetDetail_(sessionUser, ord.orderId);
  } finally {
    lock.releaseLock();
  }
}

function driverAdvanceOrderStatus_(sessionUser, payload) {
  var lock = LockService.getScriptLock();
  lock.waitLock(APP_CONSTANTS.LOCK_WAIT_MS);
  try {
    var profile = getDriverProfileByUserId_(sessionUser.userId);
    var detail = orderGetDetail_(sessionUser, payload.orderId);
    var ord = detail.order;
    if (!profile || ord.driverId !== profile.driverId) {
      throw new Error('Anda bukan driver yang bertugas pada pesanan ini.');
    }

    var nextStatus = String(payload.nextStatus || '');
    var validTransitions = {
      'DITERIMA': ['MENUJU_PENJEMPUTAN', 'TIBA'],
      'MENUJU_PENJEMPUTAN': ['TIBA'],
      'TIBA': ['BERLANGSUNG'],
      'BERLANGSUNG': ['SELESAI']
    };
    var allowed = validTransitions[ord.statusOrder] || [];
    if (allowed.indexOf(nextStatus) === -1) {
      throw new Error('Perubahan status dari ' + ord.statusOrder + ' ke ' + nextStatus + ' tidak valid.');
    }

    var sheet = getDb().getSheetByName(SHEET_NAMES.ORDERS);
    var now = new Date().toISOString();
    sheet.getRange(ord.rowNum, COL.ORDERS.STATUS_ORDER + 1).setValue(nextStatus);
    sheet.getRange(ord.rowNum, COL.ORDERS.UPDATED_AT + 1).setValue(now);

    var notifTitles = {
      'MENUJU_PENJEMPUTAN': 'Driver Menuju Lokasi Anda',
      'TIBA': 'Driver Sudah Tiba di Titik Jemput',
      'BERLANGSUNG': 'Perjalanan Dimulai',
      'SELESAI': 'Perjalanan Selesai'
    };
    var notifBody = {
      'MENUJU_PENJEMPUTAN': sessionUser.namaLengkap + ' sedang dalam perjalanan menjemput Anda.',
      'TIBA': 'Driver sudah tiba di titik penjemputan. Silakan menuju kendaraan (' + profile.nomorPolisi + ').',
      'BERLANGSUNG': 'Anda telah dijemput. Selamat menikmati perjalanan menuju ' + ord.tujuanAlamat + '.',
      'SELESAI': 'Anda telah tiba di tujuan. Total tarif Rp ' + ord.totalTarif + '. Terima kasih telah memakai PIGI HALTIM!'
    };

    appendOrderLog_(ord.orderId, ord.statusOrder, nextStatus, sessionUser.userId, payload.note || notifTitles[nextStatus]);
    createNotification_(ord.passengerId, 'PENUMPANG', notifTitles[nextStatus], notifBody[nextStatus], 'ORDER', ord.orderId);

    if (nextStatus === 'SELESAI') {
      financeSettleCompletedOrder_(ord, detail);
      recalculateDriverRating_(profile.driverId);
    }

    return orderGetDetail_(sessionUser, ord.orderId);
  } finally {
    lock.releaseLock();
  }
}

function driverRatePassenger_(sessionUser, payload) {
  var profile = getDriverProfileByUserId_(sessionUser.userId);
  var detail = orderGetDetail_(sessionUser, payload.orderId);
  if (!profile || detail.order.driverId !== profile.driverId) throw new Error('Akses ditolak.');
  var rating = Math.min(5, Math.max(1, Number(payload.rating || 5)));
  var ulasan = sanitizeInput_(payload.ulasan || '');
  var sheet = getDb().getSheetByName(SHEET_NAMES.ORDERS);
  sheet.getRange(detail.order.rowNum, COL.ORDERS.RATING_PENUMPANG_OLEH_DRIVER + 1).setValue(rating);
  sheet.getRange(detail.order.rowNum, COL.ORDERS.ULASAN_PENUMPANG + 1).setValue(ulasan);
  return orderGetDetail_(sessionUser, detail.order.orderId);
}
