// ZIP creation and extraction (via fflate) plus external file/folder drop reading.
import { zipSync, unzipSync, strToU8, strFromU8 } from 'fflate';
import { isImportableFileName, isHiddenOrSystemSegment } from './workspace.js';

function cleanRelativePath(rawPath) {
  if (typeof rawPath !== 'string') return null;
  const normalized = rawPath.replace(/\\/g, '/').replace(/^\/+/, '').replace(/\/+$/, '');
  if (!normalized) return null;
  const segments = normalized.split('/').filter(Boolean);
  if (!segments.length) return null;
  for (const seg of segments) {
    if (seg === '.' || seg === '..') return null;
    if (isHiddenOrSystemSegment(seg)) return null;
  }
  return segments;
}

export function createZipBlob(entries) {
  const tree = {};
  for (const entry of entries) {
    if (entry.isFolder) {
      const dirPath = entry.path.replace(/\/+$/, '') + '/';
      tree[dirPath] = new Uint8Array(0);
    } else {
      tree[entry.path] = strToU8(entry.content ?? '');
    }
  }
  const zipped = zipSync(tree, { level: 6 });
  return new Blob([zipped], { type: 'application/zip' });
}

export function extractZipEntries(buffer) {
  const unzipped = unzipSync(new Uint8Array(buffer));
  const files = [];
  const folders = [];
  let skipped = 0;

  for (const [rawName, data] of Object.entries(unzipped)) {
    const isDir = rawName.endsWith('/');
    const segments = cleanRelativePath(rawName);
    if (!segments) {
      if (!isDir && rawName && !rawName.startsWith('__MACOSX/')) skipped += 1;
      continue;
    }
    const cleanPath = segments.join('/');
    if (isDir) {
      folders.push(cleanPath);
      continue;
    }
    const fileName = segments[segments.length - 1];
    if (!isImportableFileName(fileName)) {
      skipped += 1;
      continue;
    }
    files.push({ path: cleanPath, content: strFromU8(data) });
  }

  return { files, folders, skipped };
}

export async function readFileListForImport(fileList, { fromDirectory = false } = {}) {
  const files = [];
  const folders = [];
  let skipped = 0;

  for (const file of Array.from(fileList)) {
    if (!fromDirectory && /\.zip$/i.test(file.name)) {
      const buf = await file.arrayBuffer();
      const extracted = extractZipEntries(buf);
      files.push(...extracted.files);
      folders.push(...extracted.folders);
      skipped += extracted.skipped;
      continue;
    }

    const rawPath = (fromDirectory && file.webkitRelativePath) ? file.webkitRelativePath : file.name;
    const segments = cleanRelativePath(rawPath);
    if (!segments) {
      skipped += 1;
      continue;
    }
    const fileName = segments[segments.length - 1];
    if (!isImportableFileName(fileName)) {
      skipped += 1;
      continue;
    }
    const content = await file.text();
    files.push({ path: segments.join('/'), content });
  }

  return { files, folders, skipped };
}

function readAllDirectoryEntries(dirReader) {
  return new Promise((resolve, reject) => {
    const all = [];
    function next() {
      dirReader.readEntries((batch) => {
        if (!batch.length) resolve(all);
        else { all.push(...batch); next(); }
      }, reject);
    }
    next();
  });
}

function entryToFile(fileEntry) {
  return new Promise((resolve, reject) => fileEntry.file(resolve, reject));
}

export async function readDataTransferForImport(dataTransfer) {
  const items = Array.from(dataTransfer.items || []).filter(i => i.kind === 'file');
  const entries = items
    .map(i => (typeof i.webkitGetAsEntry === 'function' ? i.webkitGetAsEntry() : null))
    .filter(Boolean);

  if (!entries.length) {
    return readFileListForImport(dataTransfer.files || [], { fromDirectory: false });
  }

  const files = [];
  const folders = [];
  let skipped = 0;

  async function walk(entry, prefix) {
    if (isHiddenOrSystemSegment(entry.name)) {
      if (entry.isFile) skipped += 1;
      return;
    }
    const currentPath = prefix ? `${prefix}/${entry.name}` : entry.name;
    if (entry.isDirectory) {
      folders.push(currentPath);
      const children = await readAllDirectoryEntries(entry.createReader());
      for (const child of children) await walk(child, currentPath);
    } else if (entry.isFile) {
      if (!prefix && /\.zip$/i.test(entry.name)) {
        const file = await entryToFile(entry);
        const extracted = extractZipEntries(await file.arrayBuffer());
        files.push(...extracted.files);
        folders.push(...extracted.folders);
        skipped += extracted.skipped;
        return;
      }
      if (!isImportableFileName(entry.name)) {
        skipped += 1;
        return;
      }
      const file = await entryToFile(entry);
      files.push({ path: currentPath, content: await file.text() });
    }
  }

  for (const entry of entries) await walk(entry, '');
  return { files, folders, skipped };
}
