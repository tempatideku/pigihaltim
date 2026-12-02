/**
 * ============================================================================
 * PIGI HALTIM - orderService.gs
 * Estimasi Tarif, Validasi Kapasitas Dewasa & Wilayah di Backend, Pembuatan
 * Pesanan, Pencarian Driver, LockService Anti-Double-Accept, Pelacakan, Chat,
 * Perubahan Tujuan, Pembatalan, Rating/Tip, Share Trip, dan SOS Darurat.
 * ============================================================================
 */

function findTariffRule_(serviceId, zonaId) {
  var rows = getAllRows_(SHEET_NAMES.TARIFF_RULES);
  var exact = null;
  var fallback = null;
  for (var i = 0; i < rows.length; i++) {
    var sId = String(rows[i][COL.TARIFF_RULES.SERVICE_ID]);
    var zId = String(rows[i][COL.TARIFF_RULES.ZONA_ID]);
    if (sId === serviceId) {
      var obj = {
        tarifId: String(rows[i][COL.TARIFF_RULES.TARIF_ID]),
        serviceId: sId,
        zonaId: zId,
        tarifDasar: Number(rows[i][COL.TARIFF_RULES.TARIF_DASAR] || 5000),
        tarifPerKm: Number(rows[i][COL.TARIFF_RULES.TARIF_PER_KM] || 3000),
        tarifPerMenit: Number(rows[i][COL.TARIFF_RULES.TARIF_PER_MENIT] || 300),
        tarifMinimum: Number(rows[i][COL.TARIFF_RULES.TARIF_MINIMUM] || 10000),
        biayaTambahan: Number(rows[i][COL.TARIFF_RULES.BIAYA_TAMBAHAN] || 0),
        tarifWaktuSibukPersen: Number(rows[i][COL.TARIFF_RULES.TARIF_WAKTU_SIBUK_PERSEN] || 0),
        komisiAplikasiPersen: Number(rows[i][COL.TARIFF_RULES.KOMISI_APLIKASI_PERSEN] || 15),
        persentaseDriver: Number(rows[i][COL.TARIFF_RULES.PERSENTASE_DRIVER] || 85),
        targetHarianDriver: Number(rows[i][COL.TARIFF_RULES.TARGET_HARIAN_DRIVER] || 0),
        bonusTarget: Number(rows[i][COL.TARIFF_RULES.BONUS_TARGET] || 0),
        biayaPenumpangTambahan: Number(rows[i][COL.TARIFF_RULES.BIAYA_PENUMPANG_TAMBAHAN] || 0)
      };
      if (zId === zonaId) exact = obj;
      if (zId === 'ALL') fallback = obj;
    }
  }
  return exact || fallback || {
    tarifDasar: 10000, tarifPerKm: 5000, tarifPerMenit: 400, tarifMinimum: 15000,
    biayaTambahan: 0, tarifWaktuSibukPersen: 0, komisiAplikasiPersen: 15, persentaseDriver: 85,
    biayaPenumpangTambahan: 0
  };
}

function isPeakHourNow_() {
  var h = Number(Utilities.formatDate(new Date(), 'Asia/Jayapura', 'HH'));
  return (h >= 7 && h <= 9) || (h >= 16 && h <= 18);
}

