/**
 * ============================================================================
 * PIGI HALTIM - financeService.gs
 * Penyelesaian Pembayaran Tunai/QRIS/Gateway, Dompet Kredit Driver,
 * Pencairan Saldo, Bonus Target, Riwayat Transaksi, dan Pengaduan (CS).
 * ============================================================================
 */

function adjustUserWallet_(userId, amountDelta, orderId, jenisTrx, arah, metode, keterangan) {
  var user = findUserById_(userId);
  if (!user) throw new Error('User dompet tidak ditemukan.');
  var newSaldo = Number(user.saldoDompet || 0) + Number(amountDelta);
  var usrSheet = getDb().getSheetByName(SHEET_NAMES.USERS);
  usrSheet.getRange(user.rowNum, COL.USERS.SALDO_DOMPET + 1).setValue(newSaldo);
  usrSheet.getRange(user.rowNum, COL.USERS.UPDATED_AT + 1).setValue(new Date().toISOString());

  var trxId = generateNextId_(SHEET_NAMES.TRANSACTIONS, COL.TRANSACTIONS.TRX_ID, 'TRX');
  getDb().getSheetByName(SHEET_NAMES.TRANSACTIONS).appendRow([
    trxId, userId, orderId || '-', jenisTrx, arah, Math.abs(Number(amountDelta)),
    metode || 'SISTEM', 'TERCATAT', sanitizeInput_(keterangan), new Date().toISOString()
  ]);
  return { trxId: trxId, newSaldo: newSaldo };
}

function financeSettleCompletedOrder_(ord, detail) {
  var ordSheet = getDb().getSheetByName(SHEET_NAMES.ORDERS);
  var driverUserId = detail.driver ? detail.driver.userId : '';

  if (ord.metodeBayar === 'TUNAI') {
    ordSheet.getRange(ord.rowNum, COL.ORDERS.STATUS_BAYAR + 1).setValue('LUNAS');
    // Catat transaksi pembayaran penumpang (Tunai langsung ke driver)
    var trxPass = generateNextId_(SHEET_NAMES.TRANSACTIONS, COL.TRANSACTIONS.TRX_ID, 'TRX');
    getDb().getSheetByName(SHEET_NAMES.TRANSACTIONS).appendRow([
      trxPass, ord.passengerId, ord.orderId, 'PEMBAYARAN_TRIP', 'DEBIT',
      ord.totalTarif, 'TUNAI', 'REKONSILIASI_OTOMATIS', 'Pembayaran tunai langsung ke driver', new Date().toISOString()
    ]);

    // Potong komisi aplikasi dari dompet kredit driver
    if (driverUserId && ord.komisiNominal > 0) {
      adjustUserWallet_(driverUserId, -ord.komisiNominal, ord.orderId, 'KOMISI_TUNAI', 'DEBIT', 'SALDO_DRIVER', 'Potongan komisi aplikasi order tunai ' + ord.orderId);
    }
  } else {
    // Non-Tunai (QRIS / Gateway): jika sudah lunas, kreditkan pendapatan bersih ke saldo driver
    if (ord.statusBayar === 'LUNAS' && driverUserId) {
      adjustUserWallet_(driverUserId, ord.pendapatanDriver, ord.orderId, 'PENDAPATAN_NON_TUNAI', 'KREDIT', ord.metodeBayar, 'Pendapatan bersih trip ' + ord.orderId);
    }
  }

  // Cek pencapaian target harian driver untuk bonus otomatis
  if (driverUserId && detail.driver) {
    checkAndAwardDailyBonus_(driverUserId, detail.driver.driverId, ord.serviceId, ord.zonaId);
  }
}

