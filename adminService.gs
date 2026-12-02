/**
 * ============================================================================
 * PIGI HALTIM - adminService.gs
 * Seluruh Operasi Dashboard Admin Pusat Layanan: Statistik & Grafik,
 * Manajemen Penumpang, Driver (Verifikasi & Cek Fisik), Pesanan, Wilayah Polygon,
 * Layanan & Kapasitas, Tarif & Komisi, Keuangan & Ekspor, CS Pengaduan, RBAC,
 * Pengaturan, Backup, dan Audit Log.
 * ============================================================================
 */

function adminGetOverview_(sessionUser) {
  var users = getAllRows_(SHEET_NAMES.USERS);
  var drivers = getAllRows_(SHEET_NAMES.DRIVER_PROFILES);
  var orders = getAllRows_(SHEET_NAMES.ORDERS);
  var trxs = getAllRows_(SHEET_NAMES.TRANSACTIONS);
  var zones = getActiveZones_();

  var totalPenumpang = 0, totalDriver = 0, driverOnline = 0, driverOffline = 0, driverPending = 0;
  var usrMap = {};
  var growthMap = {};

  for (var u = 0; u < users.length; u++) {
    var role = String(users[u][COL.USERS.ROLE]);
    var uid = String(users[u][COL.USERS.USER_ID]);
    usrMap[uid] = users[u];
    if (role === 'PENUMPANG') {
      totalPenumpang++;
      var dtU = String(users[u][COL.USERS.CREATED_AT] || '').substring(0, 10);
      if (dtU) growthMap[dtU] = (growthMap[dtU] || 0) + 1;
    } else if (role === 'DRIVER') {
      totalDriver++;
    }
  }

  var ordBaru = 0, ordBerlangsung = 0, ordSelesai = 0, ordBatal = 0;
  var totalKomisi = 0, totalOmzet = 0;
  var chartOrderMap = {};
  var chartRevMap = {};
  var activeMapOrders = [];
  var driverActiveOrderMap = {};

  for (var o = 0; o < orders.length; o++) {
    var stOrd = String(orders[o][COL.ORDERS.STATUS_ORDER]);
    var dtO = String(orders[o][COL.ORDERS.CREATED_AT] || '').substring(0, 10);
    if (stOrd === 'BARU' || stOrd === 'MENUNGGU_DRIVER') ordBaru++;
    else if (['DITERIMA', 'MENUJU_PENJEMPUTAN', 'TIBA', 'BERLANGSUNG'].indexOf(stOrd) >= 0) {
      ordBerlangsung++;
      var mappedOrd = mapOrderRow_(orders[o], o + 2);
      activeMapOrders.push(mappedOrd);
      if (mappedOrd.driverId) {
        driverActiveOrderMap[mappedOrd.driverId] = mappedOrd;
      }
    } else if (stOrd === 'SELESAI') {
      ordSelesai++;
      totalOmzet += Number(orders[o][COL.ORDERS.TOTAL_TARIF] || 0);
      totalKomisi += Number(orders[o][COL.ORDERS.KOMISI_NOMINAL] || 0);
      if (dtO) chartRevMap[dtO] = (chartRevMap[dtO] || 0) + Number(orders[o][COL.ORDERS.KOMISI_NOMINAL] || 0);
    } else if (stOrd === 'DIBATALKAN') {
      ordBatal++;
    }
    if (dtO) chartOrderMap[dtO] = (chartOrderMap[dtO] || 0) + 1;
  }

  var mapDrivers = [];
  for (var d = 0; d < drivers.length; d++) {
    var drvId = String(drivers[d][COL.DRIVER_PROFILES.DRIVER_ID]);
    var stReg = String(drivers[d][COL.DRIVER_PROFILES.STATUS_PENDAFTARAN]);
    var stOn = String(drivers[d][COL.DRIVER_PROFILES.STATUS_ONLINE]);
    if (stReg !== 'DISETUJUI') {
      driverPending++;
    } else if (stOn === 'ONLINE') {
      driverOnline++;
    } else {
      driverOffline++;
    }
    var drvUser = usrMap[String(drivers[d][COL.DRIVER_PROFILES.USER_ID])];
    var actOrd = driverActiveOrderMap[drvId] || null;
    var statusTugas = 'OFFLINE';
    if (actOrd) {
      statusTugas = (actOrd.statusOrder === 'BERLANGSUNG') ? 'PENGANTARAN' : 'PENJEMPUTAN';
    } else if (stReg === 'DISETUJUI' && stOn === 'ONLINE') {
      statusTugas = 'ONLINE_STANDBY';
    }
    mapDrivers.push({
      driverId: drvId,
      nama: drvUser ? String(drvUser[COL.USERS.NAMA_LENGKAP]) : 'Driver',
      hp: drvUser ? sanitizePhone_(drvUser[COL.USERS.NOMOR_HP]) : '',
      nopol: String(drivers[d][COL.DRIVER_PROFILES.NOMOR_POLISI]),
      merekTipe: String(drivers[d][COL.DRIVER_PROFILES.MEREK_TIPE] || ''),
      kategori: String(drivers[d][COL.DRIVER_PROFILES.KATEGORI_KENDARAAN]),
      statusOnline: stOn,
      statusReg: stReg,
      statusTugas: statusTugas,
      activeOrderId: actOrd ? actOrd.orderId : '',
      activeOrderStatus: actOrd ? actOrd.statusOrder : '',
      lat: Number(drivers[d][COL.DRIVER_PROFILES.LAT_TERAKHIR] || 0),
      lng: Number(drivers[d][COL.DRIVER_PROFILES.LNG_TERAKHIR] || 0),
      lastLocationAt: String(drivers[d][COL.DRIVER_PROFILES.LAST_LOCATION_AT] || '')
    });
  }

  return {
    kpi: {
      totalPenumpang: totalPenumpang,
      totalDriver: totalDriver,
      driverOnline: driverOnline,
      driverOffline: driverOffline,
      driverMenungguVerifikasi: driverPending,
      kendaraanTerdaftar: drivers.length,
      pesananBaru: ordBaru,
      pesananBerlangsung: ordBerlangsung,
      pesananSelesai: ordSelesai,
      pesananDibatalkan: ordBatal,
      totalTransaksi: trxs.length,
      totalOmzet: totalOmzet,
      komisiAplikasi: totalKomisi
    },
    charts: {
      ordersByDate: sortChartSeries_(chartOrderMap),
      revenueByDate: sortChartSeries_(chartRevMap),
      driverActivity: [
        { label: 'Online', value: driverOnline },
        { label: 'Offline', value: driverOffline },
        { label: 'Verifikasi', value: driverPending }
      ],
      passengerGrowth: sortChartSeries_(growthMap)
    },
    monitoring: {
      drivers: mapDrivers,
      activeOrders: activeMapOrders,
      zones: zones
    }
  };
}

function sortChartSeries_(objMap) {
  var keys = Object.keys(objMap).sort().slice(-14);
  return keys.map(function(k) { return { label: k, value: objMap[k] }; });
}

// --- MANAJEMEN PENUMPANG ---
function adminListPassengers_(payload) {
  var rows = getAllRows_(SHEET_NAMES.USERS);
  var search = String((payload && payload.search) || '').toLowerCase();
  var statusFilter = String((payload && payload.status) || 'ALL');
  var limit = Number((payload && payload.limit) || 25);
  var offset = Number((payload && payload.offset) || 0);
  var items = [];
  for (var i = rows.length - 1; i >= 0; i--) {
    if (String(rows[i][COL.USERS.ROLE]) !== 'PENUMPANG') continue;
    var u = mapUserRow_(rows[i], i + 2);
    if (statusFilter !== 'ALL' && u.statusAkun !== statusFilter) continue;
    if (search) {
      var hay = (u.userId + ' ' + u.namaLengkap + ' ' + u.nomorHP + ' ' + u.email).toLowerCase();
      if (hay.indexOf(search) === -1) continue;
    }
    items.push(u);
  }
  return { total: items.length, items: items.slice(offset, offset + limit) };
}

