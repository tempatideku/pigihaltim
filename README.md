# PIGI HALTIM (Aplikasi Transportasi Digital Kabupaten Halmahera Timur)

Aplikasi transportasi digital terpadu untuk wilayah Kabupaten Halmahera Timur (Mode Penumpang, Mode Driver, dan Mode Admin Pusat Layanan) dengan backend Google Apps Script + Google Sheets + Google Drive serta frontend yang dapat dijalankan baik langsung di Google Apps Script maupun melalui Vercel (`pigihaltim.vercel.app`).

## Struktur Berkas
- **Backend Google Apps Script (`.gs`):** `setup.gs`, `code.gs`, `authService.gs`, `mapZoneService.gs`, `orderService.gs`, `driverService.gs`, `financeService.gs`, `adminService.gs`
- **Frontend Modular (`.html`):** `index.html`, `css.html`, `js_core.html`, `js_passenger.html`, `js_driver.html`, `js_admin.html`
- **Build & Deploy Vercel:** `build-vercel.js`, `package.json`, `vercel.json`
