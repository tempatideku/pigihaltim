/**
 * ============================================================================
 * PIGI HALTIM - code.gs
 * Entry point Web App, Include HTML Modular, API Dispatcher, ID Generator
 * Anti-Tabrakan (LockService), Sanitasi Input, dan Helper Database Index-Based.
 * ============================================================================
 */

function doGet(e) {
  ensureInitializedOnce_();
  var template = HtmlService.createTemplateFromFile('index');
  template.shareToken = (e && e.parameter && e.parameter.track) ? sanitizeInput_(e.parameter.track) : '';
  return template.evaluate()
    .setTitle('PIGI HALTIM - Transportasi Digital Halmahera Timur')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL)
    .addMetaTag('viewport', 'width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no');
}

/**
 * Endpoint JSON API untuk frontend eksternal (Vercel) menggunakan POST text/plain
 * agar terhindar dari CORS preflight OPTIONS pada Google Apps Script.
 */
function doPost(e) {
  var result;
  try {
    ensureInitializedOnce_();
    var raw = (e && e.postData && e.postData.contents) ? e.postData.contents : '{}';
    var req = JSON.parse(raw);
    result = apiDispatch(req.action, req.payload || {});
  } catch (err) {
    result = {
      ok: false,
      error: err && err.message ? err.message : String(err)
    };
  }
  return ContentService
    .createTextOutput(JSON.stringify(result))
    .setMimeType(ContentService.MimeType.JSON);
}

function include(filename) {
  return HtmlService.createHtmlOutputFromFile(filename).getContent();
}

function ensureInitializedOnce_() {
  var ss = getDb();
  if (!ss.getSheetByName(SHEET_NAMES.USERS)) {
    setupDatabase();
    return;
  }
  var props = PropertiesService.getScriptProperties();
  if (props.getProperty('APP_BUILD_SIGNATURE') !== APP_CONSTANTS.APP_BUILD_SIGNATURE) {
    var lock = LockService.getScriptLock();
    if (lock.tryLock(5000)) {
      try {
        repairPhoneColumnsAndSyncVersion_(ss);
      } finally {
        lock.releaseLock();
      }
    }
  }
}

/**
 * Dispatcher API Terpusat untuk seluruh panggilan google.script.run dari Frontend.
 */