function adminSavePassenger_(sessionUser, payload) {
  var lock = LockService.getScriptLock();
  lock.waitLock(APP_CONSTANTS.LOCK_WAIT_MS);
  try {
    var sheet = getDb().getSheetByName(SHEET_NAMES.USERS);
    var now = new Date().toISOString();
    if (!payload.userId) {
      var hp = sanitizePhone_(payload.nomorHP);
      if (findUserByPhoneAndRole_(hp, 'PENUMPANG')) throw new Error('Nomor HP sudah terdaftar.');
      var newId = generateNextId_(SHEET_NAMES.USERS, COL.USERS.USER_ID, 'USR');
      sheet.appendRow([
        newId, 'PENUMPANG', '-', sanitizeInput_(payload.namaLengkap), hp, sanitizeInput_(payload.email || ''),
        hashString_(payload.pin || '123456'), '', payload.statusAkun || 'AKTIF', 0,
        '{}', '{}', '[]', '[]', '', '', '', now, now, '{}'
      ]);
      writeTextCell_(sheet, sheet.getLastRow(), COL.USERS.NOMOR_HP + 1, hp);
      appendAuditLog_(sessionUser.userId, sessionUser.adminSubRole, 'PENUMPANG', 'TAMBAH', 'Tambah penumpang ' + newId);
      return { userId: newId };
    } else {
      var u = findUserById_(payload.userId);
      if (!u) throw new Error('Penumpang tidak ditemukan.');
      if (payload.namaLengkap !== undefined) sheet.getRange(u.rowNum, COL.USERS.NAMA_LENGKAP + 1).setValue(sanitizeInput_(payload.namaLengkap));
      if (payload.nomorHP !== undefined) writeTextCell_(sheet, u.rowNum, COL.USERS.NOMOR_HP + 1, sanitizePhone_(payload.nomorHP));
      if (payload.email !== undefined) sheet.getRange(u.rowNum, COL.USERS.EMAIL + 1).setValue(sanitizeInput_(payload.email));
      if (payload.statusAkun !== undefined) sheet.getRange(u.rowNum, COL.USERS.STATUS_AKUN + 1).setValue(String(payload.statusAkun));
      sheet.getRange(u.rowNum, COL.USERS.UPDATED_AT + 1).setValue(now);
      appendAuditLog_(sessionUser.userId, sessionUser.adminSubRole, 'PENUMPANG', 'EDIT', 'Update penumpang ' + u.userId + ' status=' + (payload.statusAkun || u.statusAkun));
      return findUserById_(u.userId);
    }
  } finally {
    lock.releaseLock();
  }
}

// --- MANAJEMEN DRIVER & PEMERIKSAAN FISIK ---
function adminListDrivers_(payload) {
  var drvRows = getAllRows_(SHEET_NAMES.DRIVER_PROFILES);
  var usrRows = getAllRows_(SHEET_NAMES.USERS);
  var usrMap = {};
  for (var u = 0; u < usrRows.length; u++) usrMap[String(usrRows[u][COL.USERS.USER_ID])] = mapUserRow_(usrRows[u], u + 2);

  var search = String((payload && payload.search) || '').toLowerCase();
  var statusFilter = String((payload && payload.status) || 'ALL');
  var limit = Number((payload && payload.limit) || 25);
  var offset = Number((payload && payload.offset) || 0);

  var items = [];
  for (var i = drvRows.length - 1; i >= 0; i--) {
    var d = mapDriverRow_(drvRows[i], i + 2);
    var usr = usrMap[d.userId] || null;
    if (statusFilter !== 'ALL' && d.statusPendaftaran !== statusFilter && (!usr || usr.statusAkun !== statusFilter)) continue;
    if (search) {
      var hay = (d.driverId + ' ' + d.nomorPolisi + ' ' + d.merekTipe + ' ' + (usr ? usr.namaLengkap + ' ' + usr.nomorHP : '')).toLowerCase();
      if (hay.indexOf(search) === -1) continue;
    }
    items.push({ profile: d, user: usr });
  }
  return { total: items.length, items: items.slice(offset, offset + limit) };
}

function adminSaveDriver_(sessionUser, payload) {
  var lock = LockService.getScriptLock();
  lock.waitLock(APP_CONSTANTS.LOCK_WAIT_MS);
  try {
    if (!payload.driverId) {
      // Tambah driver langsung oleh admin
      var res = driverRegisterOnline_(payload);
      if (payload.autoApprove) {
        var drv = findDriverByDriverId_(res.driverId);
        var dSheet = getDb().getSheetByName(SHEET_NAMES.DRIVER_PROFILES);
        var uSheet = getDb().getSheetByName(SHEET_NAMES.USERS);
        var u = findUserById_(res.userId);
        dSheet.getRange(drv.rowNum, COL.DRIVER_PROFILES.STATUS_PENDAFTARAN + 1).setValue('DISETUJUI');
        dSheet.getRange(drv.rowNum, COL.DRIVER_PROFILES.HASIL_CEK_FISIK + 1).setValue('LULUS');
        uSheet.getRange(u.rowNum, COL.USERS.STATUS_AKUN + 1).setValue('AKTIF');
      }
      appendAuditLog_(sessionUser.userId, sessionUser.adminSubRole, 'DRIVER', 'TAMBAH', 'Tambah driver ' + res.driverId);
      return res;
    } else {
      var drvEdit = findDriverByDriverId_(payload.driverId);
      if (!drvEdit) throw new Error('Driver tidak ditemukan.');
      var uEdit = findUserById_(drvEdit.userId);
      var dSh = getDb().getSheetByName(SHEET_NAMES.DRIVER_PROFILES);
      var uSh = getDb().getSheetByName(SHEET_NAMES.USERS);
      var now = new Date().toISOString();

      if (uEdit) {
        if (payload.namaLengkap !== undefined) uSh.getRange(uEdit.rowNum, COL.USERS.NAMA_LENGKAP + 1).setValue(sanitizeInput_(payload.namaLengkap));
        if (payload.nomorHP !== undefined) uSh.getRange(uEdit.rowNum, COL.USERS.NOMOR_HP + 1).setValue(sanitizePhone_(payload.nomorHP));
        if (payload.statusAkun !== undefined) uSh.getRange(uEdit.rowNum, COL.USERS.STATUS_AKUN + 1).setValue(String(payload.statusAkun));
      }
      if (payload.serviceId !== undefined) dSh.getRange(drvEdit.rowNum, COL.DRIVER_PROFILES.SERVICE_ID + 1).setValue(String(payload.serviceId));
      if (payload.merekTipe !== undefined) dSh.getRange(drvEdit.rowNum, COL.DRIVER_PROFILES.MEREK_TIPE + 1).setValue(sanitizeInput_(payload.merekTipe));
      if (payload.warnaKendaraan !== undefined) dSh.getRange(drvEdit.rowNum, COL.DRIVER_PROFILES.WARNA_KENDARAAN + 1).setValue(sanitizeInput_(payload.warnaKendaraan));
      if (payload.nomorPolisi !== undefined) dSh.getRange(drvEdit.rowNum, COL.DRIVER_PROFILES.NOMOR_POLISI + 1).setValue(sanitizeInput_(payload.nomorPolisi).toUpperCase());
      if (payload.kapasitasDewasa !== undefined) dSh.getRange(drvEdit.rowNum, COL.DRIVER_PROFILES.KAPASITAS_DEWASA + 1).setValue(Number(payload.kapasitasDewasa));
      if (payload.approveVehicleChange && drvEdit.pengajuanUbahKendaraan) {
        var req = drvEdit.pengajuanUbahKendaraan;
        dSh.getRange(drvEdit.rowNum, COL.DRIVER_PROFILES.SERVICE_ID + 1).setValue(req.serviceId);
        dSh.getRange(drvEdit.rowNum, COL.DRIVER_PROFILES.MEREK_TIPE + 1).setValue(req.merekTipe);
        dSh.getRange(drvEdit.rowNum, COL.DRIVER_PROFILES.TAHUN_KENDARAAN + 1).setValue(req.tahunKendaraan);
        dSh.getRange(drvEdit.rowNum, COL.DRIVER_PROFILES.WARNA_KENDARAAN + 1).setValue(req.warnaKendaraan);
        dSh.getRange(drvEdit.rowNum, COL.DRIVER_PROFILES.NOMOR_POLISI + 1).setValue(req.nomorPolisi);
        dSh.getRange(drvEdit.rowNum, COL.DRIVER_PROFILES.KAPASITAS_DEWASA + 1).setValue(req.kapasitasDewasa);
        dSh.getRange(drvEdit.rowNum, COL.DRIVER_PROFILES.FOTO_KENDARAAN_URL + 1).setValue(req.fotoKendaraanUrl);
        dSh.getRange(drvEdit.rowNum, COL.DRIVER_PROFILES.PENGAJUAN_UBAH_KENDARAAN_JSON + 1).setValue('');
        createNotification_(drvEdit.userId, 'DRIVER', 'Perubahan Kendaraan Disetujui', 'Data kendaraan baru (' + req.nomorPolisi + ') telah diaktifkan.', 'DRIVER_VEH', drvEdit.driverId);
      }
      dSh.getRange(drvEdit.rowNum, COL.DRIVER_PROFILES.UPDATED_AT + 1).setValue(now);
      appendAuditLog_(sessionUser.userId, sessionUser.adminSubRole, 'DRIVER', 'EDIT', 'Update driver ' + drvEdit.driverId);
      return findDriverByDriverId_(drvEdit.driverId);
    }
  } finally {
    lock.releaseLock();
  }
}

