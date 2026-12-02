/**
 * ============================================================================
 * PIGI HALTIM - mapZoneService.gs
 * Validasi Wilayah Polygon & Radius Kabupaten Halmahera Timur di Backend,
 * Pencarian Lokasi/Landmark Haltim + Nominatim OSM, Rute/Jarak, dan Driver Terdekat.
 * ============================================================================
 */

var HALTIM_LANDMARKS = [
  { label: 'Kota Maba (Pusat Kabupaten Halmahera Timur)', lat: 0.7069, lng: 128.2886, area: 'Maba' },
  { label: 'Kantor Bupati Halmahera Timur, Soagimalaha', lat: 0.7135, lng: 128.2942, area: 'Kota Maba' },
  { label: 'RSUD Maba, Halmahera Timur', lat: 0.7024, lng: 128.2831, area: 'Kota Maba' },
  { label: 'Pelabuhan Ferry Maba', lat: 0.6992, lng: 128.2958, area: 'Kota Maba' },
  { label: 'Pasar Rakyat Maba', lat: 0.7088, lng: 128.2865, area: 'Kota Maba' },
  { label: 'Masjid Agung Kota Maba, Soagimalaha', lat: 0.7112, lng: 128.2914, area: 'Kota Maba' },
  { label: 'Polres Halmahera Timur, Maba', lat: 0.7048, lng: 128.2852, area: 'Kota Maba' },
  { label: 'Desa Soagimalaha, Kota Maba', lat: 0.7095, lng: 128.2918, area: 'Kota Maba' },
  { label: 'Desa Tewil, Kota Maba', lat: 0.7285, lng: 128.3012, area: 'Kota Maba' },
  { label: 'Desa Maba Sangaji, Kota Maba', lat: 0.6884, lng: 128.2965, area: 'Kota Maba' },
  { label: 'Desa Wailukum, Kota Maba', lat: 0.7420, lng: 128.2925, area: 'Kota Maba' },
  { label: 'Bandar Udara Buli (Maba Tengah)', lat: 0.8812, lng: 128.2831, area: 'Buli' },
  { label: 'Pelabuhan Buli, Halmahera Timur', lat: 0.8753, lng: 128.2869, area: 'Buli' },
  { label: 'Pasar Buli, Maba Tengah', lat: 0.8721, lng: 128.2815, area: 'Buli' },
  { label: 'Terminal Subaim, Wasile', lat: 1.1244, lng: 128.1497, area: 'Wasile / Subaim' },
  { label: 'Pasar Subaim, Wasile', lat: 1.1268, lng: 128.1520, area: 'Wasile / Subaim' },
  { label: 'Kantor Camat Wasile', lat: 1.1180, lng: 128.1442, area: 'Wasile' },
  { label: 'Bicoli, Maba Selatan', lat: 0.5067, lng: 128.5675, area: 'Maba Selatan' },
  { label: 'Pelabuhan Bicoli, Maba Selatan', lat: 0.5045, lng: 128.5712, area: 'Maba Selatan' },
  { label: 'Waijoi / Maba Utara', lat: 1.2415, lng: 128.3120, area: 'Maba Utara' },
  { label: 'Cemara Jaya, Wasile Timur', lat: 1.0742, lng: 128.1912, area: 'Wasile Timur' }
];

function getActiveZones_() {
  var rows = getAllRows_(SHEET_NAMES.OPERATIONAL_ZONES);
  var out = [];
  for (var i = 0; i < rows.length; i++) {
    if (String(rows[i][COL.OPERATIONAL_ZONES.STATUS_AKTIF]) === 'AKTIF') {
      out.push(mapZoneRow_(rows[i], i + 2));
    }
  }
  return out;
}