function apiDispatch(action, payload) {
  try {
    ensureInitializedOnce_();
    payload = payload || {};
    var token = payload.sessionToken || '';
    var sessionUser = token ? getUserBySessionToken_(token) : null;

    switch (action) {
      // --- PUBLIC / AUTH ---
      case 'getPublicBootstrap':
        return okRes_(getPublicBootstrapData_(payload.shareToken || ''));
      case 'requestOtp':
        return okRes_(authRequestOtp_(payload));
      case 'verifyOtpLogin':
        return okRes_(authVerifyOtpLogin_(payload));
      case 'loginWithPin':
        return okRes_(authLoginWithPin_(payload));
      case 'registerPassenger':
        return okRes_(authRegisterPassenger_(payload));
      case 'registerDriverOnline':
        return okRes_(driverRegisterOnline_(payload));
      case 'getSessionProfile':
        requireSession_(sessionUser);
        return okRes_(buildUserBootstrap_(sessionUser));
      case 'logout':
        return okRes_(authLogout_(token));
      case 'trackSharedTrip':
        return okRes_(orderGetByShareToken_(payload.shareToken));

      // --- PROFILE & NOTIFICATIONS ---
      case 'updateProfile':
        requireSession_(sessionUser);
        return okRes_(authUpdateProfile_(sessionUser, payload));
      case 'updateSecurityPin':
        requireSession_(sessionUser);
        return okRes_(authUpdatePin_(sessionUser, payload));
      case 'updateSavedLocation':
        requireSession_(sessionUser);
        return okRes_(authUpdateSavedLocation_(sessionUser, payload));
      case 'getNotifications':
        requireSession_(sessionUser);
        return okRes_(getUserNotifications_(sessionUser, payload));
      case 'markNotificationRead':
        requireSession_(sessionUser);
        return okRes_(markNotificationRead_(sessionUser, payload.notifId));
      case 'uploadMedia':
        requireSession_(sessionUser);
        return okRes_(uploadMediaToDrive_(payload.base64Data, payload.fileName, payload.folderTag));
      case 'uploadPublicMedia':
        // Untuk upload dokumen saat registrasi driver sebelum login penuh
        return okRes_(uploadMediaToDrive_(payload.base64Data, payload.fileName, payload.folderTag || 'REG'));

      // --- MAP & ZONE ---
      case 'searchPlaces':
        return okRes_(mapSearchPlaces_(payload.query, sessionUser, payload.refLat, payload.refLng));
      case 'estimateTrip':
        requireSession_(sessionUser);
        return okRes_(orderEstimateTrip_(payload));
      case 'getNearbyDrivers':
        requireSession_(sessionUser);
        return okRes_(mapGetNearbyDrivers_(payload));

      // --- PASSENGER ORDERS ---
      case 'createOrder':
        requireSession_(sessionUser);
        return okRes_(orderCreate_(sessionUser, payload));
      case 'getActiveOrder':
        requireSession_(sessionUser);
        return okRes_(orderGetActiveForUser_(sessionUser));
      case 'getOrderDetail':
        requireSession_(sessionUser);
        return okRes_(orderGetDetail_(sessionUser, payload.orderId));
      case 'cancelOrder':
        requireSession_(sessionUser);
        return okRes_(orderCancel_(sessionUser, payload));
      case 'updateOrderDestination':
        requireSession_(sessionUser);
        return okRes_(orderUpdateDestination_(sessionUser, payload));
      case 'triggerSos':
        requireSession_(sessionUser);
        return okRes_(orderTriggerSos_(sessionUser, payload));
      case 'submitPaymentProof':
        requireSession_(sessionUser);
        return okRes_(financeSubmitPaymentProof_(sessionUser, payload));
      case 'rateDriver':
        requireSession_(sessionUser);
        return okRes_(orderRateDriver_(sessionUser, payload));
      case 'getOrderHistory':
        requireSession_(sessionUser);
        return okRes_(orderGetHistory_(sessionUser, payload));
      case 'getUserTransactions':
        requireSession_(sessionUser);
        return okRes_(financeGetUserTransactions_(sessionUser, payload));
      case 'sendOrderChat':
        requireSession_(sessionUser);
        return okRes_(orderSendChat_(sessionUser, payload));
      case 'getOrderChats':
        requireSession_(sessionUser);
        return okRes_(orderGetChats_(sessionUser, payload.orderId));
      case 'submitComplaint':
        requireSession_(sessionUser);
        return okRes_(complaintSubmit_(sessionUser, payload));
      case 'getUserComplaints':
        requireSession_(sessionUser);
        return okRes_(complaintGetForUser_(sessionUser, payload));

      // --- DRIVER OPERATIONS ---
      case 'getDriverDashboard':
        requireRole_(sessionUser, ['DRIVER']);
        return okRes_(driverGetDashboard_(sessionUser));
      case 'resubmitDriverDocuments':
        requireRole_(sessionUser, ['DRIVER']);
        return okRes_(driverResubmitDocuments_(sessionUser, payload));
      case 'requestVehicleChange':
        requireRole_(sessionUser, ['DRIVER']);
        return okRes_(driverRequestVehicleChange_(sessionUser, payload));
      case 'toggleDriverOnline':
        requireRole_(sessionUser, ['DRIVER']);
        return okRes_(driverToggleOnline_(sessionUser, payload));
      case 'updateDriverLocation':
        requireRole_(sessionUser, ['DRIVER']);
        return okRes_(driverUpdateLocation_(sessionUser, payload));
      case 'pollDriverIncomingOrders':
        requireRole_(sessionUser, ['DRIVER']);
        return okRes_(driverPollIncomingOrders_(sessionUser));
      case 'respondOrderOffer':
        requireRole_(sessionUser, ['DRIVER']);
        return okRes_(driverRespondOrder_(sessionUser, payload));
      case 'advanceDriverOrderStatus':
        requireRole_(sessionUser, ['DRIVER']);
        return okRes_(driverAdvanceOrderStatus_(sessionUser, payload));
      case 'ratePassengerByDriver':
        requireRole_(sessionUser, ['DRIVER']);
        return okRes_(driverRatePassenger_(sessionUser, payload));
      case 'getDriverEarnings':
        requireRole_(sessionUser, ['DRIVER']);
        return okRes_(financeGetDriverEarnings_(sessionUser, payload));
      case 'requestPayout':
        requireRole_(sessionUser, ['DRIVER']);
        return okRes_(financeRequestPayout_(sessionUser, payload));
      case 'getDriverPayouts':
        requireRole_(sessionUser, ['DRIVER']);
        return okRes_(financeGetDriverPayouts_(sessionUser, payload));

      // --- ADMIN DASHBOARD ---
      case 'adminGetOverview':
        requireAdmin_(sessionUser, ['SUPER_ADMIN', 'ADMIN_OPERASIONAL', 'ADMIN_DRIVER', 'ADMIN_CS', 'ADMIN_KEUANGAN', 'ADMIN_MONITORING', 'SUPERVISOR']);
        return okRes_(adminGetOverview_(sessionUser));
      case 'adminListPassengers':
        requireAdmin_(sessionUser, ['SUPER_ADMIN', 'ADMIN_CS', 'ADMIN_OPERASIONAL', 'SUPERVISOR']);
        return okRes_(adminListPassengers_(payload));
      case 'adminSavePassenger':
        requireAdmin_(sessionUser, ['SUPER_ADMIN', 'ADMIN_CS']);
        return okRes_(adminSavePassenger_(sessionUser, payload));
      case 'adminListDrivers':
        requireAdmin_(sessionUser, ['SUPER_ADMIN', 'ADMIN_DRIVER', 'ADMIN_OPERASIONAL', 'ADMIN_MONITORING', 'SUPERVISOR']);
        return okRes_(adminListDrivers_(payload));
      case 'adminSaveDriver':
        requireAdmin_(sessionUser, ['SUPER_ADMIN', 'ADMIN_DRIVER']);
        return okRes_(adminSaveDriver_(sessionUser, payload));
      case 'adminVerifyDriverDocs':
        requireAdmin_(sessionUser, ['SUPER_ADMIN', 'ADMIN_DRIVER']);
        return okRes_(adminVerifyDriverDocs_(sessionUser, payload));
      case 'adminScheduleInspection':
        requireAdmin_(sessionUser, ['SUPER_ADMIN', 'ADMIN_DRIVER']);
        return okRes_(adminScheduleInspection_(sessionUser, payload));
      case 'adminRecordInspection':
        requireAdmin_(sessionUser, ['SUPER_ADMIN', 'ADMIN_DRIVER']);
        return okRes_(adminRecordInspection_(sessionUser, payload));
      case 'adminListOrders':
        requireAdmin_(sessionUser, ['SUPER_ADMIN', 'ADMIN_OPERASIONAL', 'ADMIN_MONITORING', 'ADMIN_CS', 'SUPERVISOR']);
        return okRes_(adminListOrders_(payload));
      case 'adminManageOrder':
        requireAdmin_(sessionUser, ['SUPER_ADMIN', 'ADMIN_OPERASIONAL']);
        return okRes_(adminManageOrder_(sessionUser, payload));
      case 'adminListZones':
        requireAdmin_(sessionUser, ['SUPER_ADMIN', 'ADMIN_OPERASIONAL', 'ADMIN_MONITORING', 'SUPERVISOR']);
        return okRes_(adminListZones_());
      case 'adminSaveZone':
        requireAdmin_(sessionUser, ['SUPER_ADMIN', 'ADMIN_OPERASIONAL']);
        return okRes_(adminSaveZone_(sessionUser, payload));
      case 'adminDeleteZone':
        requireAdmin_(sessionUser, ['SUPER_ADMIN', 'ADMIN_OPERASIONAL']);
        return okRes_(adminDeleteZone_(sessionUser, payload.zonaId));
      case 'adminListServices':
        requireAdmin_(sessionUser, ['SUPER_ADMIN', 'ADMIN_OPERASIONAL', 'SUPERVISOR']);
        return okRes_(adminListServices_());
      case 'adminSaveService':
        requireAdmin_(sessionUser, ['SUPER_ADMIN', 'ADMIN_OPERASIONAL']);
        return okRes_(adminSaveService_(sessionUser, payload));
      case 'adminListTariffs':
        requireAdmin_(sessionUser, ['SUPER_ADMIN', 'ADMIN_OPERASIONAL', 'ADMIN_KEUANGAN', 'SUPERVISOR']);
        return okRes_(adminListTariffs_());
      case 'adminSaveTariff':
        requireAdmin_(sessionUser, ['SUPER_ADMIN', 'ADMIN_OPERASIONAL', 'ADMIN_KEUANGAN']);
        return okRes_(adminSaveTariff_(sessionUser, payload));
      case 'adminListTransactions':
        requireAdmin_(sessionUser, ['SUPER_ADMIN', 'ADMIN_KEUANGAN', 'SUPERVISOR']);
        return okRes_(adminListTransactions_(payload));
      case 'adminFinanceAction':
        requireAdmin_(sessionUser, ['SUPER_ADMIN', 'ADMIN_KEUANGAN']);
        return okRes_(adminFinanceAction_(sessionUser, payload));
      case 'adminExportFinanceReport':
        requireAdmin_(sessionUser, ['SUPER_ADMIN', 'ADMIN_KEUANGAN', 'SUPERVISOR']);
        return okRes_(adminExportFinanceReport_(payload));
      case 'adminListComplaints':
        requireAdmin_(sessionUser, ['SUPER_ADMIN', 'ADMIN_CS', 'SUPERVISOR']);
        return okRes_(adminListComplaints_(payload));
      case 'adminHandleComplaint':
        requireAdmin_(sessionUser, ['SUPER_ADMIN', 'ADMIN_CS', 'SUPERVISOR']);
        return okRes_(adminHandleComplaint_(sessionUser, payload));
      case 'adminListAdmins':
        requireAdmin_(sessionUser, ['SUPER_ADMIN']);
        return okRes_(adminListAdmins_());
      case 'adminSaveAdminAccount':
        requireAdmin_(sessionUser, ['SUPER_ADMIN']);
        return okRes_(adminSaveAdminAccount_(sessionUser, payload));
      case 'adminListPromos':
        requireAdmin_(sessionUser, ['SUPER_ADMIN', 'ADMIN_OPERASIONAL']);
        return okRes_(adminListPromos_());
      case 'adminSavePromo':
        requireAdmin_(sessionUser, ['SUPER_ADMIN', 'ADMIN_OPERASIONAL']);
        return okRes_(adminSavePromo_(sessionUser, payload));
      case 'adminGetSettingsAndLogs':
        requireAdmin_(sessionUser, ['SUPER_ADMIN', 'SUPERVISOR']);
        return okRes_(adminGetSettingsAndLogs_(payload));
      case 'adminSaveSettings':
        requireAdmin_(sessionUser, ['SUPER_ADMIN']);
        return okRes_(adminSaveSettings_(sessionUser, payload));
      case 'adminBackupDatabase':
        requireAdmin_(sessionUser, ['SUPER_ADMIN']);
        return okRes_(adminBackupDatabase_(sessionUser));
      case 'adminBroadcastNotification':
        requireAdmin_(sessionUser, ['SUPER_ADMIN', 'ADMIN_OPERASIONAL', 'ADMIN_DRIVER', 'ADMIN_CS']);
        return okRes_(adminBroadcastNotification_(sessionUser, payload));

      default:
        throw new Error('Aksi API tidak dikenal: ' + action);
    }
  } catch (err) {
    return {
      ok: false,
      error: err && err.message ? err.message : String(err)
    };
  }
}

