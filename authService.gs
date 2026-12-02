/**
 * ============================================================================
 * PIGI HALTIM - authService.gs
 * Autentikasi Nomor HP, Verifikasi OTP Fleksibel, Sesi Otomatis, Profil,
 * Lokasi Tersimpan, Kontak Darurat, dan Notifikasi Pengguna.
 * ============================================================================
 */

function getPublicBootstrapData_(shareToken) {
  var services = getActiveServices_();
  var zones = getActiveZones_();
  var promos = getActivePromos_('ALL');
  var settings = getSettingsMap_();

  var sharedTrip = null;
  if (shareToken) {
    try {
      sharedTrip = orderGetByShareToken_(shareToken);
    } catch (e) {
      sharedTrip = null;
    }
  }

  var csWaClean = sanitizePhone_(settings.CS_WHATSAPP || '081270202911') || '081270202911';

  return {
    appName: settings.APP_NAME || 'PIGI HALTIM',
    appVersion: settings.APP_VERSION || APP_CONSTANTS.DEFAULT_APP_VERSION,
    copyrightText: settings.COPYRIGHT_TEXT || APP_CONSTANTS.COPYRIGHT_TEXT,
    emergencyPhone: settings.EMERGENCY_PHONE || '110',
    csWhatsapp: csWaClean,
    csWhatsappIntl: toWaInternational_(csWaClean),
    qrisStaticUrl: settings.QRIS_STATIC_URL || '',
    qrisMerchantName: settings.QRIS_MERCHANT_NAME || 'PIGI HALTIM OFFICIAL',
    paymentGatewayEnabled: settings.PAYMENT_GATEWAY_ENABLED === 'YA',
    allowDestinationChange: settings.ALLOW_DESTINATION_CHANGE !== 'TIDAK',
    otpMode: settings.OTP_MODE || 'FLEKSIBEL',
    services: services,
    zones: zones,
    banners: promos.filter(function(p) { return p.tipe === 'BANNER'; }),
    vouchers: promos.filter(function(p) { return p.tipe === 'VOUCHER'; }),
    sharedTrip: sharedTrip
  };
}

function getUserBySessionToken_(token) {
  if (!token) return null;
  var rows = getAllRows_(SHEET_NAMES.USERS);
  for (var i = 0; i < rows.length; i++) {
    if (String(rows[i][COL.USERS.SESSION_TOKEN]) === String(token)) {
      return mapUserRow_(rows[i], i + 2);
    }
  }
  return null;
}

function findUserByPhoneAndRole_(hp, role) {
  var cleanHp = sanitizePhone_(hp);
  var rows = getAllRows_(SHEET_NAMES.USERS);
  for (var i = 0; i < rows.length; i++) {
    var rowHp = sanitizePhone_(rows[i][COL.USERS.NOMOR_HP]);
    var rowRole = String(rows[i][COL.USERS.ROLE]);
    if (rowHp === cleanHp && (!role || rowRole === role)) {
      return mapUserRow_(rows[i], i + 2);
    }
  }
  return null;
}

function findUserById_(userId) {
  var rows = getAllRows_(SHEET_NAMES.USERS);
  for (var i = 0; i < rows.length; i++) {
    if (String(rows[i][COL.USERS.USER_ID]) === String(userId)) {
      return mapUserRow_(rows[i], i + 2);
    }
  }
  return null;
}

function mapUserRow_(r, rowNum) {
  return {
    rowNum: rowNum,
    userId: String(r[COL.USERS.USER_ID]),
    role: String(r[COL.USERS.ROLE]),
    adminSubRole: String(r[COL.USERS.ADMIN_SUB_ROLE] || '-'),
    namaLengkap: String(r[COL.USERS.NAMA_LENGKAP] || ''),
    nomorHP: sanitizePhone_(r[COL.USERS.NOMOR_HP] || ''),
    email: String(r[COL.USERS.EMAIL] || ''),
    fotoProfilUrl: String(r[COL.USERS.FOTO_PROFIL_URL] || ''),
    statusAkun: String(r[COL.USERS.STATUS_AKUN] || 'AKTIF'),
    saldoDompet: Number(r[COL.USERS.SALDO_DOMPET] || 0),
    alamatRumah: parseJsonSafe_(r[COL.USERS.ALAMAT_RUMAH_JSON], null),
    alamatKantor: parseJsonSafe_(r[COL.USERS.ALAMAT_KANTOR_JSON], null),
    lokasiFavorit: parseJsonSafe_(r[COL.USERS.LOKASI_FAVORIT_JSON], []),
    riwayatCari: parseJsonSafe_(r[COL.USERS.RIWAYAT_CARI_JSON], []),
    kontakDarurat: parseJsonSafe_(r[COL.USERS.KONTAK_DARURAT_JSON], { nama: '', hp: '' }),
    createdAt: String(r[COL.USERS.CREATED_AT] || ''),
    updatedAt: String(r[COL.USERS.UPDATED_AT] || '')
  };
}

