/**
 * Проверяет, что фронтенд получает актуальный tarball пакета `@yurclick/api-types`.
 *
 * Фронтенд ставит контракт из `frontend/vendor/yurclick-api-types-<версия>.tgz`, поэтому
 * забытый `npm run types:pack` тихо рассинхронизирует клиент и сервер. Скрипт собирает
 * пакет заново, упаковывает его во временный каталог и сравнивает с тем, что лежит в vendor.
 *
 *   npm run types:verify
 *
 * Код возврата 1 — vendor устарел, нужно выполнить `npm run types:pack`
 * (и обновить зависимость во фронтенде: `npm install`).
 */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const backendRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const packageDir = join(backendRoot, 'packages/api-types');
const vendorDir = resolve(backendRoot, '../frontend/vendor');
const lockPath = resolve(backendRoot, '../frontend/package-lock.json');

const { version } = JSON.parse(readFileSync(join(packageDir, 'package.json'), 'utf8'));
const tarballName = `yurclick-api-types-${version}.tgz`;
const vendorTarball = join(vendorDir, tarballName);
const fixLockfile = process.argv.includes('--fix');

function fail(message) {
  console.error(`✗ ${message}`);
  process.exit(1);
}

let vendorBytes;

try {
  vendorBytes = readFileSync(vendorTarball);
} catch {
  fail(`в frontend/vendor нет ${tarballName}. Выполните: npm run types:pack`);
}

const tmpDir = mkdtempSync(join(tmpdir(), 'yurclick-api-types-'));

try {
  execFileSync('npm', ['pack', packageDir, '--pack-destination', tmpDir], {
    cwd: backendRoot,
    stdio: 'ignore',
  });

  const packedName = readdirSync(tmpDir).find((name) => name.endsWith('.tgz'));

  if (packedName === undefined) {
    fail('npm pack не создал tarball пакета api-types');
  }

  if (!readFileSync(join(tmpDir, packedName)).equals(vendorBytes)) {
    fail(
      `frontend/vendor/${tarballName} устарел: контракт в vendor не совпадает с packages/api-types.\n` +
        '  Выполните: npm run types:pack && (cd ../frontend && npm install)',
    );
  }
} finally {
  rmSync(tmpDir, { recursive: true, force: true });
}

/**
 * `npm ci` берёт tarball по `integrity` из package-lock.json: если хеш устарел,
 * во фронтенд молча приедет старая версия контракта из кеша npm.
 */
const nodeModulesEntry = /("node_modules\/@yurclick\/api-types":\s*\{[\s\S]*?"integrity":\s*")([^"]+)(")/;
const expectedIntegrity = `sha512-${createHash('sha512').update(vendorBytes).digest('base64')}`;
const lockSource = readFileSync(lockPath, 'utf8');
const lockMatch = nodeModulesEntry.exec(lockSource);

if (lockMatch === null) {
  fail(
    `в ${lockPath} нет записи node_modules/@yurclick/api-types с integrity.\n` +
      '  Выполните: cd ../frontend && npm install',
  );
}

if (lockMatch[2] !== expectedIntegrity) {
  if (!fixLockfile) {
    fail(
      'frontend/package-lock.json содержит устаревший integrity пакета api-types:\n' +
        `  в lock: ${lockMatch[2]}\n` +
        `  ожидается: ${expectedIntegrity}\n` +
        '  В таком виде npm ci (и Docker-сборка фронтенда) поставит старую версию из кеша.\n' +
        '  Исправьте: npm run types:sync && (cd ../frontend && npm ci)',
    );
  }

  writeFileSync(lockPath, lockSource.replace(nodeModulesEntry, `$1${expectedIntegrity}$3`));
  console.log('✓ frontend/package-lock.json: integrity пакета api-types обновлён');
}

console.log(`✓ frontend/vendor/${tarballName} совпадает с packages/api-types@${version}`);