function checkAndAwardDailyBonus_(driverUserId, driverId, serviceId, zonaId) {
  var rule = findTariffRule_(serviceId, zonaId);
  if (!rule.targetHarianDriver || rule.targetHarianDriver <= 0 || !rule.bonusTarget || rule.bonusTarget <= 0) return;

  var todayPrefix = Utilities.formatDate(new Date(), 'Asia/Jayapura', 'yyyy-MM-dd');
  var ordRows = getAllRows_(SHEET_NAMES.ORDERS);
  var grossToday = 0;
  for (var i = 0; i < ordRows.length; i++) {
    if (String(ordRows[i][COL.ORDERS.DRIVER_ID]) === driverId &&
        String(ordRows[i][COL.ORDERS.STATUS_ORDER]) === 'SELESAI' &&
        String(ordRows[i][COL.ORDERS.CREATED_AT]).indexOf(todayPrefix) === 0) {
      grossToday += Number(ordRows[i][COL.ORDERS.TOTAL_TARIF] || 0);
    }
  }
  if (grossToday < rule.targetHarianDriver) return;

  // Pastikan bonus hari ini belum pernah diberikan
  var trxRows = getAllRows_(SHEET_NAMES.TRANSACTIONS);
  for (var t = 0; t < trxRows.length; t++) {
    if (String(trxRows[t][COL.TRANSACTIONS.USER_ID]) === driverUserId &&
        String(trxRows[t][COL.TRANSACTIONS.JENIS_TRX]) === 'BONUS_INSENTIF' &&
        String(trxRows[t][COL.TRANSACTIONS.CREATED_AT]).indexOf(todayPrefix) === 0) {
      return;
    }
  }
  adjustUserWallet_(driverUserId, rule.bonusTarget, 'TARGET-' + todayPrefix, 'BONUS_INSENTIF', 'KREDIT', 'SISTEM', 'Bonus target harian tercapai (' + todayPrefix + ')');
  createNotification_(driverUserId, 'DRIVER', 'Bonus Target Tercapai!', 'Selamat! Anda meraih bonus insentif harian Rp ' + rule.bonusTarget, 'FINANCE', '');
}

function financeSubmitPaymentProof_(sessionUser, payload) {
  var lock = LockService.getScriptLock();
  lock.waitLock(APP_CONSTANTS.LOCK_WAIT_MS);
  try {
    var detail = orderGetDetail_(sessionUser, payload.orderId);
    var ord = detail.order;
    if (ord.passengerId !== sessionUser.userId) throw new Error('Akses ditolak.');

    var sheet = getDb().getSheetByName(SHEET_NAMES.ORDERS);
    var metode = String(payload.metodeBayar || ord.metodeBayar);
    var now = new Date().toISOString();

    sheet.getRange(ord.rowNum, COL.ORDERS.METODE_BAYAR + 1).setValue(metode);
    if (payload.buktiBayarUrl) {
      sheet.getRange(ord.rowNum, COL.ORDERS.BUKTI_BAYAR_URL + 1).setValue(sanitizeInput_(payload.buktiBayarUrl));
    }

    if (metode === 'PAYMENT_GATEWAY') {
      var settings = getSettingsMap_();
      if (settings.PAYMENT_GATEWAY_ENABLED !== 'YA') {
        throw new Error('Payment Gateway sedang tidak aktif. Silakan pilih QRIS atau Tunai.');
      }
      sheet.getRange(ord.rowNum, COL.ORDERS.STATUS_BAYAR + 1).setValue('LUNAS');
      var trxId = generateNextId_(SHEET_NAMES.TRANSACTIONS, COL.TRANSACTIONS.TRX_ID, 'TRX');
      getDb().getSheetByName(SHEET_NAMES.TRANSACTIONS).appendRow([
        trxId, sessionUser.userId, ord.orderId, 'PEMBAYARAN_TRIP', 'DEBIT',
        ord.totalTarif, 'PAYMENT_GATEWAY', 'REKONSILIASI_OTOMATIS', 'Pembayaran via Payment Gateway (' + sanitizeInput_(payload.refGateway || 'PG') + ')', now
      ]);
      if (ord.statusOrder === 'SELESAI' && detail.driver) {
        adjustUserWallet_(detail.driver.userId, ord.pendapatanDriver, ord.orderId, 'PENDAPATAN_NON_TUNAI', 'KREDIT', 'PAYMENT_GATEWAY', 'Pendapatan bersih trip ' + ord.orderId);
      }
    } else if (metode === 'QRIS') {
      sheet.getRange(ord.rowNum, COL.ORDERS.STATUS_BAYAR + 1).setValue('MENUNGGU_VERIFIKASI_QRIS');
      var trxQris = generateNextId_(SHEET_NAMES.TRANSACTIONS, COL.TRANSACTIONS.TRX_ID, 'TRX');
      getDb().getSheetByName(SHEET_NAMES.TRANSACTIONS).appendRow([
        trxQris, sessionUser.userId, ord.orderId, 'PEMBAYARAN_TRIP', 'DEBIT',
        ord.totalTarif, 'QRIS', 'MENUNGGU_VERIFIKASI', 'Bukti QRIS diunggah penumpang', now
      ]);
      createNotification_('ALL', 'ADMIN', 'Verifikasi Bukti QRIS', 'Pesanan ' + ord.orderId + ' mengunggah bukti bayar QRIS Rp ' + ord.totalTarif, 'FINANCE', ord.orderId);
    }

    sheet.getRange(ord.rowNum, COL.ORDERS.UPDATED_AT + 1).setValue(now);
    return orderGetDetail_(sessionUser, ord.orderId);
  } finally {
    lock.releaseLock();
  }
}

