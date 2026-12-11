import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadEnv } from 'vite';
import { validateMobileApiUrl } from './mobile-config.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const [target, platform = 'android'] = process.argv.slice(2);
if (!['development', 'production', 'offline'].includes(target) || !['android', 'ios'].includes(platform)) {
  console.error('Cách dùng: node scripts/mobile.mjs development|production|offline [android|ios]');
  process.exit(1);
}

const development = target === 'development';
const offline = target === 'offline';
const mode = development ? 'mobile-development' : 'mobile';
const env = { ...process.env, ...loadEnv(mode, root, 'VITE_') };
try {
  env.VITE_API_BASE_URL = offline ? '' : validateMobileApiUrl(env.VITE_API_BASE_URL, { development, platform });
} catch (error) {
  console.error(error.message);
  process.exit(1);
}

env.CAPACITOR_DEV = String(development);
// Keep the web fallback and Google web SDK out of native builds.
env.VITE_BUILD_TARGET = 'mobile';
env.VITE_START_OFFLINE = String(offline);
// Offline demo intentionally contains no backend URL and opens the bundled city package.
console.log(`Build ${platform} (${target})`);

function run(args) {
  const result = spawnSync(process.execPath, args, { cwd: root, env, stdio: 'inherit' });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}

function verifyOfflineBundle() {
  const directory = join(root, 'dist-native', 'offline');
  const manifest = JSON.parse(readFileSync(join(directory, 'manifest.json'), 'utf8'));
  for (const asset of manifest.assets) {
    if (!/^[\w @.-]+(?:\/[\w @.-]+)*$/.test(asset.path) || asset.path.split('/').some(segment => segment === '.' || segment === '..')) {
      throw new Error(`Đường dẫn dữ liệu offline không hợp lệ: ${asset.path}`);
    }
    const file = join(directory, asset.path);
    const bytes = readFileSync(file);
    const matches = content => content.length === asset.bytes && createHash('sha256').update(content).digest('hex') === asset.sha256;
    if (matches(bytes)) continue;

    // A Windows checkout can still contain CRLF files after updating .gitattributes.
    if (/\.(json|txt)$/.test(asset.path) && bytes.length > asset.bytes) {
      const normalized = Buffer.from(bytes.toString('utf8').replaceAll('\r\n', '\n'), 'utf8');
      if (matches(normalized)) {
        writeFileSync(file, normalized);
        console.log(`Đã sửa định dạng xuống dòng: ${asset.path}`);
        continue;
      }
    }
    throw new Error(`Dữ liệu offline không toàn vẹn: ${asset.path} (${bytes.length}/${asset.bytes} byte). Kiểm tra tệp trong public/offline rồi chạy lại.`);
  }
  console.log(`Đã kiểm tra ${manifest.assets.length} tệp dữ liệu offline.`);
}

run(['node_modules/vite/bin/vite.js', 'build', '--mode', mode, '--outDir', 'dist-native']);
try {
  verifyOfflineBundle();
} catch (error) {
  console.error(error.message);
  process.exit(1);
}
run(['node_modules/@capacitor/cli/bin/capacitor', 'sync', platform]);