function adminVerifyDriverDocs_(sessionUser, payload) {
  var drv = findDriverByDriverId_(payload.driverId);
  if (!drv) throw new Error('Driver tidak ditemukan.');
  var status = String(payload.statusPendaftaran); // DISETUJUI_ADMIN | PERLU_PERBAIKAN_DOKUMEN | DITOLAK
  var catatan = sanitizeInput_(payload.catatanAdmin || '');
  var dSh = getDb().getSheetByName(SHEET_NAMES.DRIVER_PROFILES);
  var now = new Date().toISOString();

  dSh.getRange(drv.rowNum, COL.DRIVER_PROFILES.STATUS_PENDAFTARAN + 1).setValue(status);
  dSh.getRange(drv.rowNum, COL.DRIVER_PROFILES.CATATAN_ADMIN + 1).setValue(catatan);
  dSh.getRange(drv.rowNum, COL.DRIVER_PROFILES.UPDATED_AT + 1).setValue(now);

  var judul = status === 'DISETUJUI_ADMIN' ? 'Administrasi Disetujui' : (status === 'DITOLAK' ? 'Pendaftaran Ditolak' : 'Permintaan Perbaikan Dokumen');
  createNotification_(drv.userId, 'DRIVER', judul, catatan || 'Status administrasi diperbarui: ' + status, 'DRIVER_REG', drv.driverId);
  appendAuditLog_(sessionUser.userId, sessionUser.adminSubRole, 'DRIVER', 'VERIFIKASI_DOKUMEN', drv.driverId + ' -> ' + status + ': ' + catatan);
  return findDriverByDriverId_(drv.driverId);
}

function adminScheduleInspection_(sessionUser, payload) {
  var drv = findDriverByDriverId_(payload.driverId);
  if (!drv) throw new Error('Driver tidak ditemukan.');
  var jadwal = sanitizeInput_(payload.jadwalCekFisik);
  var lokasi = sanitizeInput_(payload.lokasiCekFisik);
  var dSh = getDb().getSheetByName(SHEET_NAMES.DRIVER_PROFILES);
  var now = new Date().toISOString();

  dSh.getRange(drv.rowNum, COL.DRIVER_PROFILES.JADWAL_CEK_FISIK + 1).setValue(jadwal);
  dSh.getRange(drv.rowNum, COL.DRIVER_PROFILES.LOKASI_CEK_FISIK + 1).setValue(lokasi);
  dSh.getRange(drv.rowNum, COL.DRIVER_PROFILES.STATUS_PENDAFTARAN + 1).setValue('JADWAL_CEK_FISIK');
  dSh.getRange(drv.rowNum, COL.DRIVER_PROFILES.UPDATED_AT + 1).setValue(now);

  createNotification_(drv.userId, 'DRIVER', 'Jadwal Pemeriksaan Fisik Kendaraan', 'Jadwal: ' + jadwal + ' di ' + lokasi, 'DRIVER_REG', drv.driverId);
  appendAuditLog_(sessionUser.userId, sessionUser.adminSubRole, 'DRIVER', 'JADWAL_CEK_FISIK', drv.driverId + ' @ ' + jadwal + ' (' + lokasi + ')');
  return findDriverByDriverId_(drv.driverId);
}

function adminRecordInspection_(sessionUser, payload) {
  var drv = findDriverByDriverId_(payload.driverId);
  if (!drv) throw new Error('Driver tidak ditemukan.');
  var hasil = String(payload.hasilCekFisik); // LULUS | PERLU_PERBAIKAN | CEK_ULANG | DITOLAK
  var checklist = payload.checklistFisik || {};
  var fotoHasil = sanitizeInput_(payload.fotoHasilCekUrl || drv.fotoHasilCekUrl);
  var catatan = sanitizeInput_(payload.catatanAdmin || '');
  var dSh = getDb().getSheetByName(SHEET_NAMES.DRIVER_PROFILES);
  var uSh = getDb().getSheetByName(SHEET_NAMES.USERS);
  var drvUser = findUserById_(drv.userId);
  var now = new Date().toISOString();

  var finalRegStatus = 'PERLU_CEK_ULANG';
  if (hasil === 'LULUS') {
    finalRegStatus = 'DISETUJUI';
    if (drvUser) uSh.getRange(drvUser.rowNum, COL.USERS.STATUS_AKUN + 1).setValue('AKTIF');
  } else if (hasil === 'DITOLAK') {
    finalRegStatus = 'DITOLAK';
    if (drvUser) uSh.getRange(drvUser.rowNum, COL.USERS.STATUS_AKUN + 1).setValue('NONAKTIF');
  }

  dSh.getRange(drv.rowNum, COL.DRIVER_PROFILES.CHECKLIST_FISIK_JSON + 1).setValue(JSON.stringify(checklist));
  dSh.getRange(drv.rowNum, COL.DRIVER_PROFILES.FOTO_HASIL_CEK_URL + 1).setValue(fotoHasil);
  dSh.getRange(drv.rowNum, COL.DRIVER_PROFILES.HASIL_CEK_FISIK + 1).setValue(hasil);
  dSh.getRange(drv.rowNum, COL.DRIVER_PROFILES.STATUS_PENDAFTARAN + 1).setValue(finalRegStatus);
  dSh.getRange(drv.rowNum, COL.DRIVER_PROFILES.CATATAN_ADMIN + 1).setValue(catatan);
  dSh.getRange(drv.rowNum, COL.DRIVER_PROFILES.UPDATED_AT + 1).setValue(now);

  var msg = hasil === 'LULUS' ? 'Selamat! Kendaraan lulus uji fisik dan akun driver Anda telah AKTIF.' : ('Hasil cek fisik: ' + hasil + '. ' + catatan);
  createNotification_(drv.userId, 'DRIVER', 'Hasil Pemeriksaan Fisik Kendaraan', msg, 'DRIVER_REG', drv.driverId);
  appendAuditLog_(sessionUser.userId, sessionUser.adminSubRole, 'DRIVER', 'HASIL_CEK_FISIK', drv.driverId + ' -> ' + hasil);
  return findDriverByDriverId_(drv.driverId);
}

// --- MANAJEMEN PESANAN ---
function adminListOrders_(payload) {
  var rows = getAllRows_(SHEET_NAMES.ORDERS);
  var search = String((payload && payload.search) || '').toLowerCase();
  var statusFilter = String((payload && payload.status) || 'ALL');
  var dateFilter = String((payload && payload.date) || '');
  var limit = Number((payload && payload.limit) || 25);
  var offset = Number((payload && payload.offset) || 0);

  var items = [];
  for (var i = rows.length - 1; i >= 0; i--) {
    var ord = mapOrderRow_(rows[i], i + 2);
    if (statusFilter !== 'ALL' && ord.statusOrder !== statusFilter) continue;
    if (dateFilter && ord.createdAt.indexOf(dateFilter) !== 0) continue;
    if (search) {
      var hay = (ord.orderId + ' ' + ord.passengerId + ' ' + ord.driverId + ' ' + ord.pickupAlamat + ' ' + ord.tujuanAlamat).toLowerCase();
      if (hay.indexOf(search) === -1) continue;
    }
    items.push(enrichOrderDetail_(ord));
  }
  return { total: items.length, items: items.slice(offset, offset + limit) };
}