function financeGetUserTransactions_(sessionUser, payload) {
  var rows = getAllRows_(SHEET_NAMES.TRANSACTIONS);
  var limit = Number((payload && payload.limit) || 30);
  var offset = Number((payload && payload.offset) || 0);
  var items = [];
  for (var i = rows.length - 1; i >= 0; i--) {
    if (String(rows[i][COL.TRANSACTIONS.USER_ID]) === sessionUser.userId) {
      items.push({
        trxId: String(rows[i][COL.TRANSACTIONS.TRX_ID]),
        orderId: String(rows[i][COL.TRANSACTIONS.ORDER_ID]),
        jenisTrx: String(rows[i][COL.TRANSACTIONS.JENIS_TRX]),
        arah: String(rows[i][COL.TRANSACTIONS.ARAH]),
        nominal: Number(rows[i][COL.TRANSACTIONS.NOMINAL] || 0),
        metode: String(rows[i][COL.TRANSACTIONS.METODE]),
        statusRekonsiliasi: String(rows[i][COL.TRANSACTIONS.STATUS_REKONSILIASI]),
        keterangan: String(rows[i][COL.TRANSACTIONS.KETERANGAN]),
        createdAt: String(rows[i][COL.TRANSACTIONS.CREATED_AT])
      });
    }
  }
  return { total: items.length, items: items.slice(offset, offset + limit) };
}