function computeFareBreakdown_(service, zonaEvalPickup, zonaEvalDest, jarakKm, durasiMenit, stopsCount, kodePromo, jumlahDewasa) {
  var paxCount = Math.max(1, Number(jumlahDewasa || 1));
  var rule = findTariffRule_(service.serviceId, zonaEvalPickup.zone.zonaId);
  var dasar = rule.tarifDasar;
  var biayaJarak = Math.round(jarakKm * rule.tarifPerKm);
  var biayaWaktu = Math.round(durasiMenit * rule.tarifPerMenit);
  var tambahanStop = stopsCount > 0 ? stopsCount * 5000 : 0;
  var extraPerPax = Number(rule.biayaPenumpangTambahan || 0);
  var biayaPenumpangTambahan = (paxCount > 1 && extraPerPax > 0) ? ((paxCount - 1) * extraPerPax) : 0;
  var tambahan = rule.biayaTambahan + tambahanStop;

  var pengaliZona = Math.max(zonaEvalPickup.zone.pengaliTarif || 1, zonaEvalDest.zone.pengaliTarif || 1);
  var luarAreaSurcharge = (!zonaEvalPickup.insideAny || !zonaEvalDest.insideAny) ? 10000 : 0;

  var subtotal = dasar + biayaJarak + biayaWaktu + tambahan + biayaPenumpangTambahan + luarAreaSurcharge;
  var peakExtra = isPeakHourNow_() ? Math.round(subtotal * (rule.tarifWaktuSibukPersen / 100)) : 0;
  var afterMultiplier = Math.round((subtotal + peakExtra) * pengaliZona);
  var tarifSebelumDiskon = Math.max(rule.tarifMinimum, Math.round(afterMultiplier / 500) * 500);

  var diskon = 0;
  var promoApplied = '';
  if (kodePromo) {
    var cleanCode = String(kodePromo).trim().toUpperCase();
    var promos = getActivePromos_('PENUMPANG');
    for (var i = 0; i < promos.length; i++) {
      if (promos[i].tipe === 'VOUCHER' && String(promos[i].kodeVoucher).toUpperCase() === cleanCode) {
        var rawDisc = Math.round(tarifSebelumDiskon * (promos[i].diskonPersen / 100));
        diskon = promos[i].diskonMax > 0 ? Math.min(rawDisc, promos[i].diskonMax) : rawDisc;
        promoApplied = cleanCode;
        break;
      }
    }
  }

  var totalTarif = Math.max(0, tarifSebelumDiskon - diskon);
  var komisiNominal = Math.round(totalTarif * (rule.komisiAplikasiPersen / 100));
  var pendapatanDriver = totalTarif - komisiNominal;

  return {
    tarifId: rule.tarifId || 'DEFAULT',
    tarifDasar: dasar,
    biayaJarak: biayaJarak,
    biayaWaktu: biayaWaktu,
    biayaTambahan: tambahan,
    jumlahDewasa: paxCount,
    biayaPenumpangTambahan: biayaPenumpangTambahan,
    biayaLuarWilayah: luarAreaSurcharge,
    biayaWaktuSibuk: peakExtra,
    pengaliZona: pengaliZona,
    tarifMinimum: rule.tarifMinimum,
    subtotal: tarifSebelumDiskon,
    kodePromo: promoApplied,
    diskonNominal: diskon,
    totalTarif: totalTarif,
    komisiPersen: rule.komisiAplikasiPersen,
    komisiNominal: komisiNominal,
    pendapatanDriver: pendapatanDriver
  };
}

function orderEstimateTrip_(payload) {
  var pLat = Number(payload.pickupLat);
  var pLng = Number(payload.pickupLng);
  var dLat = Number(payload.tujuanLat);
  var dLng = Number(payload.tujuanLng);
  var jumlahDewasa = Math.max(1, Number(payload.jumlahDewasa || 1));
  var stops = Array.isArray(payload.titikSinggah) ? payload.titikSinggah : [];
  var kodePromo = payload.kodePromo || '';

  if (!pLat || !pLng || !dLat || !dLng) {
    throw new Error('Koordinat penjemputan dan tujuan wajib diisi.');
  }

  var evalPickup = validateLocationAgainstZones_(pLat, pLng);
  var evalDest = validateLocationAgainstZones_(dLat, dLng);

  var blockedMsg = '';
  if (!evalPickup.insideAny && evalPickup.zone.aturanLuarWilayah === 'TOLAK') {
    blockedMsg = evalPickup.outsideNotice;
  } else if (!evalDest.insideAny && evalDest.zone.aturanLuarWilayah === 'TOLAK') {
    blockedMsg = evalDest.outsideNotice;
  }

  var pts = [{ lat: pLat, lng: pLng }];
  for (var s = 0; s < stops.length; s++) {
    if (stops[s].lat && stops[s].lng) {
      pts.push({ lat: Number(stops[s].lat), lng: Number(stops[s].lng) });
    }
  }
  pts.push({ lat: dLat, lng: dLng });

  var route = calculateRouteMetrics_(pts);
  var services = getActiveServices_();
  var nearbyAll = mapGetNearbyDrivers_({ lat: pLat, lng: pLng, jumlahDewasa: jumlahDewasa });

  var serviceOptions = [];
  for (var i = 0; i < services.length; i++) {
    var srv = services[i];
    var eligibleCapacity = jumlahDewasa <= srv.kapasitasMaxDewasa;
    var fare = computeFareBreakdown_(srv, evalPickup, evalDest, route.jarakKm, route.durasiMenit, stops.length, kodePromo, jumlahDewasa);
    var availableDriversCount = nearbyAll.filter(function(d) { return d.serviceId === srv.serviceId; }).length;

    serviceOptions.push({
      serviceId: srv.serviceId,
      kodeLayanan: srv.kodeLayanan,
      namaLayanan: srv.namaLayanan,
      kategoriKendaraan: srv.kategoriKendaraan,
      kapasitasMaxDewasa: srv.kapasitasMaxDewasa,
      persyaratan: srv.persyaratan,
      ikonTipe: srv.ikonTipe,
      izinkanTitipSinggah: srv.izinkanTitipSinggah,
      eligibleCapacity: eligibleCapacity,
      capacityWarning: eligibleCapacity ? '' : ('Maks ' + srv.kapasitasMaxDewasa + ' penumpang dewasa'),
      availableDriversCount: availableDriversCount,
      fare: fare
    });
  }

  return {
    zonaPickup: evalPickup,
    zonaTujuan: evalDest,
    blockedByZone: Boolean(blockedMsg),
    zoneNotice: blockedMsg || (!evalPickup.insideAny ? evalPickup.outsideNotice : (!evalDest.insideAny ? evalDest.outsideNotice : '')),
    jarakKm: route.jarakKm,
    durasiMenit: route.durasiMenit,
    geometryCoords: route.geometryCoords,
    jumlahDewasa: jumlahDewasa,
    serviceOptions: serviceOptions
  };
}