function okRes_(data) {
  return { ok: true, data: data };
}

function requireSession_(user) {
  if (!user) throw new Error('Sesi tidak valid atau telah berakhir. Silakan login kembali.');
  if (user.statusAkun === 'DIBLOKIR' || user.statusAkun === 'NONAKTIF') {
    throw new Error('Akun Anda berstatus ' + user.statusAkun + '. Hubungi Pusat Layanan PIGI HALTIM.');
  }
}

function requireRole_(user, allowedRoles) {
  requireSession_(user);
  if (allowedRoles.indexOf(user.role) === -1) {
    throw new Error('Akses ditolak: Role Anda tidak memiliki izin untuk fitur ini.');
  }
}

function requireAdmin_(user, allowedSubRoles) {
  requireSession_(user);
  if (user.role !== 'ADMIN') {
    throw new Error('Akses khusus Admin Pusat Layanan.');
  }
  if (allowedSubRoles && allowedSubRoles.indexOf(user.adminSubRole) === -1) {
    throw new Error('Role Admin (' + user.adminSubRole + ') tidak memiliki hak akses pada modul ini.');
  }
}

/**
 * Generator ID Unik Sekuensial Anti-Tabrakan: PREFIX-YYYYMMDD-XXX
 * Memindai angka urut MAX + 1 pada periode hari berjalan di bawah LockService.
 */