function mapZoneRow_(r, rowNum) {
  return {
    rowNum: rowNum,
    zonaId: String(r[COL.OPERATIONAL_ZONES.ZONA_ID]),
    namaZona: String(r[COL.OPERATIONAL_ZONES.NAMA_ZONA]),
    kabupaten: String(r[COL.OPERATIONAL_ZONES.KABUPATEN]),
    pusatLat: Number(r[COL.OPERATIONAL_ZONES.PUSAT_LAT] || 0.7069),
    pusatLng: Number(r[COL.OPERATIONAL_ZONES.PUSAT_LNG] || 128.2886),
    radiusKm: Number(r[COL.OPERATIONAL_ZONES.RADIUS_KM] || 20),
    polygon: parseJsonSafe_(r[COL.OPERATIONAL_ZONES.POLYGON_JSON], []),
    aturanLuarWilayah: String(r[COL.OPERATIONAL_ZONES.ATURAN_LUAR_WILAYAH] || 'IZINKAN_SURCHARGE'),
    pesanLuarWilayah: String(r[COL.OPERATIONAL_ZONES.PESAN_LUAR_WILAYAH] || ''),
    pengaliTarif: Number(r[COL.OPERATIONAL_ZONES.PENGALI_TARIF] || 1),
    statusAktif: String(r[COL.OPERATIONAL_ZONES.STATUS_AKTIF] || 'AKTIF'),
    updatedAt: String(r[COL.OPERATIONAL_ZONES.UPDATED_AT] || '')
  };
}

function getActiveServices_() {
  var rows = getAllRows_(SHEET_NAMES.VEHICLE_SERVICES);
  var out = [];
  for (var i = 0; i < rows.length; i++) {
    if (String(rows[i][COL.VEHICLE_SERVICES.STATUS_TERSEDIA]) === 'AKTIF') {
      out.push(mapServiceRow_(rows[i], i + 2));
    }
  }
  out.sort(function(a, b) { return a.urutanTampil - b.urutanTampil; });
  return out;
}

function mapServiceRow_(r, rowNum) {
  return {
    rowNum: rowNum,
    serviceId: String(r[COL.VEHICLE_SERVICES.SERVICE_ID]),
    kodeLayanan: String(r[COL.VEHICLE_SERVICES.KODE_LAYANAN]),
    namaLayanan: String(r[COL.VEHICLE_SERVICES.NAMA_LAYANAN]),
    kategoriKendaraan: String(r[COL.VEHICLE_SERVICES.KATEGORI_KENDARAAN]),
    kapasitasMaxDewasa: Number(r[COL.VEHICLE_SERVICES.KAPASITAS_MAX_DEWASA] || 1),
    persyaratan: String(r[COL.VEHICLE_SERVICES.PERSYARATAN] || ''),
    ikonTipe: String(r[COL.VEHICLE_SERVICES.IKON_TIPE] || 'car'),
    urutanTampil: Number(r[COL.VEHICLE_SERVICES.URUTAN_TAMPIL] || 1),
    statusTersedia: String(r[COL.VEHICLE_SERVICES.STATUS_TERSEDIA] || 'AKTIF'),
    izinkanTitipSinggah: String(r[COL.VEHICLE_SERVICES.IZINKAN_TITIP_SINGGAH]) === 'YA'
  };
}

function getActivePromos_(targetRole) {
  var rows = getAllRows_(SHEET_NAMES.PROMOS_BANNERS);
  var today = Utilities.formatDate(new Date(), 'Asia/Jayapura', 'yyyy-MM-dd');
  var out = [];
  for (var i = 0; i < rows.length; i++) {
    var aktif = String(rows[i][COL.PROMOS_BANNERS.STATUS_AKTIF]) === 'AKTIF';
    var exp = String(rows[i][COL.PROMOS_BANNERS.BERLAKU_SAMPAI] || '2099-12-31');
    var role = String(rows[i][COL.PROMOS_BANNERS.TARGET_ROLE] || 'ALL');
    if (aktif && exp >= today && (targetRole === 'ALL' || role === 'ALL' || role === targetRole)) {
      out.push({
        itemId: String(rows[i][COL.PROMOS_BANNERS.ITEM_ID]),
        tipe: String(rows[i][COL.PROMOS_BANNERS.TIPE]),
        judul: String(rows[i][COL.PROMOS_BANNERS.JUDUL]),
        kodeVoucher: String(rows[i][COL.PROMOS_BANNERS.KODE_VOUCHER]),
        diskonPersen: Number(rows[i][COL.PROMOS_BANNERS.DISKON_PERSEN] || 0),
        diskonMax: Number(rows[i][COL.PROMOS_BANNERS.DISKON_MAX] || 0),
        targetRole: role,
        gambarUrl: String(rows[i][COL.PROMOS_BANNERS.GAMBAR_URL] || ''),
        konten: String(rows[i][COL.PROMOS_BANNERS.KONTEN] || ''),
        berlakuSampai: exp
      });
    }
  }
  return out;
}