function adminManageOrder_(sessionUser, payload) {
  var lock = LockService.getScriptLock();
  lock.waitLock(APP_CONSTANTS.LOCK_WAIT_MS);
  try {
    var detail = orderGetDetail_(sessionUser, payload.orderId);
    var ord = detail.order;
    var sheet = getDb().getSheetByName(SHEET_NAMES.ORDERS);
    var now = new Date().toISOString();

    if (payload.actionType === 'ASSIGN_DRIVER' || payload.actionType === 'REASSIGN_DRIVER') {
      var drv = findDriverByDriverId_(payload.driverId);
      if (!drv || drv.statusPendaftaran !== 'DISETUJUI') throw new Error('Driver tidak valid atau belum disetujui.');
      if (drv.kapasitasDewasa < ord.jumlahDewasa) {
        throw new Error('Kapasitas kendaraan driver (' + drv.kapasitasDewasa + ') kurang dari jumlah penumpang (' + ord.jumlahDewasa + ').');
      }
      var newSt = (ord.statusOrder === 'MENUNGGU_DRIVER' || ord.statusOrder === 'BARU') ? 'DITERIMA' : ord.statusOrder;
      sheet.getRange(ord.rowNum, COL.ORDERS.DRIVER_ID + 1).setValue(drv.driverId);
      sheet.getRange(ord.rowNum, COL.ORDERS.STATUS_ORDER + 1).setValue(newSt);
      sheet.getRange(ord.rowNum, COL.ORDERS.UPDATED_AT + 1).setValue(now);

      appendOrderLog_(ord.orderId, ord.statusOrder, newSt, sessionUser.userId, 'Penugasan/Pengalihan driver oleh Admin ke ' + drv.driverId);
      createNotification_(drv.userId, 'DRIVER', 'Penugasan Pesanan oleh Admin', 'Anda ditugaskan menangani pesanan ' + ord.orderId, 'ORDER', ord.orderId);
      createNotification_(ord.passengerId, 'PENUMPANG', 'Driver Ditugaskan Admin', 'Pesanan ' + ord.orderId + ' ditangani driver ' + drv.nomorPolisi, 'ORDER', ord.orderId);
      appendAuditLog_(sessionUser.userId, sessionUser.adminSubRole, 'PESANAN', payload.actionType, ord.orderId + ' -> ' + drv.driverId);
    } else if (payload.actionType === 'CANCEL_ORDER') {
      var alasan = sanitizeInput_(payload.alasan || 'Dibatalkan oleh Admin Pusat Layanan');
      sheet.getRange(ord.rowNum, COL.ORDERS.STATUS_ORDER + 1).setValue('DIBATALKAN');
      sheet.getRange(ord.rowNum, COL.ORDERS.ALASAN_BATAL + 1).setValue(alasan);
      sheet.getRange(ord.rowNum, COL.ORDERS.DIBATALKAN_OLEH + 1).setValue('ADMIN');
      sheet.getRange(ord.rowNum, COL.ORDERS.UPDATED_AT + 1).setValue(now);
      appendOrderLog_(ord.orderId, ord.statusOrder, 'DIBATALKAN', sessionUser.userId, alasan);
      appendAuditLog_(sessionUser.userId, sessionUser.adminSubRole, 'PESANAN', 'BATAL', ord.orderId + ': ' + alasan);
    }
    return orderGetDetail_(sessionUser, ord.orderId);
  } finally {
    lock.releaseLock();
  }
}

// --- WILAYAH OPERASIONAL ---
function adminListZones_() {
  var rows = getAllRows_(SHEET_NAMES.OPERATIONAL_ZONES);
  return rows.map(function(r, idx) { return mapZoneRow_(r, idx + 2); });
}

function adminSaveZone_(sessionUser, payload) {
  var lock = LockService.getScriptLock();
  lock.waitLock(APP_CONSTANTS.LOCK_WAIT_MS);
  try {
    var sheet = getDb().getSheetByName(SHEET_NAMES.OPERATIONAL_ZONES);
    var now = new Date().toISOString();
    var polyJson = JSON.stringify(payload.polygon || []);

    if (!payload.zonaId) {
      var zId = generateSimpleId_(SHEET_NAMES.OPERATIONAL_ZONES, COL.OPERATIONAL_ZONES.ZONA_ID, 'ZON');
      sheet.appendRow([
        zId, sanitizeInput_(payload.namaZona), sanitizeInput_(payload.kabupaten || 'Halmahera Timur'),
        Number(payload.pusatLat || 0.7069), Number(payload.pusatLng || 128.2886), Number(payload.radiusKm || 20),
        polyJson, String(payload.aturanLuarWilayah || 'IZINKAN_SURCHARGE'), sanitizeInput_(payload.pesanLuarWilayah || ''),
        Number(payload.pengaliTarif || 1), String(payload.statusAktif || 'AKTIF'), now
      ]);
      appendAuditLog_(sessionUser.userId, sessionUser.adminSubRole, 'WILAYAH', 'TAMBAH_ZONA', zId + ' - ' + payload.namaZona);
      return { zonaId: zId };
    } else {
      var rows = getAllRows_(SHEET_NAMES.OPERATIONAL_ZONES);
      for (var i = 0; i < rows.length; i++) {
        if (String(rows[i][COL.OPERATIONAL_ZONES.ZONA_ID]) === String(payload.zonaId)) {
          var rn = i + 2;
          sheet.getRange(rn, 2, 1, 11).setValues([[
            sanitizeInput_(payload.namaZona), sanitizeInput_(payload.kabupaten || 'Halmahera Timur'),
            Number(payload.pusatLat), Number(payload.pusatLng), Number(payload.radiusKm),
            polyJson, String(payload.aturanLuarWilayah), sanitizeInput_(payload.pesanLuarWilayah),
            Number(payload.pengaliTarif || 1), String(payload.statusAktif || 'AKTIF'), now
          ]]);
          appendAuditLog_(sessionUser.userId, sessionUser.adminSubRole, 'WILAYAH', 'EDIT_ZONA', payload.zonaId + ' - ' + payload.namaZona);
          return { zonaId: payload.zonaId };
        }
      }
      throw new Error('Zona tidak ditemukan.');
    }
  } finally {
    lock.releaseLock();
  }
}

function adminDeleteZone_(sessionUser, zonaId) {
  var sheet = getDb().getSheetByName(SHEET_NAMES.OPERATIONAL_ZONES);
  var rows = getAllRows_(SHEET_NAMES.OPERATIONAL_ZONES);
  for (var i = 0; i < rows.length; i++) {
    if (String(rows[i][COL.OPERATIONAL_ZONES.ZONA_ID]) === String(zonaId)) {
      sheet.deleteRow(i + 2);
      appendAuditLog_(sessionUser.userId, sessionUser.adminSubRole, 'WILAYAH', 'HAPUS_ZONA', zonaId);
      return { deleted: true };
    }
  }
  throw new Error('Zona tidak ditemukan.');
}

// --- LAYANAN & KENDARAAN ---
function adminListServices_() {
  var rows = getAllRows_(SHEET_NAMES.VEHICLE_SERVICES);
  return rows.map(function(r, idx) { return mapServiceRow_(r, idx + 2); });
}