function generateNextId_(sheetName, idColIdx, prefix) {
  var sheet = getDb().getSheetByName(sheetName);
  var dateStr = Utilities.formatDate(new Date(), 'Asia/Jayapura', 'yyyyMMdd');
  var fullPrefix = prefix + '-' + dateStr + '-';
  var maxSeq = 0;

  if (sheet && sheet.getLastRow() > 1) {
    var vals = sheet.getRange(2, idColIdx + 1, sheet.getLastRow() - 1, 1).getValues();
    for (var i = 0; i < vals.length; i++) {
      var idVal = String(vals[i][0] || '');
      if (idVal.indexOf(fullPrefix) === 0) {
        var seqPart = parseInt(idVal.substring(fullPrefix.length), 10);
        if (!isNaN(seqPart) && seqPart > maxSeq) {
          maxSeq = seqPart;
        }
      }
    }
  }
  var nextNum = ('000' + (maxSeq + 1)).slice(-3);
  return fullPrefix + nextNum;
}

/**
 * Generator ID Non-Tanggal (misal SRV-001, ZON-001, TRF-001)
 */
function generateSimpleId_(sheetName, idColIdx, prefix) {
  var sheet = getDb().getSheetByName(sheetName);
  var fullPrefix = prefix + '-';
  var maxSeq = 0;
  if (sheet && sheet.getLastRow() > 1) {
    var vals = sheet.getRange(2, idColIdx + 1, sheet.getLastRow() - 1, 1).getValues();
    for (var i = 0; i < vals.length; i++) {
      var idVal = String(vals[i][0] || '');
      if (idVal.indexOf(fullPrefix) === 0) {
        var seqPart = parseInt(idVal.substring(fullPrefix.length), 10);
        if (!isNaN(seqPart) && seqPart > maxSeq) {
          maxSeq = seqPart;
        }
      }
    }
  }
  return fullPrefix + ('000' + (maxSeq + 1)).slice(-3);
}