function orderCreate_(sessionUser, payload) {
  var lock = LockService.getScriptLock();
  lock.waitLock(APP_CONSTANTS.LOCK_WAIT_MS);
  try {
    // Cek apakah penumpang masih punya order aktif
    var activeExisting = orderGetActiveForUser_(sessionUser);
    if (activeExisting && activeExisting.order) {
      throw new Error('Anda masih memiliki pesanan aktif (' + activeExisting.order.orderId + '). Selesaikan atau batalkan terlebih dahulu.');
    }

    var pLat = Number(payload.pickupLat);
    var pLng = Number(payload.pickupLng);
    var dLat = Number(payload.tujuanLat);
    var dLng = Number(payload.tujuanLng);
    var serviceId = String(payload.serviceId || '');
    var jumlahDewasa = Math.max(1, Number(payload.jumlahDewasa || 1));
    var stops = Array.isArray(payload.titikSinggah) ? payload.titikSinggah : [];
    var metodeBayar = String(payload.metodeBayar || 'TUNAI');

    // Validasi layanan & kapasitas di backend
    var services = getActiveServices_();
    var selectedService = null;
    for (var i = 0; i < services.length; i++) {
      if (services[i].serviceId === serviceId) {
        selectedService = services[i];
        break;
      }
    }
    if (!selectedService) throw new Error('Layanan kendaraan tidak tersedia.');
    if (jumlahDewasa > selectedService.kapasitasMaxDewasa) {
      throw new Error('Jumlah penumpang (' + jumlahDewasa + ') melebihi kapasitas maksimal ' + selectedService.namaLayanan + ' (' + selectedService.kapasitasMaxDewasa + ' dewasa).');
    }
    if (stops.length > 0 && !selectedService.izinkanTitipSinggah) {
      throw new Error('Layanan ' + selectedService.namaLayanan + ' tidak mendukung titik pemberhentian tambahan.');
    }

    // Validasi wilayah di backend
    var evalPickup = validateLocationAgainstZones_(pLat, pLng);
    var evalDest = validateLocationAgainstZones_(dLat, dLng);
    if (!evalPickup.insideAny && evalPickup.zone.aturanLuarWilayah === 'TOLAK') {
      throw new Error('Lokasi penjemputan di luar area: ' + evalPickup.outsideNotice);
    }
    if (!evalDest.insideAny && evalDest.zone.aturanLuarWilayah === 'TOLAK') {
      throw new Error('Lokasi tujuan di luar area: ' + evalDest.outsideNotice);
    }

    // Hitung ulang rute & tarif di backend
    var pts = [{ lat: pLat, lng: pLng }];
    for (var s = 0; s < stops.length; s++) {
      if (stops[s].lat && stops[s].lng) pts.push({ lat: Number(stops[s].lat), lng: Number(stops[s].lng) });
    }
    pts.push({ lat: dLat, lng: dLng });
    var route = calculateRouteMetrics_(pts);
    var fare = computeFareBreakdown_(selectedService, evalPickup, evalDest, route.jarakKm, route.durasiMenit, stops.length, payload.kodePromo || '', jumlahDewasa);

    var settings = getSettingsMap_();
    var timeoutSec = Number(settings.DRIVER_OFFER_TIMEOUT_SEC || 45);
    var offerExp = new Date(Date.now() + timeoutSec * 1000).toISOString();

    var orderId = generateNextId_(SHEET_NAMES.ORDERS, COL.ORDERS.ORDER_ID, 'ORD');
    var shareToken = Utilities.getUuid().split('-')[0].toUpperCase();
    var now = new Date().toISOString();

    var sheet = getDb().getSheetByName(SHEET_NAMES.ORDERS);
    sheet.appendRow([
      orderId, sessionUser.userId, '', selectedService.serviceId, evalPickup.zone.zonaId,
      jumlahDewasa, sanitizeInput_(payload.pickupAlamat), pLat, pLng,
      sanitizeInput_(payload.tujuanAlamat), dLat, dLng, JSON.stringify(stops),
      route.jarakKm, route.durasiMenit, JSON.stringify(fare), fare.kodePromo,
      fare.diskonNominal, fare.totalTarif, fare.komisiNominal, fare.pendapatanDriver,
      0, metodeBayar, 'BELUM_BAYAR', '', 'MENUNGGU_DRIVER', '', '', 0, '',
      shareToken, 'AMAN', offerExp, now, now, 0, ''
    ]);

    appendOrderLog_(orderId, 'BARU', 'MENUNGGU_DRIVER', sessionUser.userId, 'Pesanan dibuat oleh penumpang (' + jumlahDewasa + ' dewasa)');
    createNotification_(sessionUser.userId, 'PENUMPANG', 'Mencari Driver', 'Pesanan ' + orderId + ' sedang mencarikan driver ' + selectedService.namaLayanan + ' terdekat.', 'ORDER', orderId);

    // Notifikasi ke driver online yang sesuai layanan & kapasitas
    var nearbyDrivers = mapGetNearbyDrivers_({ lat: pLat, lng: pLng, serviceId: selectedService.serviceId, jumlahDewasa: jumlahDewasa });
    for (var nd = 0; nd < Math.min(nearbyDrivers.length, 5); nd++) {
      var drvObj = findDriverByDriverId_(nearbyDrivers[nd].driverId);
      if (drvObj) {
        createNotification_(drvObj.userId, 'DRIVER', 'Pesanan Baru ' + orderId, sanitizeInput_(payload.pickupAlamat) + ' -> ' + sanitizeInput_(payload.tujuanAlamat), 'ORDER_OFFER', orderId);
      }
    }

    return orderGetDetail_(sessionUser, orderId);
  } finally {
    lock.releaseLock();
  }
}