function adminSaveService_(sessionUser, payload) {
  var lock = LockService.getScriptLock();
  lock.waitLock(APP_CONSTANTS.LOCK_WAIT_MS);
  try {
    var sheet = getDb().getSheetByName(SHEET_NAMES.VEHICLE_SERVICES);
    var now = new Date().toISOString();
    if (!payload.serviceId) {
      var sId = generateSimpleId_(SHEET_NAMES.VEHICLE_SERVICES, COL.VEHICLE_SERVICES.SERVICE_ID, 'SRV');
      sheet.appendRow([
        sId, sanitizeInput_(payload.kodeLayanan).toUpperCase(), sanitizeInput_(payload.namaLayanan),
        sanitizeInput_(payload.kategoriKendaraan), Math.max(1, Number(payload.kapasitasMaxDewasa || 1)),
        sanitizeInput_(payload.persyaratan || ''), String(payload.ikonTipe || 'car'),
        Number(payload.urutanTampil || 1), String(payload.statusTersedia || 'AKTIF'),
        payload.izinkanTitipSinggah ? 'YA' : 'TIDAK', now
      ]);
      appendAuditLog_(sessionUser.userId, sessionUser.adminSubRole, 'LAYANAN', 'TAMBAH', sId + ' - ' + payload.namaLayanan);
      return { serviceId: sId };
    } else {
      var rows = getAllRows_(SHEET_NAMES.VEHICLE_SERVICES);
      for (var i = 0; i < rows.length; i++) {
        if (String(rows[i][COL.VEHICLE_SERVICES.SERVICE_ID]) === String(payload.serviceId)) {
          var rn = i + 2;
          sheet.getRange(rn, 2, 1, 10).setValues([[
            sanitizeInput_(payload.kodeLayanan).toUpperCase(), sanitizeInput_(payload.namaLayanan),
            sanitizeInput_(payload.kategoriKendaraan), Math.max(1, Number(payload.kapasitasMaxDewasa || 1)),
            sanitizeInput_(payload.persyaratan || ''), String(payload.ikonTipe || 'car'),
            Number(payload.urutanTampil || 1), String(payload.statusTersedia || 'AKTIF'),
            payload.izinkanTitipSinggah ? 'YA' : 'TIDAK', now
          ]]);
          appendAuditLog_(sessionUser.userId, sessionUser.adminSubRole, 'LAYANAN', 'EDIT', payload.serviceId + ' - ' + payload.namaLayanan);
          return { serviceId: payload.serviceId };
        }
      }
      throw new Error('Layanan tidak ditemukan.');
    }
  } finally {
    lock.releaseLock();
  }
}

// --- TARIF & KOMISI ---
function adminListTariffs_() {
  var rows = getAllRows_(SHEET_NAMES.TARIFF_RULES);
  return rows.map(function(r) {
    return {
      tarifId: String(r[COL.TARIFF_RULES.TARIF_ID]),
      serviceId: String(r[COL.TARIFF_RULES.SERVICE_ID]),
      zonaId: String(r[COL.TARIFF_RULES.ZONA_ID]),
      tarifDasar: Number(r[COL.TARIFF_RULES.TARIF_DASAR] || 0),
      tarifPerKm: Number(r[COL.TARIFF_RULES.TARIF_PER_KM] || 0),
      tarifPerMenit: Number(r[COL.TARIFF_RULES.TARIF_PER_MENIT] || 0),
      tarifMinimum: Number(r[COL.TARIFF_RULES.TARIF_MINIMUM] || 0),
      biayaTambahan: Number(r[COL.TARIFF_RULES.BIAYA_TAMBAHAN] || 0),
      tarifWaktuSibukPersen: Number(r[COL.TARIFF_RULES.TARIF_WAKTU_SIBUK_PERSEN] || 0),
      komisiAplikasiPersen: Number(r[COL.TARIFF_RULES.KOMISI_APLIKASI_PERSEN] || 15),
      persentaseDriver: Number(r[COL.TARIFF_RULES.PERSENTASE_DRIVER] || 85),
      targetHarianDriver: Number(r[COL.TARIFF_RULES.TARGET_HARIAN_DRIVER] || 0),
      bonusTarget: Number(r[COL.TARIFF_RULES.BONUS_TARGET] || 0),
      updatedAt: String(r[COL.TARIFF_RULES.UPDATED_AT] || ''),
      biayaPenumpangTambahan: Number(r[COL.TARIFF_RULES.BIAYA_PENUMPANG_TAMBAHAN] || 0)
    };
  });
}

function adminSaveTariff_(sessionUser, payload) {
  var lock = LockService.getScriptLock();
  lock.waitLock(APP_CONSTANTS.LOCK_WAIT_MS);
  try {
    var komisi = Math.min(90, Math.max(0, Number(payload.komisiAplikasiPersen || 15)));
    var drvPct = 100 - komisi;
    var sheet = getDb().getSheetByName(SHEET_NAMES.TARIFF_RULES);
    var now = new Date().toISOString();

    if (!payload.tarifId) {
      var tId = generateSimpleId_(SHEET_NAMES.TARIFF_RULES, COL.TARIFF_RULES.TARIF_ID, 'TRF');
      sheet.appendRow([
        tId, String(payload.serviceId), String(payload.zonaId || 'ALL'),
        Number(payload.tarifDasar || 0), Number(payload.tarifPerKm || 0), Number(payload.tarifPerMenit || 0),
        Number(payload.tarifMinimum || 0), Number(payload.biayaTambahan || 0), Number(payload.tarifWaktuSibukPersen || 0),
        komisi, drvPct, Number(payload.targetHarianDriver || 0), Number(payload.bonusTarget || 0), now,
        Number(payload.biayaPenumpangTambahan || 0)
      ]);
      appendAuditLog_(sessionUser.userId, sessionUser.adminSubRole, 'TARIF', 'TAMBAH', tId + ' Komisi=' + komisi + '%');
      return { tarifId: tId };
    } else {
      var rows = getAllRows_(SHEET_NAMES.TARIFF_RULES);
      for (var i = 0; i < rows.length; i++) {
        if (String(rows[i][COL.TARIFF_RULES.TARIF_ID]) === String(payload.tarifId)) {
          sheet.getRange(i + 2, 2, 1, 14).setValues([[
            String(payload.serviceId), String(payload.zonaId || 'ALL'),
            Number(payload.tarifDasar || 0), Number(payload.tarifPerKm || 0), Number(payload.tarifPerMenit || 0),
            Number(payload.tarifMinimum || 0), Number(payload.biayaTambahan || 0), Number(payload.tarifWaktuSibukPersen || 0),
            komisi, drvPct, Number(payload.targetHarianDriver || 0), Number(payload.bonusTarget || 0), now,
            Number(payload.biayaPenumpangTambahan || 0)
          ]]);
          appendAuditLog_(sessionUser.userId, sessionUser.adminSubRole, 'TARIF', 'EDIT', payload.tarifId + ' Komisi=' + komisi + '%');
          return { tarifId: payload.tarifId };
        }
      }
      throw new Error('Aturan tarif tidak ditemukan.');
    }
  } finally {
    lock.releaseLock();
  }
}

// --- KEUANGAN & PENCAIRAN ---
function adminListTransactions_(payload) {
  var trxs = getAllRows_(SHEET_NAMES.TRANSACTIONS);
  var payouts = getAllRows_(SHEET_NAMES.PAYOUT_REQUESTS);
  var orders = getAllRows_(SHEET_NAMES.ORDERS);
  var users = getAllRows_(SHEET_NAMES.USERS);
  var usrMap = {};
  for (var u = 0; u < users.length; u++) usrMap[String(users[u][COL.USERS.USER_ID])] = mapUserRow_(users[u], u + 2);

  var qrisPending = [];
  for (var o = orders.length - 1; o >= 0; o--) {
    if (String(orders[o][COL.ORDERS.STATUS_BAYAR]) === 'MENUNGGU_VERIFIKASI_QRIS') {
      qrisPending.push(enrichOrderDetail_(mapOrderRow_(orders[o], o + 2)));
    }
  }

  var payoutItems = [];
  for (var p = payouts.length - 1; p >= 0; p--) {
    var uid = String(payouts[p][COL.PAYOUT_REQUESTS.DRIVER_USER_ID]);
    payoutItems.push({
      payoutId: String(payouts[p][COL.PAYOUT_REQUESTS.PAYOUT_ID]),
      driverUserId: uid,
      driverNama: usrMap[uid] ? usrMap[uid].namaLengkap : uid,
      nominal: Number(payouts[p][COL.PAYOUT_REQUESTS.NOMINAL] || 0),
      bankAtauEwallet: String(payouts[p][COL.PAYOUT_REQUESTS.BANK_ATAU_EWALLET]),
      nomorRekening: String(payouts[p][COL.PAYOUT_REQUESTS.NOMOR_REKENING]),
      namaPemilik: String(payouts[p][COL.PAYOUT_REQUESTS.NAMA_PEMILIK]),
      status: String(payouts[p][COL.PAYOUT_REQUESTS.STATUS]),
      catatanAdmin: String(payouts[p][COL.PAYOUT_REQUESTS.CATATAN_ADMIN] || ''),
      createdAt: String(payouts[p][COL.PAYOUT_REQUESTS.CREATED_AT])
    });
  }

  var search = String((payload && payload.search) || '').toLowerCase();
  var limit = Number((payload && payload.limit) || 30);
  var offset = Number((payload && payload.offset) || 0);
  var trxItems = [];
  for (var i = trxs.length - 1; i >= 0; i--) {
    var tUid = String(trxs[i][COL.TRANSACTIONS.USER_ID]);
    var obj = {
      trxId: String(trxs[i][COL.TRANSACTIONS.TRX_ID]),
      userId: tUid,
      userNama: usrMap[tUid] ? usrMap[tUid].namaLengkap : tUid,
      orderId: String(trxs[i][COL.TRANSACTIONS.ORDER_ID]),
      jenisTrx: String(trxs[i][COL.TRANSACTIONS.JENIS_TRX]),
      arah: String(trxs[i][COL.TRANSACTIONS.ARAH]),
      nominal: Number(trxs[i][COL.TRANSACTIONS.NOMINAL] || 0),
      metode: String(trxs[i][COL.TRANSACTIONS.METODE]),
      statusRekonsiliasi: String(trxs[i][COL.TRANSACTIONS.STATUS_REKONSILIASI]),
      keterangan: String(trxs[i][COL.TRANSACTIONS.KETERANGAN]),
      createdAt: String(trxs[i][COL.TRANSACTIONS.CREATED_AT])
    };
    if (search && (obj.trxId + ' ' + obj.orderId + ' ' + obj.userNama + ' ' + obj.jenisTrx).toLowerCase().indexOf(search) === -1) continue;
    trxItems.push(obj);
  }

  return {
    total: trxItems.length,
    transactions: trxItems.slice(offset, offset + limit),
    payouts: payoutItems,
    qrisPending: qrisPending
  };
}

