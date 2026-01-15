const fs = require('fs');
const path = require('path');

const ANDROID_DIR = path.join(process.cwd(), 'android');

function exists(p) {
  try {
    fs.accessSync(p);
    return true;
  } catch {
    return false;
  }
}

function walk(dir, cb) {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const e of entries) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) {
      walk(p, cb);
    } else {
      cb(p);
    }
  }
}

function patchGradleFile(filePath) {
  const ext = path.extname(filePath);
  if (!['.gradle', '.kts'].includes(ext) && !filePath.endsWith('.gradle.kts')) return false;

  const original = fs.readFileSync(filePath, 'utf8');

  // Fast path: only touch files that mention jfrog/artifactory/build-info
  const lower = original.toLowerCase();
  if (!lower.includes('jfrog') && !lower.includes('artifactory') && !lower.includes('build-info-extractor')) {
    return false;
  }

  let updated = original;

  // Remove explicit classpath coordinates (Groovy/Kotlin DSL)
  updated = updated.replace(/^[^\S\r\n]*classpath\s*\(?\s*["']org\.jfrog\.buildinfo:build-info-extractor-gradle:[^"']+["']\s*\)?\s*\r?\n/gm, '');

  // Remove plugin ids
  updated = updated.replace(/^[^\S\r\n]*id\s*\(?\s*["']com\.jfrog\.artifactory["']\s*\)?\s*\r?\n/gm, '');
  updated = updated.replace(/^[^\S\r\n]*id\s*\(?\s*["']com\.jfrog\.buildinfo["']\s*\)?\s*\r?\n/gm, '');

  // Remove apply plugin lines
  updated = updated.replace(/^[^\S\r\n]*apply\s+plugin:\s*["']com\.jfrog\.artifactory["']\s*\r?\n/gm, '');
  updated = updated.replace(/^[^\S\r\n]*apply\s+plugin:\s*["']com\.jfrog\.buildinfo["']\s*\r?\n/gm, '');

  // Remove common artifactory/buildInfo blocks (best-effort)
  updated = updated.replace(/^[^\S\r\n]*artifactory\s*\{[\s\S]*?^[^\S\r\n]*\}\s*\r?\n/gm, '');
  updated = updated.replace(/^[^\S\r\n]*buildInfo\s*\{[\s\S]*?^[^\S\r\n]*\}\s*\r?\n/gm, '');

  if (updated !== original) {
    fs.writeFileSync(filePath, updated, 'utf8');
    return true;
  }

  return false;
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function waitForAndroidDir() {
  const timeoutMs = Number(process.env.EAS_REMOVE_JFROG_WAIT_MS || 240000);
  const intervalMs = Number(process.env.EAS_REMOVE_JFROG_INTERVAL_MS || 2000);

  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (exists(ANDROID_DIR)) return true;
    await sleep(intervalMs);
  }
  return false;
}

async function main() {
  console.log('[eas-remove-jfrog] 开始执行清理脚本，cwd=' + process.cwd());

  const ok = await waitForAndroidDir();
  if (!ok) {
    console.log('[eas-remove-jfrog] 等待 android/ 目录超时，跳过。');
    return;
  }

  let totalGradleFiles = 0;
  const matchedFiles = [];
  let touched = 0;

  walk(ANDROID_DIR, (p) => {
    if (p.endsWith('.gradle') || p.endsWith('.gradle.kts') || p.endsWith('.kts')) {
      totalGradleFiles += 1;

      const content = fs.readFileSync(p, 'utf8');
      const lower = content.toLowerCase();
      if (lower.includes('jfrog') || lower.includes('artifactory') || lower.includes('build-info-extractor')) {
        if (matchedFiles.length < 20) matchedFiles.push(p);
      }

      if (patchGradleFile(p)) touched += 1;
    }
  });

  console.log('[eas-remove-jfrog] 扫描 Gradle 文件数: ' + totalGradleFiles);
  console.log('[eas-remove-jfrog] 命中包含 jfrog/artifactory/build-info 的文件数(最多展示20个): ' + matchedFiles.length);
  for (const f of matchedFiles) {
    console.log('[eas-remove-jfrog] 命中文件: ' + f);
  }

  console.log(`[eas-remove-jfrog] 完成：修改 ${touched} 个 Gradle 文件。`);
}

main();