function buildUserBootstrap_(user) {
  var pub = getPublicBootstrapData_('');
  var driverProfile = null;
  if (user.role === 'DRIVER') {
    driverProfile = getDriverProfileByUserId_(user.userId);
  }
  return {
    user: user,
    driverProfile: driverProfile,
    bootstrap: pub
  };
}

function authRegisterPassenger_(payload) {
  var lock = LockService.getScriptLock();
  lock.waitLock(APP_CONSTANTS.LOCK_WAIT_MS);
  try {
    var hp = sanitizePhone_(payload.nomorHP);
    var nama = sanitizeInput_(payload.namaLengkap);
    var email = sanitizeInput_(payload.email);
    var pin = String(payload.pin || '123456');

    if (!hp || hp.length < 9) throw new Error('Nomor HP tidak valid.');
    if (!nama) throw new Error('Nama lengkap wajib diisi.');
    if (pin.length < 4) throw new Error('PIN keamanan minimal 4 digit.');

    var existing = findUserByPhoneAndRole_(hp, 'PENUMPANG');
    if (existing) throw new Error('Nomor HP sudah terdaftar sebagai Penumpang. Silakan login.');

    var sheet = getDb().getSheetByName(SHEET_NAMES.USERS);
    var userId = generateNextId_(SHEET_NAMES.USERS, COL.USERS.USER_ID, 'USR');
    var now = new Date().toISOString();
    var otp = String(Math.floor(100000 + Math.random() * 900000));
    var expiry = new Date(Date.now() + 10 * 60 * 1000).toISOString();

    sheet.appendRow([
      userId, 'PENUMPANG', '-', nama, hp, email, hashString_(pin), '', 'AKTIF', 0,
      '{}', '{}', '[]', '[]', otp, expiry, '', now, now,
      JSON.stringify({ nama: '', hp: '' })
    ]);
    writeTextCell_(sheet, sheet.getLastRow(), COL.USERS.NOMOR_HP + 1, hp);

    var dispatchInfo = dispatchOtpMessage_(hp, email, nama, otp);
    return {
      userId: userId,
      nomorHP: hp,
      otpDispatchedVia: dispatchInfo.via,
      otpPreview: dispatchInfo.previewCode,
      message: 'Registrasi berhasil! Masukkan kode OTP untuk verifikasi nomor HP.'
    };
  } finally {
    lock.releaseLock();
  }
}

function authRequestOtp_(payload) {
  var hp = sanitizePhone_(payload.nomorHP);
  var role = String(payload.role || 'PENUMPANG');
  if (!hp || hp.length < 9) throw new Error('Nomor HP tidak valid.');

  var user = findUserByPhoneAndRole_(hp, role);
  if (!user) throw new Error('Nomor HP belum terdaftar pada mode ' + role + '. Silakan daftar terlebih dahulu.');
  if (user.statusAkun === 'DIBLOKIR' || user.statusAkun === 'NONAKTIF') {
    throw new Error('Akun berstatus ' + user.statusAkun + '.');
  }

  var otp = String(Math.floor(100000 + Math.random() * 900000));
  var expiry = new Date(Date.now() + 10 * 60 * 1000).toISOString();
  var sheet = getDb().getSheetByName(SHEET_NAMES.USERS);
  sheet.getRange(user.rowNum, COL.USERS.OTP_CODE + 1).setValue(otp);
  sheet.getRange(user.rowNum, COL.USERS.OTP_EXPIRY + 1).setValue(expiry);

  var dispatchInfo = dispatchOtpMessage_(hp, user.email, user.namaLengkap, otp);
  return {
    nomorHP: hp,
    role: role,
    otpDispatchedVia: dispatchInfo.via,
    otpPreview: dispatchInfo.previewCode,
    message: 'Kode OTP telah dikirim (' + dispatchInfo.via + ').'
  };
}