function adminFinanceAction_(sessionUser, payload) {
  var lock = LockService.getScriptLock();
  lock.waitLock(APP_CONSTANTS.LOCK_WAIT_MS);
  try {
    var act = payload.actionType;
    var now = new Date().toISOString();

    if (act === 'VERIFY_QRIS') {
      var detail = orderGetDetail_(sessionUser, payload.orderId);
      var ord = detail.order;
      var oSh = getDb().getSheetByName(SHEET_NAMES.ORDERS);
      if (payload.approve) {
        oSh.getRange(ord.rowNum, COL.ORDERS.STATUS_BAYAR + 1).setValue('LUNAS');
        if (ord.statusOrder === 'SELESAI' && detail.driver) {
          adjustUserWallet_(detail.driver.userId, ord.pendapatanDriver, ord.orderId, 'PENDAPATAN_NON_TUNAI', 'KREDIT', 'QRIS', 'QRIS diverifikasi admin untuk ' + ord.orderId);
        }
        createNotification_(ord.passengerId, 'PENUMPANG', 'Pembayaran QRIS Lunas', 'Pembayaran QRIS pesanan ' + ord.orderId + ' telah diverifikasi.', 'FINANCE', ord.orderId);
      } else {
        oSh.getRange(ord.rowNum, COL.ORDERS.STATUS_BAYAR + 1).setValue('DITOLAK_QRIS');
        createNotification_(ord.passengerId, 'PENUMPANG', 'Bukti QRIS Ditolak', 'Mohon unggah ulang bukti bayar QRIS yang valid untuk ' + ord.orderId, 'FINANCE', ord.orderId);
      }
      appendAuditLog_(sessionUser.userId, sessionUser.adminSubRole, 'KEUANGAN', 'VERIFY_QRIS', ord.orderId + ' approve=' + payload.approve);
    } else if (act === 'PROCESS_PAYOUT') {
      var pRows = getAllRows_(SHEET_NAMES.PAYOUT_REQUESTS);
      var pSh = getDb().getSheetByName(SHEET_NAMES.PAYOUT_REQUESTS);
      for (var i = 0; i < pRows.length; i++) {
        if (String(pRows[i][COL.PAYOUT_REQUESTS.PAYOUT_ID]) === String(payload.payoutId)) {
          var statusNow = String(pRows[i][COL.PAYOUT_REQUESTS.STATUS]);
          if (statusNow !== 'MENUNGGU') throw new Error('Permintaan pencairan sudah diproses sebelumnya.');
          var driverUserId = String(pRows[i][COL.PAYOUT_REQUESTS.DRIVER_USER_ID]);
          var nominal = Number(pRows[i][COL.PAYOUT_REQUESTS.NOMINAL] || 0);
          var newStatus = payload.approve ? 'DISETUJUI' : 'DITOLAK';
          pSh.getRange(i + 2, COL.PAYOUT_REQUESTS.STATUS + 1).setValue(newStatus);
          pSh.getRange(i + 2, COL.PAYOUT_REQUESTS.CATATAN_ADMIN + 1).setValue(sanitizeInput_(payload.catatan || ''));
          pSh.getRange(i + 2, COL.PAYOUT_REQUESTS.PROCESSED_BY + 1).setValue(sessionUser.userId);
          pSh.getRange(i + 2, COL.PAYOUT_REQUESTS.PROCESSED_AT + 1).setValue(now);

          if (!payload.approve) {
            adjustUserWallet_(driverUserId, nominal, payload.payoutId, 'PENGEMBALIAN_PENCAIRAN', 'KREDIT', 'SISTEM', 'Pencairan ditolak, saldo dikembalikan');
          }
          createNotification_(driverUserId, 'DRIVER', 'Status Pencairan Saldo: ' + newStatus, 'Pengajuan ' + payload.payoutId + ' Rp ' + nominal + ' ' + newStatus, 'FINANCE', payload.payoutId);
          appendAuditLog_(sessionUser.userId, sessionUser.adminSubRole, 'KEUANGAN', 'PAYOUT_' + newStatus, payload.payoutId);
          break;
        }
      }
    } else if (act === 'ADJUST_DRIVER_BALANCE') {
      var amt = Number(payload.nominal || 0);
      if (!amt) throw new Error('Nominal harus diisi.');
      adjustUserWallet_(payload.userId, amt, '-', amt > 0 ? 'TOPUP_SALDO' : 'KOREKSI_SALDO', amt > 0 ? 'KREDIT' : 'DEBIT', 'ADMIN', sanitizeInput_(payload.keterangan || 'Penyesuaian saldo oleh admin'));
      appendAuditLog_(sessionUser.userId, sessionUser.adminSubRole, 'KEUANGAN', 'ADJUST_SALDO', payload.userId + ' delta=' + amt);
    } else if (act === 'REFUND_ORDER') {
      var dRef = orderGetDetail_(sessionUser, payload.orderId);
      var refundAmt = Number(payload.nominal || dRef.order.totalTarif);
      adjustUserWallet_(dRef.order.passengerId, refundAmt, dRef.order.orderId, 'REFUND', 'KREDIT', 'SISTEM', sanitizeInput_(payload.keterangan || 'Refund perjalanan ' + dRef.order.orderId));
      getDb().getSheetByName(SHEET_NAMES.ORDERS).getRange(dRef.order.rowNum, COL.ORDERS.STATUS_BAYAR + 1).setValue('REFUND');
      appendAuditLog_(sessionUser.userId, sessionUser.adminSubRole, 'KEUANGAN', 'REFUND', dRef.order.orderId + ' Rp ' + refundAmt);
    } else if (act === 'RECONCILE_TRX') {
      var tRows = getAllRows_(SHEET_NAMES.TRANSACTIONS);
      var tSh = getDb().getSheetByName(SHEET_NAMES.TRANSACTIONS);
      for (var t = 0; t < tRows.length; t++) {
        if (String(tRows[t][COL.TRANSACTIONS.TRX_ID]) === String(payload.trxId)) {
          tSh.getRange(t + 2, COL.TRANSACTIONS.STATUS_REKONSILIASI + 1).setValue('TEREKONSILIASI');
          appendAuditLog_(sessionUser.userId, sessionUser.adminSubRole, 'KEUANGAN', 'REKONSILIASI', payload.trxId);
          break;
        }
      }
    }
    return { updated: true };
  } finally {
    lock.releaseLock();
  }
}