function appendOrderLog_(orderId, prevStatus, newStatus, actorId, note) {
  var sheet = getDb().getSheetByName(SHEET_NAMES.ORDER_LOGS);
  var logId = generateNextId_(SHEET_NAMES.ORDER_LOGS, COL.ORDER_LOGS.LOG_ID, 'OLG');
  sheet.appendRow([logId, orderId, prevStatus, newStatus, actorId, sanitizeInput_(note), new Date().toISOString()]);
}

function mapOrderRow_(r, rowNum) {
  return {
    rowNum: rowNum,
    orderId: String(r[COL.ORDERS.ORDER_ID]),
    passengerId: String(r[COL.ORDERS.PASSENGER_ID]),
    driverId: String(r[COL.ORDERS.DRIVER_ID] || ''),
    serviceId: String(r[COL.ORDERS.SERVICE_ID]),
    zonaId: String(r[COL.ORDERS.ZONA_ID]),
    jumlahDewasa: Number(r[COL.ORDERS.JUMLAH_DEWASA] || 1),
    pickupAlamat: String(r[COL.ORDERS.PICKUP_ALAMAT]),
    pickupLat: Number(r[COL.ORDERS.PICKUP_LAT]),
    pickupLng: Number(r[COL.ORDERS.PICKUP_LNG]),
    tujuanAlamat: String(r[COL.ORDERS.TUJUAN_ALAMAT]),
    tujuanLat: Number(r[COL.ORDERS.TUJUAN_LAT]),
    tujuanLng: Number(r[COL.ORDERS.TUJUAN_LNG]),
    titikSinggah: parseJsonSafe_(r[COL.ORDERS.TITIK_SINGGAH_JSON], []),
    jarakKm: Number(r[COL.ORDERS.JARAK_KM] || 0),
    durasiMenit: Number(r[COL.ORDERS.DURASI_MENIT] || 0),
    rincianBiaya: parseJsonSafe_(r[COL.ORDERS.RINCIAN_BIAYA_JSON], {}),
    kodePromo: String(r[COL.ORDERS.KODE_PROMO] || ''),
    diskonNominal: Number(r[COL.ORDERS.DISKON_NOMINAL] || 0),
    totalTarif: Number(r[COL.ORDERS.TOTAL_TARIF] || 0),
    komisiNominal: Number(r[COL.ORDERS.KOMISI_NOMINAL] || 0),
    pendapatanDriver: Number(r[COL.ORDERS.PENDAPATAN_DRIVER] || 0),
    tipDriver: Number(r[COL.ORDERS.TIP_DRIVER] || 0),
    metodeBayar: String(r[COL.ORDERS.METODE_BAYAR] || 'TUNAI'),
    statusBayar: String(r[COL.ORDERS.STATUS_BAYAR] || 'BELUM_BAYAR'),
    buktiBayarUrl: String(r[COL.ORDERS.BUKTI_BAYAR_URL] || ''),
    statusOrder: String(r[COL.ORDERS.STATUS_ORDER]),
    alasanBatal: String(r[COL.ORDERS.ALASAN_BATAL] || ''),
    dibatalkanOleh: String(r[COL.ORDERS.DIBATALKAN_OLEH] || ''),
    rating: Number(r[COL.ORDERS.RATING] || 0),
    ulasan: String(r[COL.ORDERS.ULASAN] || ''),
    shareToken: String(r[COL.ORDERS.SHARE_TOKEN] || ''),
    sosStatus: String(r[COL.ORDERS.SOS_STATUS] || 'AMAN'),
    offerExpiresAt: String(r[COL.ORDERS.OFFER_EXPIRES_AT] || ''),
    createdAt: String(r[COL.ORDERS.CREATED_AT] || ''),
    updatedAt: String(r[COL.ORDERS.UPDATED_AT] || ''),
    ratingPenumpangOlehDriver: Number(r[COL.ORDERS.RATING_PENUMPANG_OLEH_DRIVER] || 0),
    ulasanPenumpang: String(r[COL.ORDERS.ULASAN_PENUMPANG] || '')
  };
}