function dispatchOtpMessage_(hp, email, nama, otp) {
  var settings = getSettingsMap_();
  var mode = settings.OTP_MODE || 'FLEKSIBEL';
  var props = PropertiesService.getScriptProperties();
  var waUrl = props.getProperty('WA_GATEWAY_URL') || '';
  var waToken = props.getProperty('WA_GATEWAY_TOKEN') || '';
  var via = [];

  if (waUrl && waToken) {
    try {
      UrlFetchApp.fetch(waUrl, {
        method: 'post',
        contentType: 'application/json',
        headers: { Authorization: waToken },
        payload: JSON.stringify({
          target: hp,
          message: 'Kode OTP PIGI HALTIM Anda: *' + otp + '*. Berlaku 10 menit. Jangan bagikan ke siapapun.'
        }),
        muteHttpExceptions: true
      });
      via.push('WhatsApp Gateway');
    } catch (e) {}
  }

  if (email && email.indexOf('@') > 0 && (mode === 'EMAIL' || mode === 'FLEKSIBEL')) {
    try {
      MailApp.sendEmail({
        to: email,
        subject: 'Kode OTP PIGI HALTIM',
        body: 'Halo ' + nama + ',\n\nKode OTP verifikasi Anda: ' + otp + '\nBerlaku selama 10 menit.\n\nSalam,\nPIGI HALTIM'
      });
      via.push('Email');
    } catch (e) {}
  }

  var previewCode = '';
  if (mode === 'FLEKSIBEL' || via.length === 0) {
    via.push('Notifikasi Layar');
    previewCode = otp;
  }

  return {
    via: via.join(' & '),
    previewCode: previewCode
  };
}

function authVerifyOtpLogin_(payload) {
  var lock = LockService.getScriptLock();
  lock.waitLock(APP_CONSTANTS.LOCK_WAIT_MS);
  try {
    var hp = sanitizePhone_(payload.nomorHP);
    var role = String(payload.role || 'PENUMPANG');
    var otpInput = String(payload.otp || '').trim();
    var user = findUserByPhoneAndRole_(hp, role);
    if (!user) throw new Error('Akun tidak ditemukan.');

    var sheet = getDb().getSheetByName(SHEET_NAMES.USERS);
    var storedOtp = String(sheet.getRange(user.rowNum, COL.USERS.OTP_CODE + 1).getValue() || '');
    var expiryStr = String(sheet.getRange(user.rowNum, COL.USERS.OTP_EXPIRY + 1).getValue() || '');

    if (!storedOtp || storedOtp !== otpInput) {
      throw new Error('Kode OTP salah.');
    }
    if (expiryStr && new Date(expiryStr).getTime() < Date.now()) {
      throw new Error('Kode OTP sudah kedaluwarsa. Silakan kirim ulang OTP.');
    }

    var token = Utilities.getUuid();
    var now = new Date().toISOString();
    sheet.getRange(user.rowNum, COL.USERS.OTP_CODE + 1).setValue('');
    sheet.getRange(user.rowNum, COL.USERS.SESSION_TOKEN + 1).setValue(token);
    sheet.getRange(user.rowNum, COL.USERS.UPDATED_AT + 1).setValue(now);

    var freshUser = findUserById_(user.userId);
    var res = buildUserBootstrap_(freshUser);
    res.sessionToken = token;
    return res;
  } finally {
    lock.releaseLock();
  }
}

function authLoginWithPin_(payload) {
  var lock = LockService.getScriptLock();
  lock.waitLock(APP_CONSTANTS.LOCK_WAIT_MS);
  try {
    var hp = sanitizePhone_(payload.nomorHP);
    var role = String(payload.role || 'PENUMPANG');
    var pin = String(payload.pin || '');

    var user = findUserByPhoneAndRole_(hp, role);
    if (!user) throw new Error('Nomor HP belum terdaftar pada mode ' + role + '.');
    if (user.statusAkun === 'DIBLOKIR' || user.statusAkun === 'NONAKTIF') {
      throw new Error('Akun berstatus ' + user.statusAkun + '.');
    }

    var sheet = getDb().getSheetByName(SHEET_NAMES.USERS);
    var storedHash = String(sheet.getRange(user.rowNum, COL.USERS.PIN_HASH + 1).getValue() || '');
    if (storedHash !== hashString_(pin)) {
      throw new Error('PIN keamanan tidak sesuai.');
    }

    var token = Utilities.getUuid();
    sheet.getRange(user.rowNum, COL.USERS.SESSION_TOKEN + 1).setValue(token);
    sheet.getRange(user.rowNum, COL.USERS.UPDATED_AT + 1).setValue(new Date().toISOString());

    var freshUser = findUserById_(user.userId);
    var res = buildUserBootstrap_(freshUser);
    res.sessionToken = token;
    return res;
  } finally {
    lock.releaseLock();
  }
}