/**
 * Sanitasi input agar aman dari formula injection spreadsheet dan karakter berbahaya.
 */
function sanitizeInput_(val) {
  if (val === null || val === undefined) return '';
  var s = String(val).trim();
  if (/^[=+\-@]/.test(s)) {
    s = "'" + s;
  }
  return s;
}

function sanitizePhone_(hp) {
  var digits = String(hp || '').replace(/[^0-9]/g, '');
  if (!digits) return '';
  if (digits.indexOf('62') === 0) {
    digits = '0' + digits.substring(2);
  } else if (digits.indexOf('8') === 0) {
    // Normalisasi otomatis jika sel Google Sheets sebelumnya tersimpan tanpa angka 0 di depan
    digits = '0' + digits;
  }
  return digits;
}

/**
 * Menulis nilai string ke sel Google Sheets dengan format Plain Text (@)
 * sehingga awalan angka 0 pada Nomor HP selalu tersimpan utuh tanpa hilang.
 */
function writeTextCell_(sheet, rowNum, colNum1Based, val) {
  var cell = sheet.getRange(rowNum, colNum1Based);
  cell.setNumberFormat('@');
  cell.setValue(String(val === null || val === undefined ? '' : val));
}

function toWaInternational_(hp) {
  var clean = sanitizePhone_(hp);
  if (!clean) return '6281270202911';
  if (clean.indexOf('0') === 0) return '62' + clean.substring(1);
  return clean;
}