function financeGetDriverEarnings_(sessionUser, payload) {
  var profile = getDriverProfileByUserId_(sessionUser.userId);
  if (!profile) throw new Error('Profil driver tidak ditemukan.');
  var periode = String((payload && payload.periode) || 'HARIAN'); // HARIAN | MINGGUAN | BULANAN
  var now = new Date();
  var todayStr = Utilities.formatDate(now, 'Asia/Jayapura', 'yyyy-MM-dd');
  var monthStr = todayStr.substring(0, 7);
  var weekAgoMs = now.getTime() - 7 * 24 * 60 * 60 * 1000;

  var ordRows = getAllRows_(SHEET_NAMES.ORDERS);
  var kotor = 0, komisi = 0, bersih = 0, tip = 0, tripCount = 0;

  for (var i = 0; i < ordRows.length; i++) {
    if (String(ordRows[i][COL.ORDERS.DRIVER_ID]) !== profile.driverId) continue;
    if (String(ordRows[i][COL.ORDERS.STATUS_ORDER]) !== 'SELESAI') continue;
    var dt = String(ordRows[i][COL.ORDERS.CREATED_AT] || '');
    var include = false;
    if (periode === 'HARIAN' && dt.indexOf(todayStr) === 0) include = true;
    else if (periode === 'MINGGUAN' && new Date(dt).getTime() >= weekAgoMs) include = true;
    else if (periode === 'BULANAN' && dt.indexOf(monthStr) === 0) include = true;

    if (include) {
      tripCount++;
      kotor += Number(ordRows[i][COL.ORDERS.TOTAL_TARIF] || 0);
      komisi += Number(ordRows[i][COL.ORDERS.KOMISI_NOMINAL] || 0);
      bersih += Number(ordRows[i][COL.ORDERS.PENDAPATAN_DRIVER] || 0);
      tip += Number(ordRows[i][COL.ORDERS.TIP_DRIVER] || 0);
    }
  }

  var rule = findTariffRule_(profile.serviceId, profile.zonaAktifId || 'ALL');
  var trxRows = getAllRows_(SHEET_NAMES.TRANSACTIONS);
  var bonusTotal = 0;
  for (var t = 0; t < trxRows.length; t++) {
    if (String(trxRows[t][COL.TRANSACTIONS.USER_ID]) === sessionUser.userId &&
        String(trxRows[t][COL.TRANSACTIONS.JENIS_TRX]) === 'BONUS_INSENTIF') {
      bonusTotal += Number(trxRows[t][COL.TRANSACTIONS.NOMINAL] || 0);
    }
  }

  return {
    periode: periode,
    tripCount: tripCount,
    pendapatanKotor: kotor,
    komisiAplikasi: komisi,
    pendapatanBersih: bersih,
    totalTip: tip,
    bonusInsentif: bonusTotal,
    saldoDompet: sessionUser.saldoDompet,
    targetHarianDriver: rule.targetHarianDriver || 0,
    bonusTarget: rule.bonusTarget || 0
  };
}

function financeRequestPayout_(sessionUser, payload) {
  var lock = LockService.getScriptLock();
  lock.waitLock(APP_CONSTANTS.LOCK_WAIT_MS);
  try {
    var freshUser = findUserById_(sessionUser.userId);
    var nominal = Math.round(Number(payload.nominal || 0));
    if (nominal < 10000) throw new Error('Minimal pencairan saldo adalah Rp 10.000.');
    if (nominal > freshUser.saldoDompet) throw new Error('Saldo Anda (Rp ' + freshUser.saldoDompet + ') tidak mencukupi.');

    var bank = sanitizeInput_(payload.bankAtauEwallet);
    var rek = sanitizeInput_(payload.nomorRekening);
    var pemilik = sanitizeInput_(payload.namaPemilik);
    if (!bank || !rek || !pemilik) throw new Error('Data rekening / e-wallet tujuan wajib lengkap.');

    var payoutId = generateNextId_(SHEET_NAMES.PAYOUT_REQUESTS, COL.PAYOUT_REQUESTS.PAYOUT_ID, 'PAY');
    var now = new Date().toISOString();

    // Potong saldo sementara ke status MENUNGGU agar tidak double-withdraw
    adjustUserWallet_(freshUser.userId, -nominal, payoutId, 'PENGAJUAN_PENCAIRAN', 'DEBIT', bank, 'Pengajuan pencairan saldo ke ' + bank + ' (' + rek + ')');

    getDb().getSheetByName(SHEET_NAMES.PAYOUT_REQUESTS).appendRow([
      payoutId, freshUser.userId, nominal, bank, rek, pemilik,
      'MENUNGGU', 'Menunggu persetujuan Admin Keuangan', '', now, ''
    ]);
    createNotification_('ALL', 'ADMIN', 'Permintaan Pencairan Saldo', freshUser.namaLengkap + ' mengajukan pencairan Rp ' + nominal, 'FINANCE', payoutId);
    return { payoutId: payoutId, status: 'MENUNGGU', saldoBaru: freshUser.saldoDompet - nominal };
  } finally {
    lock.releaseLock();
  }
}