function enrichOrderDetail_(ord) {
  var passenger = findUserById_(ord.passengerId);
  var driverProfile = ord.driverId ? findDriverByDriverId_(ord.driverId) : null;
  var driverUser = driverProfile ? findUserById_(driverProfile.userId) : null;
  var services = getAllRows_(SHEET_NAMES.VEHICLE_SERVICES);
  var serviceInfo = null;
  for (var i = 0; i < services.length; i++) {
    if (String(services[i][COL.VEHICLE_SERVICES.SERVICE_ID]) === ord.serviceId) {
      serviceInfo = mapServiceRow_(services[i], i + 2);
      break;
    }
  }

  var etaMinutes = null;
  if (driverProfile && driverProfile.latTerakhir && driverProfile.lngTerakhir) {
    var targetLat = (ord.statusOrder === 'DITERIMA' || ord.statusOrder === 'MENUJU_PENJEMPUTAN') ? ord.pickupLat : ord.tujuanLat;
    var targetLng = (ord.statusOrder === 'DITERIMA' || ord.statusOrder === 'MENUJU_PENJEMPUTAN') ? ord.pickupLng : ord.tujuanLng;
    var dKm = haversineKm_(driverProfile.latTerakhir, driverProfile.lngTerakhir, targetLat, targetLng);
    etaMinutes = Math.max(1, Math.round((dKm * 1.25 / 30) * 60));
  }

  return {
    order: ord,
    service: serviceInfo,
    passenger: passenger ? {
      userId: passenger.userId,
      namaLengkap: passenger.namaLengkap,
      nomorHP: passenger.nomorHP,
      fotoProfilUrl: passenger.fotoProfilUrl,
      kontakDarurat: passenger.kontakDarurat
    } : null,
    driver: (driverProfile && driverUser) ? {
      driverId: driverProfile.driverId,
      userId: driverUser.userId,
      namaLengkap: driverUser.namaLengkap,
      nomorHP: driverUser.nomorHP,
      fotoProfilUrl: driverUser.fotoProfilUrl,
      ratingRata: driverProfile.ratingRata,
      totalTrip: driverProfile.totalTrip,
      kategoriKendaraan: driverProfile.kategoriKendaraan,
      merekTipe: driverProfile.merekTipe,
      warnaKendaraan: driverProfile.warnaKendaraan,
      nomorPolisi: driverProfile.nomorPolisi,
      kapasitasDewasa: driverProfile.kapasitasDewasa,
      fotoKendaraanUrl: driverProfile.fotoKendaraanUrl,
      lat: driverProfile.latTerakhir,
      lng: driverProfile.lngTerakhir,
      etaMenit: etaMinutes
    } : null
  };
}

function orderGetActiveForUser_(sessionUser) {
  var rows = getAllRows_(SHEET_NAMES.ORDERS);
  var activeStatuses = ['BARU', 'MENUNGGU_DRIVER', 'DITERIMA', 'MENUJU_PENJEMPUTAN', 'TIBA', 'BERLANGSUNG'];
  var myDriverProfile = sessionUser.role === 'DRIVER' ? getDriverProfileByUserId_(sessionUser.userId) : null;

  for (var i = rows.length - 1; i >= 0; i--) {
    var st = String(rows[i][COL.ORDERS.STATUS_ORDER]);
    if (activeStatuses.indexOf(st) === -1) continue;
    var ord = mapOrderRow_(rows[i], i + 2);
    if (sessionUser.role === 'PENUMPANG' && ord.passengerId === sessionUser.userId) {
      return enrichOrderDetail_(ord);
    }
    if (sessionUser.role === 'DRIVER' && myDriverProfile && ord.driverId === myDriverProfile.driverId) {
      return enrichOrderDetail_(ord);
    }
  }
  return null;
}

function orderGetDetail_(sessionUser, orderId) {
  var rows = getAllRows_(SHEET_NAMES.ORDERS);
  for (var i = 0; i < rows.length; i++) {
    if (String(rows[i][COL.ORDERS.ORDER_ID]) === String(orderId)) {
      var ord = mapOrderRow_(rows[i], i + 2);
      return enrichOrderDetail_(ord);
    }
  }
  throw new Error('Pesanan tidak ditemukan.');
}

