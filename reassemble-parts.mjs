import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const ROOT_DIR = path.dirname(fileURLToPath(import.meta.url));
const MANIFEST_PATH = path.join(ROOT_DIR, '.parts-manifest.json');

/**
 * Computes the SHA-256 hex digest and byte length of a file on disk.
 */
function hashFile(filePath) {
  return new Promise((resolve, reject) => {
    const hash = crypto.createHash('sha256');
    let bytes = 0;
    const stream = fs.createReadStream(filePath);
    stream.on('data', (chunk) => {
      bytes += chunk.length;
      hash.update(chunk);
    });
    stream.on('end', () => resolve({ sha256: hash.digest('hex'), bytes }));
    stream.on('error', reject);
  });
}

/**
 * Streams a single part file into an open WriteStream and updates the SHA-256 digest.
 */
function appendPart(partPath, outStream, hash) {
  return new Promise((resolve, reject) => {
    let bytes = 0;
    const inStream = fs.createReadStream(partPath);
    inStream.on('data', (chunk) => {
      bytes += chunk.length;
      hash.update(chunk);
      if (!outStream.write(chunk)) {
        inStream.pause();
        outStream.once('drain', () => inStream.resume());
      }
    });
    inStream.on('end', () => resolve(bytes));
    inStream.on('error', reject);
  });
}

/**
 * Reassembles one split entry into a temporary file, validates its checksum, and renames it.
 */
async function reassembleEntry(entry) {
  const targetPath = path.join(ROOT_DIR, entry.file);
  if (fs.existsSync(targetPath)) {
    const existing = await hashFile(targetPath);
    if (existing.bytes === entry.totalBytes && existing.sha256 === entry.sha256) {
      console.log(`OK (already intact): ${entry.file}`);
      return;
    }
  }

  fs.mkdirSync(path.dirname(targetPath), { recursive: true });
  const tempPath = `${targetPath}.tmp`;
  const outStream = fs.createWriteStream(tempPath);
  const hash = crypto.createHash('sha256');
  let written = 0;

  try {
    for (const partRel of entry.parts) {
      const partPath = path.join(ROOT_DIR, partRel);
      if (!fs.existsSync(partPath)) {
        throw new Error(`Missing part file: ${partRel}`);
      }
      written += await appendPart(partPath, outStream, hash);
    }
    await new Promise((resolve, reject) => {
      outStream.on('finish', resolve);
      outStream.on('error', reject);
      outStream.end();
    });

    const digest = hash.digest('hex');
    if (written !== entry.totalBytes || digest !== entry.sha256) {
      throw new Error(`Checksum mismatch for ${entry.file}: got ${written} bytes (${digest})`);
    }
    fs.renameSync(tempPath, targetPath);
    console.log(`Restored: ${entry.file} (${written} bytes)`);
  } catch (err) {
    outStream.destroy();
    if (fs.existsSync(tempPath)) fs.rmSync(tempPath, { force: true });
    throw err;
  }
}

/**
 * Verifies every part chunk referenced in .parts-manifest.json and restores or checks targets.
 */
async function main() {
  const verifyOnly = process.argv.includes('--verify');
  const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));

  for (const entry of manifest.files) {
    for (const partRel of entry.parts) {
      const partPath = path.join(ROOT_DIR, partRel);
      if (!fs.existsSync(partPath)) {
        throw new Error(`Missing part file: ${partRel}`);
      }
    }

    if (verifyOnly) {
      const targetPath = path.join(ROOT_DIR, entry.file);
      const actual = await hashFile(targetPath);
      if (actual.bytes !== entry.totalBytes || actual.sha256 !== entry.sha256) {
        throw new Error(`Verification failed for ${entry.file}`);
      }
      console.log(`Verified: ${entry.file} (${actual.bytes} bytes, ${entry.parts.length} parts)`);
    } else {
      await reassembleEntry(entry);
    }
  }
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