function financeGetDriverPayouts_(sessionUser, payload) {
  var rows = getAllRows_(SHEET_NAMES.PAYOUT_REQUESTS);
  var out = [];
  for (var i = rows.length - 1; i >= 0; i--) {
    if (String(rows[i][COL.PAYOUT_REQUESTS.DRIVER_USER_ID]) === sessionUser.userId) {
      out.push({
        payoutId: String(rows[i][COL.PAYOUT_REQUESTS.PAYOUT_ID]),
        nominal: Number(rows[i][COL.PAYOUT_REQUESTS.NOMINAL] || 0),
        bankAtauEwallet: String(rows[i][COL.PAYOUT_REQUESTS.BANK_ATAU_EWALLET]),
        nomorRekening: String(rows[i][COL.PAYOUT_REQUESTS.NOMOR_REKENING]),
        namaPemilik: String(rows[i][COL.PAYOUT_REQUESTS.NAMA_PEMILIK]),
        status: String(rows[i][COL.PAYOUT_REQUESTS.STATUS]),
        catatanAdmin: String(rows[i][COL.PAYOUT_REQUESTS.CATATAN_ADMIN] || ''),
        createdAt: String(rows[i][COL.PAYOUT_REQUESTS.CREATED_AT]),
        processedAt: String(rows[i][COL.PAYOUT_REQUESTS.PROCESSED_AT] || '')
      });
    }
  }
  return out;
}

function complaintSubmit_(sessionUser, payload) {
  var lock = LockService.getScriptLock();
  lock.waitLock(APP_CONSTANTS.LOCK_WAIT_MS);
  try {
    var cmpId = generateNextId_(SHEET_NAMES.COMPLAINTS, COL.COMPLAINTS.COMPLAINT_ID, 'CMP');
    var now = new Date().toISOString();
    var hist = [{ waktu: now, oleh: sessionUser.namaLengkap, catatan: 'Pengaduan dibuat' }];
    getDb().getSheetByName(SHEET_NAMES.COMPLAINTS).appendRow([
      cmpId, sessionUser.userId, sessionUser.role, sanitizeInput_(payload.orderId || '-'),
      sanitizeInput_(payload.kategori || 'UMUM'), sanitizeInput_(payload.judul),
      sanitizeInput_(payload.deskripsi), sanitizeInput_(payload.buktiUrl || ''),
      '', '', 'TERBUKA', '-', JSON.stringify(hist), now, now
    ]);
    createNotification_('ALL', 'ADMIN', 'Pengaduan Baru ' + cmpId, '[' + sessionUser.role + '] ' + sanitizeInput_(payload.judul), 'COMPLAINT', cmpId);
    return { complaintId: cmpId, status: 'TERBUKA' };
  } finally {
    lock.releaseLock();
  }
}

function complaintGetForUser_(sessionUser, payload) {
  var rows = getAllRows_(SHEET_NAMES.COMPLAINTS);
  var out = [];
  for (var i = rows.length - 1; i >= 0; i--) {
    if (String(rows[i][COL.COMPLAINTS.PELAPOR_ID]) === sessionUser.userId) {
      out.push({
        complaintId: String(rows[i][COL.COMPLAINTS.COMPLAINT_ID]),
        orderId: String(rows[i][COL.COMPLAINTS.ORDER_ID]),
        kategori: String(rows[i][COL.COMPLAINTS.KATEGORI]),
        judul: String(rows[i][COL.COMPLAINTS.JUDUL]),
        deskripsi: String(rows[i][COL.COMPLAINTS.DESKRIPSI]),
        buktiUrl: String(rows[i][COL.COMPLAINTS.BUKTI_URL]),
        balasan: String(rows[i][COL.COMPLAINTS.BALASAN]),
        status: String(rows[i][COL.COMPLAINTS.STATUS]),
        eskalasiKe: String(rows[i][COL.COMPLAINTS.ESKALASI_KE]),
        riwayat: parseJsonSafe_(rows[i][COL.COMPLAINTS.RIWAYAT_JSON], []),
        createdAt: String(rows[i][COL.COMPLAINTS.CREATED_AT])
      });
    }
  }
  return out;
}