function authLogout_(token) {
  if (!token) return { loggedOut: true };
  var user = getUserBySessionToken_(token);
  if (user) {
    var sheet = getDb().getSheetByName(SHEET_NAMES.USERS);
    sheet.getRange(user.rowNum, COL.USERS.SESSION_TOKEN + 1).setValue('');
  }
  return { loggedOut: true };
}

function authUpdateProfile_(sessionUser, payload) {
  var sheet = getDb().getSheetByName(SHEET_NAMES.USERS);
  var now = new Date().toISOString();
  if (payload.namaLengkap !== undefined) {
    sheet.getRange(sessionUser.rowNum, COL.USERS.NAMA_LENGKAP + 1).setValue(sanitizeInput_(payload.namaLengkap));
  }
  if (payload.email !== undefined) {
    sheet.getRange(sessionUser.rowNum, COL.USERS.EMAIL + 1).setValue(sanitizeInput_(payload.email));
  }
  if (payload.nomorHP !== undefined) {
    var newHp = sanitizePhone_(payload.nomorHP);
    if (newHp && newHp.length >= 9) {
      var dup = findUserByPhoneAndRole_(newHp, sessionUser.role);
      if (dup && dup.userId !== sessionUser.userId) {
        throw new Error('Nomor HP sudah digunakan oleh akun lain.');
      }
      writeTextCell_(sheet, sessionUser.rowNum, COL.USERS.NOMOR_HP + 1, newHp);
    }
  }
  if (payload.fotoProfilUrl !== undefined) {
    sheet.getRange(sessionUser.rowNum, COL.USERS.FOTO_PROFIL_URL + 1).setValue(sanitizeInput_(payload.fotoProfilUrl));
  }
  if (payload.kontakDarurat !== undefined) {
    sheet.getRange(sessionUser.rowNum, COL.USERS.KONTAK_DARURAT_JSON + 1).setValue(JSON.stringify({
      nama: sanitizeInput_(payload.kontakDarurat.nama || ''),
      hp: sanitizePhone_(payload.kontakDarurat.hp || '')
    }));
  }
  sheet.getRange(sessionUser.rowNum, COL.USERS.UPDATED_AT + 1).setValue(now);

  if (sessionUser.role === 'DRIVER' && payload.alamatLengkap !== undefined) {
    var drv = getDriverProfileByUserId_(sessionUser.userId);
    if (drv) {
      getDb().getSheetByName(SHEET_NAMES.DRIVER_PROFILES)
        .getRange(drv.rowNum, COL.DRIVER_PROFILES.ALAMAT_LENGKAP + 1)
        .setValue(sanitizeInput_(payload.alamatLengkap));
    }
  }
  return findUserById_(sessionUser.userId);
}

function authUpdatePin_(sessionUser, payload) {
  var sheet = getDb().getSheetByName(SHEET_NAMES.USERS);
  var oldHash = String(sheet.getRange(sessionUser.rowNum, COL.USERS.PIN_HASH + 1).getValue() || '');
  if (payload.oldPin && oldHash !== hashString_(payload.oldPin)) {
    throw new Error('PIN lama tidak cocok.');
  }
  var newPin = String(payload.newPin || '');
  if (newPin.length < 4) throw new Error('PIN baru minimal 4 digit.');
  sheet.getRange(sessionUser.rowNum, COL.USERS.PIN_HASH + 1).setValue(hashString_(newPin));
  if (payload.revokeSessions) {
    sheet.getRange(sessionUser.rowNum, COL.USERS.SESSION_TOKEN + 1).setValue(Utilities.getUuid());
  }
  sheet.getRange(sessionUser.rowNum, COL.USERS.UPDATED_AT + 1).setValue(new Date().toISOString());
  return { updated: true };
}

