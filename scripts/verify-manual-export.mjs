#!/usr/bin/env node
import { createHash } from 'node:crypto';
import { constants } from 'node:fs';
import { open } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { pathToFileURL } from 'node:url';

const REQUIRED_EXPORTS = ['roles.sql', 'schema.sql', 'data.sql'];

export async function verifyManualExport(directory) {
  const root = resolve(directory);
  const files = [];
  for (const name of REQUIRED_EXPORTS) {
    const path = join(root, name);
    let handle;
    try {
      handle = await open(path, constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0));
    } catch (error) {
      if (error?.code === 'ENOENT') throw new Error(`Missing required export file: ${name}`);
      if (error?.code === 'ELOOP') throw new Error(`Export artifact must be a regular, non-symlink file: ${name}`);
      throw error;
    }
    let bytes;
    try {
      const info = await handle.stat();
      if (!info.isFile()) throw new Error(`Export artifact must be a regular, non-symlink file: ${name}`);
      if (info.size <= 0) throw new Error(`Export file is empty: ${name}`);
      bytes = await handle.readFile();
      if (bytes.length !== info.size) throw new Error(`File changed while being read: ${name}`);
    } finally {
      await handle.close();
    }
    files.push({
      name,
      size_bytes: bytes.length,
      sha256: createHash('sha256').update(bytes).digest('hex'),
    });
  }
  return {
    format: 'nexora-manual-logical-export-manifest-v1',
    generated_at: new Date().toISOString(),
    files,
    limitations: [
      'This verifies presence, non-empty size and SHA-256 hashes only; it does not parse SQL or prove a successful restore.',
      'Supabase CLI default database dumps exclude managed Auth/Storage schemas and other project-level resources.',
      'This is a manual logical database export, not a complete Supabase project backup.',
    ],
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const directory = process.argv[2];
  if (!directory || process.argv.length !== 3) {
    console.error('Usage: node scripts/verify-manual-export.mjs <export-directory>');
    process.exitCode = 2;
  } else {
    try {
      const manifest = await verifyManualExport(directory);
      process.stdout.write(`${JSON.stringify(manifest, null, 2)}\n`);
    } catch (error) {
      console.error(`Export verification failed: ${error.message}`);
      process.exitCode = 1;
    }
  }
}
