// LiveWP — Developed & Authored by TheWH2 (https://github.com/thewh2)
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const ROOT_DIR = path.resolve(__dirname, '..');
const PUBLIC_DIR = path.join(ROOT_DIR, 'public');

const REQUIRED_PUBLIC_FILES = [
  'index.html',
  'css/style.css',
  'js/app.js',
  'js/three-mac-preview.js',
  'js/three.min.js',
  'js/OrbitControls.js',
  'favicon.svg',
  'robots.txt',
  'sitemap.xml',
  'site.webmanifest',
  'humans.txt'
];

const JS_SYNTAX_TARGETS = [
  'server/index.js',
  'server/wallpaper-service.js',
  'server/display-export.js',
  'server/mp4-defragment.js',
  'public/js/app.js',
  'public/js/three-mac-preview.js'
];

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, 'utf8'));
}

function assertExists(baseDir, relPath, label, missing) {
  if (!fs.existsSync(path.join(baseDir, relPath))) {
    missing.push(label);
  }
}

function validateCatalog(dir, manifestName, checks, prefix, missing) {
  const entries = readJson(path.join(dir, manifestName));
  if (!Array.isArray(entries) || entries.length === 0) {
    throw new Error(`${prefix}/${manifestName} must be a non-empty JSON array.`);
  }
  for (const entry of entries) {
    for (const { field, required } of checks) {
      const value = entry && entry[field];
      if (!value) {
        if (required) {
          throw new Error(`${prefix}/${manifestName} entry missing ${field}: ${JSON.stringify(entry)}`);
        }
        continue;
      }
      assertExists(dir, value, `${prefix}/${value}`, missing);
    }
  }
  return entries.length;
}

/** Validate static web assets, wallpaper/sound catalogs, and JS syntax for LiveWP. */
function runBuild() {
  const missing = [];

  for (const relPath of REQUIRED_PUBLIC_FILES) {
    assertExists(PUBLIC_DIR, relPath, relPath, missing);
  }

  readJson(path.join(PUBLIC_DIR, 'site.webmanifest'));

  const wallpaperCount = validateCatalog(
    path.join(PUBLIC_DIR, 'wallpapers'),
    'metadata.json',
    [
      { field: 'videoFile', required: true },
      { field: 'thumbFile', required: false }
    ],
    'wallpapers',
    missing
  );

  const soundCount = validateCatalog(
    path.join(PUBLIC_DIR, 'sounds'),
    'sounds.json',
    [{ field: 'file', required: true }],
    'sounds',
    missing
  );

  if (missing.length > 0) {
    throw new Error(`Missing build assets:\n - ${missing.join('\n - ')}`);
  }

  for (const relScript of JS_SYNTAX_TARGETS) {
    execFileSync(process.execPath, ['--check', path.join(ROOT_DIR, relScript)], {
      stdio: 'pipe'
    });
  }

  console.log(
    `[TheWH2 | LiveWP build] OK: ${wallpaperCount} wallpapers, ${soundCount} soundscapes, ${JS_SYNTAX_TARGETS.length} JS modules verified (publish dir: public/)`
  );
}

try {
  runBuild();
} catch (err) {
  console.error(`[TheWH2 | LiveWP build] FAILED: ${err.message}`);
  process.exit(1);
}