function authUpdateSavedLocation_(sessionUser, payload) {
  var sheet = getDb().getSheetByName(SHEET_NAMES.USERS);
  var type = payload.type; // 'RUMAH' | 'KANTOR' | 'FAVORIT_ADD' | 'FAVORIT_DEL' | 'RIWAYAT_ADD'
  var locObj = payload.location || {};
  var cleanLoc = {
    label: sanitizeInput_(locObj.label || ''),
    lat: Number(locObj.lat || 0),
    lng: Number(locObj.lng || 0)
  };

  if (type === 'RUMAH') {
    sheet.getRange(sessionUser.rowNum, COL.USERS.ALAMAT_RUMAH_JSON + 1).setValue(JSON.stringify(cleanLoc));
  } else if (type === 'KANTOR') {
    sheet.getRange(sessionUser.rowNum, COL.USERS.ALAMAT_KANTOR_JSON + 1).setValue(JSON.stringify(cleanLoc));
  } else if (type === 'FAVORIT_ADD') {
    var favs = sessionUser.lokasiFavorit || [];
    favs.unshift(cleanLoc);
    if (favs.length > 15) favs = favs.slice(0, 15);
    sheet.getRange(sessionUser.rowNum, COL.USERS.LOKASI_FAVORIT_JSON + 1).setValue(JSON.stringify(favs));
  } else if (type === 'FAVORIT_DEL') {
    var favsDel = (sessionUser.lokasiFavorit || []).filter(function(_, idx) { return idx !== Number(payload.index); });
    sheet.getRange(sessionUser.rowNum, COL.USERS.LOKASI_FAVORIT_JSON + 1).setValue(JSON.stringify(favsDel));
  } else if (type === 'RIWAYAT_ADD') {
    var hist = (sessionUser.riwayatCari || []).filter(function(item) { return item.label !== cleanLoc.label; });
    hist.unshift(cleanLoc);
    if (hist.length > 10) hist = hist.slice(0, 10);
    sheet.getRange(sessionUser.rowNum, COL.USERS.RIWAYAT_CARI_JSON + 1).setValue(JSON.stringify(hist));
  }
  sheet.getRange(sessionUser.rowNum, COL.USERS.UPDATED_AT + 1).setValue(new Date().toISOString());
  return findUserById_(sessionUser.userId);
}

function getUserNotifications_(sessionUser, payload) {
  var rows = getAllRows_(SHEET_NAMES.NOTIFICATIONS);
  var items = [];
  for (var i = rows.length - 1; i >= 0; i--) {
    var uid = String(rows[i][COL.NOTIFICATIONS.USER_ID]);
    var targetRole = String(rows[i][COL.NOTIFICATIONS.TARGET_ROLE]);
    var matchUser = (uid === sessionUser.userId);
    var matchRole = (uid === 'ALL' && (targetRole === 'ALL' || targetRole === sessionUser.role));
    if (matchUser || matchRole) {
      items.push({
        notifId: String(rows[i][COL.NOTIFICATIONS.NOTIF_ID]),
        judul: String(rows[i][COL.NOTIFICATIONS.JUDUL]),
        pesan: String(rows[i][COL.NOTIFICATIONS.PESAN]),
        tipe: String(rows[i][COL.NOTIFICATIONS.TIPE]),
        refId: String(rows[i][COL.NOTIFICATIONS.REF_ID]),
        dibaca: String(rows[i][COL.NOTIFICATIONS.DIBACA]) === 'YA',
        createdAt: String(rows[i][COL.NOTIFICATIONS.CREATED_AT])
      });
    }
  }
  var limit = Number((payload && payload.limit) || 30);
  return items.slice(0, limit);
}

function markNotificationRead_(sessionUser, notifId) {
  var sheet = getDb().getSheetByName(SHEET_NAMES.NOTIFICATIONS);
  if (sheet.getLastRow() <= 1) return { updated: true };
  var vals = sheet.getRange(2, 1, sheet.getLastRow() - 1, sheet.getLastColumn()).getValues();
  for (var i = 0; i < vals.length; i++) {
    var uid = String(vals[i][COL.NOTIFICATIONS.USER_ID]);
    var id = String(vals[i][COL.NOTIFICATIONS.NOTIF_ID]);
    if ((notifId === 'ALL' && uid === sessionUser.userId) || (id === notifId && (uid === sessionUser.userId || uid === 'ALL'))) {
      sheet.getRange(i + 2, COL.NOTIFICATIONS.DIBACA + 1).setValue('YA');
    }
  }
  return { updated: true };
}