function orderGetByShareToken_(shareToken) {
  if (!shareToken) return null;
  var rows = getAllRows_(SHEET_NAMES.ORDERS);
  for (var i = 0; i < rows.length; i++) {
    if (String(rows[i][COL.ORDERS.SHARE_TOKEN]) === String(shareToken)) {
      var ord = mapOrderRow_(rows[i], i + 2);
      var detail = enrichOrderDetail_(ord);
      return {
        orderId: ord.orderId,
        statusOrder: ord.statusOrder,
        pickupAlamat: ord.pickupAlamat,
        pickupLat: ord.pickupLat,
        pickupLng: ord.pickupLng,
        tujuanAlamat: ord.tujuanAlamat,
        tujuanLat: ord.tujuanLat,
        tujuanLng: ord.tujuanLng,
        driver: detail.driver ? {
          namaLengkap: detail.driver.namaLengkap,
          merekTipe: detail.driver.merekTipe,
          warnaKendaraan: detail.driver.warnaKendaraan,
          nomorPolisi: detail.driver.nomorPolisi,
          lat: detail.driver.lat,
          lng: detail.driver.lng,
          etaMenit: detail.driver.etaMenit
        } : null
      };
    }
  }
  throw new Error('Tautan pelacakan perjalanan tidak ditemukan.');
}

function orderCancel_(sessionUser, payload) {
  var lock = LockService.getScriptLock();
  lock.waitLock(APP_CONSTANTS.LOCK_WAIT_MS);
  try {
    var detail = orderGetDetail_(sessionUser, payload.orderId);
    var ord = detail.order;
    if (ord.statusOrder === 'SELESAI' || ord.statusOrder === 'DIBATALKAN') {
      throw new Error('Pesanan sudah berstatus ' + ord.statusOrder + '.');
    }
    if (sessionUser.role === 'PENUMPANG' && ord.statusOrder === 'BERLANGSUNG') {
      throw new Error('Perjalanan sedang berlangsung. Gunakan tombol Bantuan/Darurat atau hubungi Admin jika ada kendala.');
    }

    var sheet = getDb().getSheetByName(SHEET_NAMES.ORDERS);
    var prev = ord.statusOrder;
    var reason = sanitizeInput_(payload.alasan || 'Dibatalkan pengguna');
    var now = new Date().toISOString();

    sheet.getRange(ord.rowNum, COL.ORDERS.STATUS_ORDER + 1).setValue('DIBATALKAN');
    sheet.getRange(ord.rowNum, COL.ORDERS.ALASAN_BATAL + 1).setValue(reason);
    sheet.getRange(ord.rowNum, COL.ORDERS.DIBATALKAN_OLEH + 1).setValue(sessionUser.role);
    sheet.getRange(ord.rowNum, COL.ORDERS.UPDATED_AT + 1).setValue(now);

    appendOrderLog_(ord.orderId, prev, 'DIBATALKAN', sessionUser.userId, reason);
    if (detail.driver) {
      createNotification_(detail.driver.userId, 'DRIVER', 'Pesanan Dibatalkan', 'Pesanan ' + ord.orderId + ' dibatalkan: ' + reason, 'ORDER', ord.orderId);
    }
    if (detail.passenger) {
      createNotification_(detail.passenger.userId, 'PENUMPANG', 'Pesanan Dibatalkan', 'Pesanan ' + ord.orderId + ' dibatalkan: ' + reason, 'ORDER', ord.orderId);
    }
    return orderGetDetail_(sessionUser, ord.orderId);
  } finally {
    lock.releaseLock();
  }
}