function haversineKm_(lat1, lng1, lat2, lng2) {
  var R = 6371;
  var dLat = (lat2 - lat1) * Math.PI / 180;
  var dLng = (lng2 - lng1) * Math.PI / 180;
  var a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
    Math.sin(dLng / 2) * Math.sin(dLng / 2);
  var c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

/**
 * Algoritma Ray-Casting untuk memvalidasi apakah titik berada di dalam Polygon batas zona.
 */
function isPointInPolygon_(lat, lng, polygon) {
  if (!polygon || polygon.length < 3) return false;
  var inside = false;
  for (var i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    var xi = Number(polygon[i][0]), yi = Number(polygon[i][1]);
    var xj = Number(polygon[j][0]), yj = Number(polygon[j][1]);
    var intersect = ((yi > lng) !== (yj > lng)) &&
      (lat < (xj - xi) * (lng - yi) / ((yj - yi) || 1e-12) + xi);
    if (intersect) inside = !inside;
  }
  return inside;
}

/**
 * Validasi lokasi terhadap seluruh zona aktif Kabupaten Halmahera Timur.
 */
function validateLocationAgainstZones_(lat, lng) {
  var zones = getActiveZones_();
  if (zones.length === 0) {
    return {
      insideAny: true,
      zone: { zonaId: 'ALL', namaZona: 'Halmahera Timur', aturanLuarWilayah: 'IZINKAN', pengaliTarif: 1, pesanLuarWilayah: '' },
      outsideNotice: ''
    };
  }

  var nearestZone = zones[0];
  var minDist = 999999;

  for (var i = 0; i < zones.length; i++) {
    var z = zones[i];
    var inPoly = (z.polygon && z.polygon.length >= 3) ? isPointInPolygon_(lat, lng, z.polygon) : false;
    var dist = haversineKm_(lat, lng, z.pusatLat, z.pusatLng);
    if (dist < minDist) {
      minDist = dist;
      nearestZone = z;
    }
    var inRadius = dist <= z.radiusKm;
    if (inPoly || (z.polygon.length < 3 && inRadius)) {
      return {
        insideAny: true,
        zone: z,
        distanceFromCenterKm: Math.round(dist * 10) / 10,
        outsideNotice: ''
      };
    }
  }

  return {
    insideAny: false,
    zone: nearestZone,
    distanceFromCenterKm: Math.round(minDist * 10) / 10,
    outsideNotice: nearestZone.pesanLuarWilayah || 'Lokasi berada di luar batas zona operasional Halmahera Timur.'
  };
}

var KOTA_MABA_EXCLUDE_REGEX = /\b(buli|maba tengah|wasile|subaim|bicoli|maba selatan|maba utara|waijoi|cemara jaya|bandar udara buli|bandara buli)\b/i;

function getKotaMabaZone_(zones) {
  var list = zones || getActiveZones_();
  for (var i = 0; i < list.length; i++) {
    var z = list[i];
    if (z.zonaId === 'ZON-001') return z;
    var nm = String(z.namaZona || '').toLowerCase();
    if (nm.indexOf('kota maba') >= 0 || (nm.indexOf('maba') >= 0 && nm.indexOf('selatan') < 0 && nm.indexOf('tengah') < 0 && nm.indexOf('utara') < 0 && nm.indexOf('buli') < 0)) {
      return z;
    }
  }
  return {
    zonaId: 'ZON-001',
    namaZona: 'Maba & Kota Maba',
    pusatLat: 0.7069,
    pusatLng: 128.2886,
    radiusKm: 25,
    aturanLuarWilayah: 'IZINKAN_SURCHARGE'
  };
}

function isKotaMabaCandidate_(label, tag, nLat, nLng, rLat, rLng, mabaZone, maxRadiusKm) {
  if (KOTA_MABA_EXCLUDE_REGEX.test(String(label || '')) || KOTA_MABA_EXCLUDE_REGEX.test(String(tag || ''))) {
    return false;
  }
  // Batas geografis wilayah Kota Maba (di selatan garis Buli 0.80 & barat Maba Selatan)
  if (nLat < 0.58 || nLat > 0.80 || nLng < 128.18 || nLng > 128.38) {
    return false;
  }
  var distFromRef = haversineKm_(rLat, rLng, nLat, nLng);
  var distFromCenter = haversineKm_(Number(mabaZone.pusatLat || 0.7069), Number(mabaZone.pusatLng || 128.2886), nLat, nLng);
  if (distFromRef > maxRadiusKm && distFromCenter > maxRadiusKm) {
    return false;
  }
  var destEval = validateLocationAgainstZones_(nLat, nLng);
  if (destEval && destEval.zone && destEval.zone.zonaId && mabaZone.zonaId && destEval.zone.zonaId !== mabaZone.zonaId) {
    return false;
  }
  return true;
}

function applyRoadDistancesFromOrigin_(rLat, rLng, candidates, maxRadiusKm) {
  if (!candidates || candidates.length === 0) return [];
  var sliced = candidates.slice(0, 15);
  try {
    var coords = [rLng + ',' + rLat];
    for (var i = 0; i < sliced.length; i++) {
      coords.push(sliced[i].lng + ',' + sliced[i].lat);
    }
    var url = 'https://router.project-osrm.org/table/v1/driving/' + coords.join(';') + '?sources=0&annotations=distance,duration';
    var resp = UrlFetchApp.fetch(url, { muteHttpExceptions: true });
    if (resp.getResponseCode() === 200) {
      var json = JSON.parse(resp.getContentText());
      if (json.code === 'Ok' && json.distances && json.distances[0]) {
        var dists = json.distances[0];
        var durs = (json.durations && json.durations[0]) ? json.durations[0] : [];
        var filtered = [];
        for (var j = 0; j < sliced.length; j++) {
          var rawDist = dists[j + 1];
          if (rawDist === null || rawDist === undefined) continue;
          var roadKm = Math.round((Number(rawDist) / 1000) * 10) / 10;
          if (roadKm > maxRadiusKm) continue;
          sliced[j].jarakKm = roadKm;
          if (durs[j + 1] !== null && durs[j + 1] !== undefined) {
            sliced[j].estimasiMenit = Math.max(1, Math.round(Number(durs[j + 1]) / 60));
          }
          filtered.push(sliced[j]);
        }
        return filtered;
      }
    }
  } catch (e) {
    // Fallback konservatif estimasi jarak jalan (1.35x Haversine)
  }

  var fallback = [];
  for (var k = 0; k < sliced.length; k++) {
    var estRoad = Math.round((sliced[k]._straightKm * 1.35) * 10) / 10;
    if (estRoad <= maxRadiusKm) {
      sliced[k].jarakKm = estRoad;
      fallback.push(sliced[k]);
    }
  }
  return fallback;
}

function mapSearchPlaces_(query, sessionUser, refLat, refLng) {
  var q = String(query || '').trim().toLowerCase();
  var rLat = Number(refLat || 0.7069);
  var rLng = Number(refLng || 128.2886);
  var mabaZone = getKotaMabaZone_();
  var maxRadiusKm = Number(mabaZone.radiusKm || 25);
  var zLat = Number(mabaZone.pusatLat || rLat);
  var zLng = Number(mabaZone.pusatLng || rLng);
  var candidates = [];
  var seenLabels = {};

  function pushIfCovered(label, lat, lng, tag) {
    var nLat = Number(lat);
    var nLng = Number(lng);
    if (!nLat || !nLng) return;
    if (seenLabels[label]) return;
    if (!isKotaMabaCandidate_(label, tag, nLat, nLng, rLat, rLng, mabaZone, maxRadiusKm)) return;

    var distFromRef = haversineKm_(rLat, rLng, nLat, nLng);
    seenLabels[label] = true;
    candidates.push({
      label: label,
      lat: nLat,
      lng: nLng,
      tag: tag,
      _straightKm: distFromRef,
      jarakKm: Math.round(distFromRef * 10) / 10
    });
  }

  // 1. Lokasi Tersimpan milik user (khusus yang berada di area Kota Maba)
  if (sessionUser) {
    if (sessionUser.alamatRumah && sessionUser.alamatRumah.label) {
      var lblHome = 'Rumah: ' + sessionUser.alamatRumah.label;
      if (!q || lblHome.toLowerCase().indexOf(q) >= 0) {
        pushIfCovered(lblHome, sessionUser.alamatRumah.lat, sessionUser.alamatRumah.lng, 'Rumah');
      }
    }
    if (sessionUser.alamatKantor && sessionUser.alamatKantor.label) {
      var lblOff = 'Kantor: ' + sessionUser.alamatKantor.label;
      if (!q || lblOff.toLowerCase().indexOf(q) >= 0) {
        pushIfCovered(lblOff, sessionUser.alamatKantor.lat, sessionUser.alamatKantor.lng, 'Kantor');
      }
    }
    var favs = sessionUser.lokasiFavorit || [];
    for (var f = 0; f < favs.length; f++) {
      if (!q || String(favs[f].label).toLowerCase().indexOf(q) >= 0) {
        pushIfCovered(favs[f].label, favs[f].lat, favs[f].lng, 'Favorit');
      }
    }
  }

  // 2. Landmark khusus Kota Maba yang ter-cover area aktif
  for (var i = 0; i < HALTIM_LANDMARKS.length; i++) {
    var lm = HALTIM_LANDMARKS[i];
    if (!q || lm.label.toLowerCase().indexOf(q) >= 0 || lm.area.toLowerCase().indexOf(q) >= 0) {
      pushIfCovered(lm.label, lm.lat, lm.lng, lm.area);
    }
  }

  // 3. Pencarian dinamis Nominatim OSM khusus seputaran Kota Maba jika query >= 3 karakter
  if (q.length >= 3) {
    try {
      var viewbox = '128.18,0.80,128.38,0.58';
      var nomUrl = 'https://nominatim.openstreetmap.org/search?format=json&limit=8&countrycodes=id&viewbox=' +
        encodeURIComponent(viewbox) + '&bounded=1&q=' + encodeURIComponent(query);
      var resp = UrlFetchApp.fetch(nomUrl, {
        headers: { 'User-Agent': 'PigiHaltimAppsScript/1.0' },
        muteHttpExceptions: true
      });
      if (resp.getResponseCode() === 200) {
        var arr = JSON.parse(resp.getContentText());
        for (var j = 0; j < arr.length; j++) {
          pushIfCovered(arr[j].display_name, arr[j].lat, arr[j].lon, 'Peta');
        }
      }
    } catch (e) {
      // Fallback aman ke daftar lokal
    }
  }

  // 4. Hitung jarak tempuh jalan raya sebenarnya (OSRM) dari titik penumpang & saring <= 25 km
  var results = applyRoadDistancesFromOrigin_(rLat, rLng, candidates, maxRadiusKm);
  for (var r = 0; r < results.length; r++) {
    delete results[r]._straightKm;
  }
  results.sort(function(a, b) { return a.jarakKm - b.jarakKm; });
  return results.slice(0, 15);
}

function mapGetNearbyDrivers_(payload) {
  var lat = Number(payload.lat || 0.7069);
  var lng = Number(payload.lng || 128.2886);
  var serviceId = payload.serviceId || '';
  var jumlahDewasa = Number(payload.jumlahDewasa || 1);

  var drvRows = getAllRows_(SHEET_NAMES.DRIVER_PROFILES);
  var usrRows = getAllRows_(SHEET_NAMES.USERS);
  var usrMap = {};
  for (var u = 0; u < usrRows.length; u++) {
    usrMap[String(usrRows[u][COL.USERS.USER_ID])] = usrRows[u];
  }

  var nearby = [];
  for (var i = 0; i < drvRows.length; i++) {
    var d = drvRows[i];
    var statusOnline = String(d[COL.DRIVER_PROFILES.STATUS_ONLINE]);
    var statusReg = String(d[COL.DRIVER_PROFILES.STATUS_PENDAFTARAN]);
    var dLat = Number(d[COL.DRIVER_PROFILES.LAT_TERAKHIR] || 0);
    var dLng = Number(d[COL.DRIVER_PROFILES.LNG_TERAKHIR] || 0);
    var cap = Number(d[COL.DRIVER_PROFILES.KAPASITAS_DEWASA] || 1);
    var srvId = String(d[COL.DRIVER_PROFILES.SERVICE_ID]);
    var userRow = usrMap[String(d[COL.DRIVER_PROFILES.USER_ID])];

    if (!userRow || String(userRow[COL.USERS.STATUS_AKUN]) !== 'AKTIF') continue;
    if (statusReg !== 'DISETUJUI' || statusOnline !== 'ONLINE') continue;
    if (!dLat || !dLng) continue;
    var drvZone = validateLocationAgainstZones_(dLat, dLng);
    if (!drvZone || !drvZone.insideAny || (drvZone.zone && drvZone.zone.aturanLuarWilayah === 'TOLAK')) continue;
    if (serviceId && srvId !== serviceId) continue;
    if (cap < jumlahDewasa) continue;

    var distKm = haversineKm_(lat, lng, dLat, dLng);
    nearby.push({
      driverId: String(d[COL.DRIVER_PROFILES.DRIVER_ID]),
      serviceId: srvId,
      kategoriKendaraan: String(d[COL.DRIVER_PROFILES.KATEGORI_KENDARAAN]),
      merekTipe: String(d[COL.DRIVER_PROFILES.MEREK_TIPE]),
      kapasitasDewasa: cap,
      lat: dLat,
      lng: dLng,
      jarakKm: Math.round(distKm * 10) / 10,
      ratingRata: Number(d[COL.DRIVER_PROFILES.RATING_RATA] || 5)
    });
  }

  nearby.sort(function(a, b) { return a.jarakKm - b.jarakKm; });
  return nearby;
}

function calculateRouteMetrics_(points) {
  // points = [{lat, lng}, ...]
  var totalHaversine = 0;
  for (var i = 0; i < points.length - 1; i++) {
    totalHaversine += haversineKm_(points[i].lat, points[i].lng, points[i + 1].lat, points[i + 1].lng);
  }
  var fallbackKm = Math.max(0.5, Math.round(totalHaversine * 1.25 * 10) / 10);
  var fallbackMin = Math.max(3, Math.round((fallbackKm / 32) * 60));

  try {
    var coordsStr = points.map(function(p) { return p.lng + ',' + p.lat; }).join(';');
    var osrmUrl = 'https://router.project-osrm.org/route/v1/driving/' + coordsStr + '?overview=full&geometries=geojson';
    var resp = UrlFetchApp.fetch(osrmUrl, { muteHttpExceptions: true });
    if (resp.getResponseCode() === 200) {
      var json = JSON.parse(resp.getContentText());
      if (json.routes && json.routes.length > 0) {
        var r = json.routes[0];
        return {
          jarakKm: Math.max(0.5, Math.round((r.distance / 1000) * 10) / 10),
          durasiMenit: Math.max(2, Math.round(r.duration / 60)),
          geometryCoords: r.geometry && r.geometry.coordinates ? r.geometry.coordinates.map(function(c) { return [c[1], c[0]]; }) : null
        };
      }
    }
  } catch (e) {
    // Fallback aman ke perhitungan Haversine
  }

  return {
    jarakKm: fallbackKm,
    durasiMenit: fallbackMin,
    geometryCoords: points.map(function(p) { return [p.lat, p.lng]; })
  };
}