function adminExportFinanceReport_(payload) {
  var orders = getAllRows_(SHEET_NAMES.ORDERS);
  var startDate = String((payload && payload.startDate) || '2000-01-01');
  var endDate = String((payload && payload.endDate) || '2099-12-31');
  var rowsOut = [];
  var totalTarif = 0, totalKomisi = 0, totalDriver = 0;

  for (var i = 0; i < orders.length; i++) {
    var dt = String(orders[i][COL.ORDERS.CREATED_AT] || '').substring(0, 10);
    if (dt < startDate || dt > endDate) continue;
    var rowObj = {
      orderId: String(orders[i][COL.ORDERS.ORDER_ID]),
      tanggal: dt,
      statusOrder: String(orders[i][COL.ORDERS.STATUS_ORDER]),
      metodeBayar: String(orders[i][COL.ORDERS.METODE_BAYAR]),
      statusBayar: String(orders[i][COL.ORDERS.STATUS_BAYAR]),
      totalTarif: Number(orders[i][COL.ORDERS.TOTAL_TARIF] || 0),
      komisi: Number(orders[i][COL.ORDERS.KOMISI_NOMINAL] || 0),
      pendapatanDriver: Number(orders[i][COL.ORDERS.PENDAPATAN_DRIVER] || 0)
    };
    if (rowObj.statusOrder === 'SELESAI') {
      totalTarif += rowObj.totalTarif;
      totalKomisi += rowObj.komisi;
      totalDriver += rowObj.pendapatanDriver;
    }
    rowsOut.push(rowObj);
  }
  return {
    periode: startDate + ' s/d ' + endDate,
    summary: { totalTarif: totalTarif, totalKomisi: totalKomisi, totalDriver: totalDriver, count: rowsOut.length },
    rows: rowsOut
  };
}

// --- CUSTOMER SERVICE & PENGADUAN ---
function adminListComplaints_(payload) {
  var rows = getAllRows_(SHEET_NAMES.COMPLAINTS);
  var statusFilter = String((payload && payload.status) || 'ALL');
  var items = [];
  for (var i = rows.length - 1; i >= 0; i--) {
    var st = String(rows[i][COL.COMPLAINTS.STATUS]);
    if (statusFilter !== 'ALL' && st !== statusFilter) continue;
    items.push({
      complaintId: String(rows[i][COL.COMPLAINTS.COMPLAINT_ID]),
      pelaporId: String(rows[i][COL.COMPLAINTS.PELAPOR_ID]),
      pelaporRole: String(rows[i][COL.COMPLAINTS.PELAPOR_ROLE]),
      orderId: String(rows[i][COL.COMPLAINTS.ORDER_ID]),
      kategori: String(rows[i][COL.COMPLAINTS.KATEGORI]),
      judul: String(rows[i][COL.COMPLAINTS.JUDUL]),
      deskripsi: String(rows[i][COL.COMPLAINTS.DESKRIPSI]),
      buktiUrl: String(rows[i][COL.COMPLAINTS.BUKTI_URL]),
      petugasId: String(rows[i][COL.COMPLAINTS.PETUGAS_ID]),
      balasan: String(rows[i][COL.COMPLAINTS.BALASAN]),
      status: st,
      eskalasiKe: String(rows[i][COL.COMPLAINTS.ESKALASI_KE]),
      riwayat: parseJsonSafe_(rows[i][COL.COMPLAINTS.RIWAYAT_JSON], []),
      createdAt: String(rows[i][COL.COMPLAINTS.CREATED_AT])
    });
  }
  return items;
}

function adminHandleComplaint_(sessionUser, payload) {
  var sheet = getDb().getSheetByName(SHEET_NAMES.COMPLAINTS);
  var rows = getAllRows_(SHEET_NAMES.COMPLAINTS);
  var now = new Date().toISOString();
  for (var i = 0; i < rows.length; i++) {
    if (String(rows[i][COL.COMPLAINTS.COMPLAINT_ID]) === String(payload.complaintId)) {
      var rn = i + 2;
      var hist = parseJsonSafe_(rows[i][COL.COMPLAINTS.RIWAYAT_JSON], []);
      var newSt = String(payload.status || rows[i][COL.COMPLAINTS.STATUS]);
      var balasan = sanitizeInput_(payload.balasan || rows[i][COL.COMPLAINTS.BALASAN]);
      var eskalasi = String(payload.eskalasiKe || rows[i][COL.COMPLAINTS.ESKALASI_KE]);
      var petugas = String(payload.petugasId || sessionUser.userId);
      hist.push({ waktu: now, oleh: sessionUser.namaLengkap, catatan: 'Status=' + newSt + (balasan ? ' | Balasan: ' + balasan : '') });

      sheet.getRange(rn, COL.COMPLAINTS.PETUGAS_ID + 1).setValue(petugas);
      sheet.getRange(rn, COL.COMPLAINTS.BALASAN + 1).setValue(balasan);
      sheet.getRange(rn, COL.COMPLAINTS.STATUS + 1).setValue(newSt);
      sheet.getRange(rn, COL.COMPLAINTS.ESKALASI_KE + 1).setValue(eskalasi);
      sheet.getRange(rn, COL.COMPLAINTS.RIWAYAT_JSON + 1).setValue(JSON.stringify(hist));
      sheet.getRange(rn, COL.COMPLAINTS.UPDATED_AT + 1).setValue(now);

      createNotification_(String(rows[i][COL.COMPLAINTS.PELAPOR_ID]), String(rows[i][COL.COMPLAINTS.PELAPOR_ROLE]), 'Update Pengaduan ' + payload.complaintId, 'Status: ' + newSt + '. ' + balasan, 'COMPLAINT', payload.complaintId);
      appendAuditLog_(sessionUser.userId, sessionUser.adminSubRole, 'PENGADUAN', 'TANGANI', payload.complaintId + ' -> ' + newSt);
      return { updated: true };
    }
  }
  throw new Error('Pengaduan tidak ditemukan.');
}

// --- SISTEM, RBAC ADMIN, PROMO, BANNER, BACKUP & AUDIT ---
function adminListAdmins_() {
  var rows = getAllRows_(SHEET_NAMES.USERS);
  var out = [];
  for (var i = 0; i < rows.length; i++) {
    if (String(rows[i][COL.USERS.ROLE]) === 'ADMIN') out.push(mapUserRow_(rows[i], i + 2));
  }
  return out;
}

function adminSaveAdminAccount_(sessionUser, payload) {
  var sheet = getDb().getSheetByName(SHEET_NAMES.USERS);
  var now = new Date().toISOString();
  if (!payload.userId) {
    var hp = sanitizePhone_(payload.nomorHP);
    if (findUserByPhoneAndRole_(hp, 'ADMIN')) throw new Error('Nomor HP Admin sudah terdaftar.');
    var newId = generateNextId_(SHEET_NAMES.USERS, COL.USERS.USER_ID, 'USR');
    sheet.appendRow([
      newId, 'ADMIN', String(payload.adminSubRole || 'ADMIN_OPERASIONAL'),
      sanitizeInput_(payload.namaLengkap), hp, sanitizeInput_(payload.email || ''),
      hashString_(payload.pin || '123456'), '', String(payload.statusAkun || 'AKTIF'),
      0, '{}', '{}', '[]', '[]', '', '', '', now, now, '{}'
    ]);
    writeTextCell_(sheet, sheet.getLastRow(), COL.USERS.NOMOR_HP + 1, hp);
    appendAuditLog_(sessionUser.userId, sessionUser.adminSubRole, 'SISTEM', 'TAMBAH_ADMIN', newId + ' (' + payload.adminSubRole + ')');
    return { userId: newId };
  } else {
    var u = findUserById_(payload.userId);
    if (!u || u.role !== 'ADMIN') throw new Error('Akun admin tidak ditemukan.');
    sheet.getRange(u.rowNum, COL.USERS.NAMA_LENGKAP + 1).setValue(sanitizeInput_(payload.namaLengkap));
    sheet.getRange(u.rowNum, COL.USERS.ADMIN_SUB_ROLE + 1).setValue(String(payload.adminSubRole));
    sheet.getRange(u.rowNum, COL.USERS.STATUS_AKUN + 1).setValue(String(payload.statusAkun));
    if (payload.pin) sheet.getRange(u.rowNum, COL.USERS.PIN_HASH + 1).setValue(hashString_(payload.pin));
    sheet.getRange(u.rowNum, COL.USERS.UPDATED_AT + 1).setValue(now);
    appendAuditLog_(sessionUser.userId, sessionUser.adminSubRole, 'SISTEM', 'EDIT_ADMIN', u.userId + ' (' + payload.adminSubRole + ')');
    return { userId: u.userId };
  }
}

