const fs = require('fs');
const path = require('path');

const DEFAULT_GAS_URL = 'https://script.google.com/macros/s/AKfycbzAMFCvmO4hRrlTbjyKDMkx3jpIv-DH0HGTBVukYzjSiva6KJOWoieIqxGe8JYXHqgjQA/exec';
const gasUrl = process.env.GAS_API_URL || DEFAULT_GAS_URL;

const read = (file) => fs.readFileSync(path.join(__dirname, file), 'utf8');

let html = read('index.html');
html = html.replace('<?= shareToken || \'\' ?>', '');
html = html.replace('<?!= include(\'css\'); ?>', read('css.html'));

const gasConfigScript = '<script>window.PIGI_GAS_API_URL = ' + JSON.stringify(gasUrl) + ';</script>\n';
html = html.replace('<?!= include(\'js_core\'); ?>', gasConfigScript + read('js_core.html'));
html = html.replace('<?!= include(\'js_passenger\'); ?>', read('js_passenger.html'));
html = html.replace('<?!= include(\'js_driver\'); ?>', read('js_driver.html'));
html = html.replace('<?!= include(\'js_admin\'); ?>', read('js_admin.html'));

const outDir = path.join(__dirname, 'public');
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, 'index.html'), html, 'utf8');
console.log('Built public/index.html (' + html.length + ' bytes) -> GAS API:', gasUrl);