function orderUpdateDestination_(sessionUser, payload) {
  var lock = LockService.getScriptLock();
  lock.waitLock(APP_CONSTANTS.LOCK_WAIT_MS);
  try {
    var settings = getSettingsMap_();
    if (settings.ALLOW_DESTINATION_CHANGE === 'TIDAK') {
      throw new Error('Perubahan tujuan saat ini dinonaktifkan oleh Admin.');
    }
    var detail = orderGetDetail_(sessionUser, payload.orderId);
    var ord = detail.order;
    if (ord.passengerId !== sessionUser.userId) throw new Error('Tidak memiliki akses.');
    if (['SELESAI', 'DIBATALKAN'].indexOf(ord.statusOrder) >= 0) {
      throw new Error('Tidak dapat mengubah tujuan pada pesanan yang sudah selesai/batal.');
    }

    var newLat = Number(payload.tujuanLat || ord.tujuanLat);
    var newLng = Number(payload.tujuanLng || ord.tujuanLng);
    var newAddr = sanitizeInput_(payload.tujuanAlamat || ord.tujuanAlamat);
    var stops = Array.isArray(payload.titikSinggah) ? payload.titikSinggah : ord.titikSinggah;

    var evalPickup = validateLocationAgainstZones_(ord.pickupLat, ord.pickupLng);
    var evalDest = validateLocationAgainstZones_(newLat, newLng);
    if (!evalDest.insideAny && evalDest.zone.aturanLuarWilayah === 'TOLAK') {
      throw new Error('Tujuan baru berada di luar wilayah operasional: ' + evalDest.outsideNotice);
    }

    var pts = [{ lat: ord.pickupLat, lng: ord.pickupLng }];
    for (var s = 0; s < stops.length; s++) {
      if (stops[s].lat && stops[s].lng) pts.push({ lat: Number(stops[s].lat), lng: Number(stops[s].lng) });
    }
    pts.push({ lat: newLat, lng: newLng });

    var route = calculateRouteMetrics_(pts);
    var fare = computeFareBreakdown_(detail.service, evalPickup, evalDest, route.jarakKm, route.durasiMenit, stops.length, ord.kodePromo, ord.jumlahDewasa);

    var sheet = getDb().getSheetByName(SHEET_NAMES.ORDERS);
    var now = new Date().toISOString();
    sheet.getRange(ord.rowNum, COL.ORDERS.TUJUAN_ALAMAT + 1).setValue(newAddr);
    sheet.getRange(ord.rowNum, COL.ORDERS.TUJUAN_LAT + 1).setValue(newLat);
    sheet.getRange(ord.rowNum, COL.ORDERS.TUJUAN_LNG + 1).setValue(newLng);
    sheet.getRange(ord.rowNum, COL.ORDERS.TITIK_SINGGAH_JSON + 1).setValue(JSON.stringify(stops));
    sheet.getRange(ord.rowNum, COL.ORDERS.JARAK_KM + 1).setValue(route.jarakKm);
    sheet.getRange(ord.rowNum, COL.ORDERS.DURASI_MENIT + 1).setValue(route.durasiMenit);
    sheet.getRange(ord.rowNum, COL.ORDERS.RINCIAN_BIAYA_JSON + 1).setValue(JSON.stringify(fare));
    sheet.getRange(ord.rowNum, COL.ORDERS.TOTAL_TARIF + 1).setValue(fare.totalTarif);
    sheet.getRange(ord.rowNum, COL.ORDERS.KOMISI_NOMINAL + 1).setValue(fare.komisiNominal);
    sheet.getRange(ord.rowNum, COL.ORDERS.PENDAPATAN_DRIVER + 1).setValue(fare.pendapatanDriver);
    sheet.getRange(ord.rowNum, COL.ORDERS.UPDATED_AT + 1).setValue(now);

    appendOrderLog_(ord.orderId, ord.statusOrder, ord.statusOrder, sessionUser.userId, 'Tujuan/Titik singgah diubah oleh penumpang. Tarif baru: Rp ' + fare.totalTarif);
    if (detail.driver) {
      createNotification_(detail.driver.userId, 'DRIVER', 'Tujuan Diperbarui', 'Penumpang mengubah rute pesanan ' + ord.orderId + ' ke ' + newAddr, 'ORDER', ord.orderId);
    }
    return orderGetDetail_(sessionUser, ord.orderId);
  } finally {
    lock.releaseLock();
  }
}

function orderTriggerSos_(sessionUser, payload) {
  var detail = orderGetDetail_(sessionUser, payload.orderId);
  var ord = detail.order;
  var sheet = getDb().getSheetByName(SHEET_NAMES.ORDERS);
  sheet.getRange(ord.rowNum, COL.ORDERS.SOS_STATUS + 1).setValue('DARURAT_' + new Date().toISOString());
  appendOrderLog_(ord.orderId, ord.statusOrder, ord.statusOrder, sessionUser.userId, 'TOMBOL DARURAT (SOS) DIAKTIFKAN: ' + sanitizeInput_(payload.catatan || 'Butuh bantuan segera'));
  createNotification_('ALL', 'ADMIN', 'PERINGATAN DARURAT SOS', 'Order ' + ord.orderId + ' memicu SOS oleh ' + sessionUser.namaLengkap + ' (' + sessionUser.nomorHP + ')', 'SOS', ord.orderId);
  return { sosTriggered: true, orderId: ord.orderId };
}

function orderRateDriver_(sessionUser, payload) {
  var lock = LockService.getScriptLock();
  lock.waitLock(APP_CONSTANTS.LOCK_WAIT_MS);
  try {
    var detail = orderGetDetail_(sessionUser, payload.orderId);
    var ord = detail.order;
    if (ord.passengerId !== sessionUser.userId) throw new Error('Akses ditolak.');
    if (ord.statusOrder !== 'SELESAI') throw new Error('Rating hanya bisa diberikan setelah perjalanan selesai.');

    var rating = Math.min(5, Math.max(1, Number(payload.rating || 5)));
    var ulasan = sanitizeInput_(payload.ulasan || '');
    var tip = Math.max(0, Number(payload.tipDriver || 0));

    var sheet = getDb().getSheetByName(SHEET_NAMES.ORDERS);
    sheet.getRange(ord.rowNum, COL.ORDERS.RATING + 1).setValue(rating);
    sheet.getRange(ord.rowNum, COL.ORDERS.ULASAN + 1).setValue(ulasan);
    if (tip > 0 && ord.tipDriver === 0) {
      sheet.getRange(ord.rowNum, COL.ORDERS.TIP_DRIVER + 1).setValue(tip);
      // Tambahkan tip ke saldo driver
      if (detail.driver) {
        adjustUserWallet_(detail.driver.userId, tip, ord.orderId, 'TIP_DRIVER', 'KREDIT', ord.metodeBayar, 'Tip dari penumpang pada ' + ord.orderId);
      }
    }

    // Hitung ulang rata-rata rating driver
    if (ord.driverId) {
      recalculateDriverRating_(ord.driverId);
    }
    return orderGetDetail_(sessionUser, ord.orderId);
  } finally {
    lock.releaseLock();
  }
}