function adminListPromos_() {
  var rows = getAllRows_(SHEET_NAMES.PROMOS_BANNERS);
  return rows.map(function(r) {
    return {
      itemId: String(r[COL.PROMOS_BANNERS.ITEM_ID]),
      tipe: String(r[COL.PROMOS_BANNERS.TIPE]),
      judul: String(r[COL.PROMOS_BANNERS.JUDUL]),
      kodeVoucher: String(r[COL.PROMOS_BANNERS.KODE_VOUCHER]),
      diskonPersen: Number(r[COL.PROMOS_BANNERS.DISKON_PERSEN] || 0),
      diskonMax: Number(r[COL.PROMOS_BANNERS.DISKON_MAX] || 0),
      targetRole: String(r[COL.PROMOS_BANNERS.TARGET_ROLE]),
      gambarUrl: String(r[COL.PROMOS_BANNERS.GAMBAR_URL]),
      konten: String(r[COL.PROMOS_BANNERS.KONTEN]),
      berlakuSampai: String(r[COL.PROMOS_BANNERS.BERLAKU_SAMPAI]),
      statusAktif: String(r[COL.PROMOS_BANNERS.STATUS_AKTIF])
    };
  });
}

function adminSavePromo_(sessionUser, payload) {
  var sheet = getDb().getSheetByName(SHEET_NAMES.PROMOS_BANNERS);
  var now = new Date().toISOString();
  if (!payload.itemId) {
    var id = generateSimpleId_(SHEET_NAMES.PROMOS_BANNERS, COL.PROMOS_BANNERS.ITEM_ID, payload.tipe === 'BANNER' ? 'BNR' : 'PRM');
    sheet.appendRow([
      id, String(payload.tipe || 'VOUCHER'), sanitizeInput_(payload.judul),
      sanitizeInput_(payload.kodeVoucher || '').toUpperCase(), Number(payload.diskonPersen || 0),
      Number(payload.diskonMax || 0), String(payload.targetRole || 'PENUMPANG'),
      sanitizeInput_(payload.gambarUrl || ''), sanitizeInput_(payload.konten || ''),
      String(payload.berlakuSampai || '2027-12-31'), String(payload.statusAktif || 'AKTIF'), now
    ]);
    appendAuditLog_(sessionUser.userId, sessionUser.adminSubRole, 'PROMO', 'TAMBAH', id);
    return { itemId: id };
  } else {
    var rows = getAllRows_(SHEET_NAMES.PROMOS_BANNERS);
    for (var i = 0; i < rows.length; i++) {
      if (String(rows[i][COL.PROMOS_BANNERS.ITEM_ID]) === String(payload.itemId)) {
        sheet.getRange(i + 2, 2, 1, 10).setValues([[
          String(payload.tipe || 'VOUCHER'), sanitizeInput_(payload.judul),
          sanitizeInput_(payload.kodeVoucher || '').toUpperCase(), Number(payload.diskonPersen || 0),
          Number(payload.diskonMax || 0), String(payload.targetRole || 'PENUMPANG'),
          sanitizeInput_(payload.gambarUrl || ''), sanitizeInput_(payload.konten || ''),
          String(payload.berlakuSampai || '2027-12-31'), String(payload.statusAktif || 'AKTIF')
        ]]);
        appendAuditLog_(sessionUser.userId, sessionUser.adminSubRole, 'PROMO', 'EDIT', payload.itemId);
        return { itemId: payload.itemId };
      }
    }
    throw new Error('Promo/Banner tidak ditemukan.');
  }
}

function adminGetSettingsAndLogs_(payload) {
  var settings = getSettingsMap_();
  var props = PropertiesService.getScriptProperties();
  var auditRows = getAllRows_(SHEET_NAMES.AUDIT_LOGS);
  var logs = [];
  for (var i = auditRows.length - 1; i >= 0 && logs.length < 60; i--) {
    logs.push({
      auditId: String(auditRows[i][COL.AUDIT_LOGS.AUDIT_ID]),
      actorId: String(auditRows[i][COL.AUDIT_LOGS.ACTOR_ID]),
      actorRole: String(auditRows[i][COL.AUDIT_LOGS.ACTOR_ROLE]),
      modul: String(auditRows[i][COL.AUDIT_LOGS.MODUL]),
      aksi: String(auditRows[i][COL.AUDIT_LOGS.AKSI]),
      detail: String(auditRows[i][COL.AUDIT_LOGS.DETAIL]),
      createdAt: String(auditRows[i][COL.AUDIT_LOGS.CREATED_AT])
    });
  }
  return {
    settings: settings,
    secretsConfigured: {
      waGateway: Boolean(props.getProperty('WA_GATEWAY_TOKEN')),
      gmapsKey: Boolean(props.getProperty('GOOGLE_MAPS_API_KEY')),
      paymentGateway: Boolean(props.getProperty('PAYMENT_GATEWAY_KEY'))
    },
    auditLogs: logs,
    spreadsheetUrl: getDb().getUrl()
  };
}

function adminSaveSettings_(sessionUser, payload) {
  var sheet = getDb().getSheetByName(SHEET_NAMES.APP_SETTINGS);
  var rows = getAllRows_(SHEET_NAMES.APP_SETTINGS);
  var now = new Date().toISOString();
  var updates = payload.settings || {};

  var keys = Object.keys(updates);
  for (var k = 0; k < keys.length; k++) {
    var key = keys[k];
    var rawVal = updates[key];
    var val = (key === 'CS_WHATSAPP') ? sanitizePhone_(rawVal) : sanitizeInput_(rawVal);
    var found = false;
    for (var i = 0; i < rows.length; i++) {
      if (String(rows[i][COL.APP_SETTINGS.KEY]) === key) {
        writeTextCell_(sheet, i + 2, COL.APP_SETTINGS.VALUE + 1, val);
        sheet.getRange(i + 2, COL.APP_SETTINGS.UPDATED_AT + 1).setValue(now);
        found = true;
        break;
      }
    }
    if (!found) {
      sheet.appendRow([key, val, 'Pengaturan sistem', now]);
      writeTextCell_(sheet, sheet.getLastRow(), COL.APP_SETTINGS.VALUE + 1, val);
    }
  }

  // Simpan API key/token sensitif secara aman ke Script Properties (bukan di sheet)
  var props = PropertiesService.getScriptProperties();
  if (payload.secrets) {
    if (payload.secrets.waGatewayUrl) props.setProperty('WA_GATEWAY_URL', String(payload.secrets.waGatewayUrl).trim());
    if (payload.secrets.waGatewayToken) props.setProperty('WA_GATEWAY_TOKEN', String(payload.secrets.waGatewayToken).trim());
    if (payload.secrets.gmapsKey) props.setProperty('GOOGLE_MAPS_API_KEY', String(payload.secrets.gmapsKey).trim());
    if (payload.secrets.paymentGatewayKey) props.setProperty('PAYMENT_GATEWAY_KEY', String(payload.secrets.paymentGatewayKey).trim());
  }

  appendAuditLog_(sessionUser.userId, sessionUser.adminSubRole, 'SISTEM', 'SIMPAN_PENGATURAN', 'Update pengaturan umum & keamanan');
  return { saved: true };
}

function adminBackupDatabase_(sessionUser) {
  var ss = getDb();
  var file = DriveApp.getFileById(ss.getId());
  var folder = ensureDriveFolder_(APP_CONSTANTS.BACKUP_FOLDER_NAME);
  var stamp = Utilities.formatDate(new Date(), 'Asia/Jayapura', 'yyyyMMdd_HHmmss');
  var copy = file.makeCopy('Backup_PIGI_HALTIM_' + stamp, folder);
  appendAuditLog_(sessionUser.userId, sessionUser.adminSubRole, 'SISTEM', 'BACKUP', 'Backup dibuat: ' + copy.getName());
  return {
    fileName: copy.getName(),
    url: copy.getUrl()
  };
}

function adminBroadcastNotification_(sessionUser, payload) {
  var targetRole = String(payload.targetRole || 'ALL');
  var judul = sanitizeInput_(payload.judul);
  var pesan = sanitizeInput_(payload.pesan);
  if (!judul || !pesan) throw new Error('Judul dan pesan pengumuman wajib diisi.');
  createNotification_('ALL', targetRole, judul, pesan, 'ANNOUNCEMENT', '');
  appendAuditLog_(sessionUser.userId, sessionUser.adminSubRole, 'NOTIFIKASI', 'BROADCAST', targetRole + ': ' + judul);
  return { sent: true };
}