function parseJsonSafe_(str, fallback) {
  if (!str) return fallback;
  try {
    return JSON.parse(str);
  } catch (e) {
    return fallback;
  }
}

function getAllRows_(sheetName) {
  var sheet = getDb().getSheetByName(sheetName);
  if (!sheet || sheet.getLastRow() <= 1) return [];
  return sheet.getRange(2, 1, sheet.getLastRow() - 1, sheet.getLastColumn()).getValues();
}

function getSettingsMap_() {
  var rows = getAllRows_(SHEET_NAMES.APP_SETTINGS);
  var map = {};
  for (var i = 0; i < rows.length; i++) {
    map[String(rows[i][COL.APP_SETTINGS.KEY])] = String(rows[i][COL.APP_SETTINGS.VALUE] || '');
  }
  return map;
}

function createNotification_(userId, targetRole, judul, pesan, tipe, refId) {
  var sheet = getDb().getSheetByName(SHEET_NAMES.NOTIFICATIONS);
  var notifId = generateNextId_(SHEET_NAMES.NOTIFICATIONS, COL.NOTIFICATIONS.NOTIF_ID, 'NTF');
  var now = new Date().toISOString();
  sheet.appendRow([
    notifId, userId || 'ALL', targetRole || 'ALL', sanitizeInput_(judul),
    sanitizeInput_(pesan), tipe || 'INFO', refId || '', 'TIDAK', now
  ]);
  return notifId;
}

function appendAuditLog_(actorId, actorRole, modul, aksi, detail) {
  var sheet = getDb().getSheetByName(SHEET_NAMES.AUDIT_LOGS);
  var auditId = generateNextId_(SHEET_NAMES.AUDIT_LOGS, COL.AUDIT_LOGS.AUDIT_ID, 'LOG');
  var now = new Date().toISOString();
  sheet.appendRow([
    auditId, actorId || 'SYSTEM', actorRole || 'SYSTEM',
    modul, aksi, sanitizeInput_(detail), now
  ]);
}

function uploadMediaToDrive_(base64Data, fileName, folderTag) {
  if (!base64Data) throw new Error('Data file tidak ditemukan.');
  var parts = String(base64Data).split(',');
  var meta = parts.length > 1 ? parts[0] : 'data:image/jpeg;base64';
  var b64 = parts.length > 1 ? parts[1] : parts[0];
  var mimeMatch = meta.match(/data:([^;]+);/);
  var mimeType = mimeMatch ? mimeMatch[1] : 'image/jpeg';

  var decoded = Utilities.base64Decode(b64);
  if (decoded.length > 5 * 1024 * 1024) {
    throw new Error('Ukuran file maksimal 5 MB.');
  }
  var cleanName = (folderTag ? folderTag + '_' : '') + Date.now() + '_' + String(fileName || 'upload.jpg').replace(/[^a-zA-Z0-9._-]/g, '_');
  var blob = Utilities.newBlob(decoded, mimeType, cleanName);
  var folder = ensureDriveFolder_(APP_CONSTANTS.DRIVE_FOLDER_NAME);
  var file = folder.createFile(blob);
  try {
    file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  } catch (e) {
    // Fallback jika kebijakan domain membatasi sharing publik
  }
  var fileId = file.getId();
  return {
    fileId: fileId,
    url: 'https://lh3.googleusercontent.com/d/' + fileId,
    driveLink: file.getUrl()
  };
}