function recalculateDriverRating_(driverId) {
  var ordRows = getAllRows_(SHEET_NAMES.ORDERS);
  var sum = 0;
  var cnt = 0;
  var completedTrips = 0;
  for (var i = 0; i < ordRows.length; i++) {
    if (String(ordRows[i][COL.ORDERS.DRIVER_ID]) === String(driverId) && String(ordRows[i][COL.ORDERS.STATUS_ORDER]) === 'SELESAI') {
      completedTrips++;
      var r = Number(ordRows[i][COL.ORDERS.RATING] || 0);
      if (r > 0) {
        sum += r;
        cnt++;
      }
    }
  }
  var avg = cnt > 0 ? Math.round((sum / cnt) * 10) / 10 : 5.0;
  var drv = findDriverByDriverId_(driverId);
  if (drv) {
    var sheet = getDb().getSheetByName(SHEET_NAMES.DRIVER_PROFILES);
    sheet.getRange(drv.rowNum, COL.DRIVER_PROFILES.RATING_RATA + 1).setValue(avg);
    sheet.getRange(drv.rowNum, COL.DRIVER_PROFILES.TOTAL_TRIP + 1).setValue(completedTrips);
  }
}

function orderGetHistory_(sessionUser, payload) {
  var rows = getAllRows_(SHEET_NAMES.ORDERS);
  var search = String((payload && payload.search) || '').toLowerCase();
  var statusFilter = String((payload && payload.status) || 'ALL');
  var limit = Number((payload && payload.limit) || 20);
  var offset = Number((payload && payload.offset) || 0);
  var myDriverProfile = sessionUser.role === 'DRIVER' ? getDriverProfileByUserId_(sessionUser.userId) : null;

  var filtered = [];
  for (var i = rows.length - 1; i >= 0; i--) {
    var ord = mapOrderRow_(rows[i], i + 2);
    var isMine = (sessionUser.role === 'PENUMPANG' && ord.passengerId === sessionUser.userId) ||
                 (sessionUser.role === 'DRIVER' && myDriverProfile && ord.driverId === myDriverProfile.driverId);
    if (!isMine) continue;
    if (statusFilter !== 'ALL' && ord.statusOrder !== statusFilter) continue;
    if (search) {
      var hay = (ord.orderId + ' ' + ord.pickupAlamat + ' ' + ord.tujuanAlamat).toLowerCase();
      if (hay.indexOf(search) === -1) continue;
    }
    filtered.push(ord);
  }

  return {
    total: filtered.length,
    items: filtered.slice(offset, offset + limit)
  };
}

function orderSendChat_(sessionUser, payload) {
  var detail = orderGetDetail_(sessionUser, payload.orderId);
  var pesan = sanitizeInput_(payload.pesan);
  if (!pesan) throw new Error('Pesan tidak boleh kosong.');
  var chatId = generateNextId_(SHEET_NAMES.ORDER_CHATS, COL.ORDER_CHATS.CHAT_ID, 'CHT');
  var now = new Date().toISOString();
  getDb().getSheetByName(SHEET_NAMES.ORDER_CHATS).appendRow([
    chatId, detail.order.orderId, sessionUser.userId, sessionUser.role, pesan, now
  ]);

  if (sessionUser.role === 'PENUMPANG' && detail.driver) {
    createNotification_(detail.driver.userId, 'DRIVER', 'Pesan dari Penumpang', pesan, 'CHAT', detail.order.orderId);
  } else if (sessionUser.role === 'DRIVER' && detail.passenger) {
    createNotification_(detail.passenger.userId, 'PENUMPANG', 'Pesan dari Driver', pesan, 'CHAT', detail.order.orderId);
  }

  return orderGetChats_(sessionUser, detail.order.orderId);
}

function orderGetChats_(sessionUser, orderId) {
  var rows = getAllRows_(SHEET_NAMES.ORDER_CHATS);
  var items = [];
  for (var i = 0; i < rows.length; i++) {
    if (String(rows[i][COL.ORDER_CHATS.ORDER_ID]) === String(orderId)) {
      items.push({
        chatId: String(rows[i][COL.ORDER_CHATS.CHAT_ID]),
        senderId: String(rows[i][COL.ORDER_CHATS.SENDER_ID]),
        senderRole: String(rows[i][COL.ORDER_CHATS.SENDER_ROLE]),
        pesan: String(rows[i][COL.ORDER_CHATS.PESAN]),
        timestamp: String(rows[i][COL.ORDER_CHATS.TIMESTAMP])
      });
    }
  }
  return items;
}
