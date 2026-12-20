// Hierarchical saved files & folders workspace stored in localStorage.
//
// {
//   "format": "simplecpp-workspace",
//   "version": 1,
//   "nodes": [
//     { "id": "f_1", "type": "folder", "name": "Lab 1", "parentId": null },
//     { "id": "n_1", "type": "file", "name": "hello.cpp", "parentId": "f_1", "content": "..." }
//   ],
//   "expanded": ["f_1"]
// }
//
// On first load (when no workspace document exists yet), any legacy projects
// saved under `simplecpp.projects` are migrated automatically so existing users
// keep their saved code.

import { loadSavedProjects } from './projects.js';

export const WORKSPACE_STORAGE_KEY = 'simplecpp.workspace';
export const WORKSPACE_FORMAT = 'simplecpp-workspace';
export const WORKSPACE_FORMAT_VERSION = 1;

const HEADER_EXT_RE = /\.(h|hpp|hh|hxx)$/i;
const SOURCE_EXT_RE = /\.(cpp|cc|cxx|c)$/i;
const IMPORTABLE_EXT_RE = /\.(cpp|cc|cxx|c|h|hpp|hh|hxx|txt)$/i;

let idCounter = 0;
function makeId(prefix) {
  idCounter += 1;
  return `${prefix}_${Date.now().toString(36)}_${idCounter.toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

export function isHeaderFile(name) {
  return HEADER_EXT_RE.test(name);
}

export function isSourceFile(name) {
  return SOURCE_EXT_RE.test(name);
}

export function isImportableFileName(name) {
  return typeof name === 'string' && IMPORTABLE_EXT_RE.test(name.trim());
}

export function isHiddenOrSystemSegment(segment) {
  return typeof segment !== 'string' || !segment || segment === '__MACOSX' || segment.startsWith('.');
}

export function ensureCppExtension(name) {
  const trimmed = name.trim();
  if (!trimmed) return '';
  // Keep explicit extensions (e.g. .cpp, .h, .hpp, .cc, .c, .txt); otherwise add .cpp.
  return /\.[a-z0-9]+$/i.test(trimmed) ? trimmed : `${trimmed}.cpp`;
}

export function validateNodeName(raw) {
  if (typeof raw !== 'string') return { ok: false, error: 'Name must be a string.' };
  const name = raw.trim();
  if (!name) return { ok: false, error: 'Name cannot be empty.' };
  if (name === '.' || name === '..') return { ok: false, error: 'Invalid name.' };
  if (/[\\/\0]/.test(name)) return { ok: false, error: 'Name cannot contain "/" or "\\".' };
  return { ok: true, name };
}

function normalizeNodes(rawNodes) {
  if (!Array.isArray(rawNodes)) return [];
  const byId = new Map();
  for (const raw of rawNodes) {
    if (!raw || typeof raw !== 'object') continue;
    if (typeof raw.id !== 'string' || !raw.id) continue;
    if (raw.type !== 'folder' && raw.type !== 'file') continue;
    const v = validateNodeName(raw.name);
    if (!v.ok) continue;
    if (byId.has(raw.id)) continue;
    const parentId = typeof raw.parentId === 'string' && raw.parentId ? raw.parentId : null;
    if (raw.type === 'folder') {
      byId.set(raw.id, { id: raw.id, type: 'folder', name: v.name, parentId });
    } else {
      const content = typeof raw.content === 'string' ? raw.content : '';
      byId.set(raw.id, { id: raw.id, type: 'file', name: v.name, parentId, content });
    }
  }

  // Ensure every parentId points to an existing folder and has no cycles.
  for (const node of byId.values()) {
    if (node.parentId) {
      const parent = byId.get(node.parentId);
      if (!parent || parent.type !== 'folder') {
        node.parentId = null;
      }
    }
  }
  for (const node of byId.values()) {
    const seen = new Set([node.id]);
    let cur = node.parentId;
    while (cur) {
      if (seen.has(cur)) {
        node.parentId = null;
        break;
      }
      seen.add(cur);
      cur = byId.get(cur)?.parentId ?? null;
    }
  }

  // Deduplicate sibling names cleanly so corrupt data can never break lookups.
  const used = new Map(); // parentKey -> Set(lowerName)
  const nodes = [];
  for (const node of byId.values()) {
    const key = node.parentId ?? '__root__';
    let set = used.get(key);
    if (!set) {
      set = new Set();
      used.set(key, set);
    }
    let candidate = node.name;
    let suffix = 2;
    while (set.has(candidate.toLowerCase())) {
      if (node.type === 'file' && /\.[^.]+$/.test(node.name)) {
        const dot = node.name.lastIndexOf('.');
        candidate = `${node.name.slice(0, dot)} (${suffix})${node.name.slice(dot)}`;
      } else {
        candidate = `${node.name} (${suffix})`;
      }
      suffix += 1;
    }
    node.name = candidate;
    set.add(candidate.toLowerCase());
    nodes.push(node);
  }
  return nodes;
}

function uniqueSiblingName(nodes, parentId, desiredName, isFile) {
  const existing = new Set(
    nodes
      .filter(n => n.parentId === parentId)
      .map(n => n.name.toLowerCase()),
  );
  if (!existing.has(desiredName.toLowerCase())) return desiredName;
  let suffix = 2;
  while (true) {
    let candidate;
    if (isFile && /\.[^.]+$/.test(desiredName)) {
      const dot = desiredName.lastIndexOf('.');
      candidate = `${desiredName.slice(0, dot)} (${suffix})${desiredName.slice(dot)}`;
    } else {
      candidate = `${desiredName} (${suffix})`;
    }
    if (!existing.has(candidate.toLowerCase())) return candidate;
    suffix += 1;
  }
}

function migrateLegacyProjects() {
  const legacy = loadSavedProjects();
  if (!legacy.length) return { nodes: [], expanded: [] };

  const nodes = [];
  const expanded = [];

  for (const project of legacy) {
    const safeProjectName = project.name.replace(/[\\/\0]+/g, '-').trim() || 'Saved';
    if (project.files.length === 1) {
      const only = project.files[0];
      const fileName = uniqueSiblingName(nodes, null, ensureCppExtension(safeProjectName), true);
      nodes.push({
        id: makeId('n'),
        type: 'file',
        name: fileName,
        parentId: null,
        content: only.content,
      });
    } else {
      const folderName = uniqueSiblingName(nodes, null, safeProjectName, false);
      const folderId = makeId('f');
      nodes.push({
        id: folderId,
        type: 'folder',
        name: folderName,
        parentId: null,
      });
      expanded.push(folderId);
      for (const file of project.files) {
        const safeFileName = file.name.replace(/[\\/\0]+/g, '-').trim() || 'main.cpp';
        const finalName = uniqueSiblingName(nodes, folderId, safeFileName, true);
        nodes.push({
          id: makeId('n'),
          type: 'file',
          name: finalName,
          parentId: folderId,
          content: file.content,
        });
      }
    }
  }

  return { nodes, expanded };
}

export function loadWorkspace() {
  try {
    const raw = localStorage.getItem(WORKSPACE_STORAGE_KEY);
    if (raw === null) {
      const migrated = migrateLegacyProjects();
      if (migrated.nodes.length) saveWorkspace(migrated);
      return migrated;
    }
    const data = JSON.parse(raw);
    if (!data || data.format !== WORKSPACE_FORMAT || data.version !== WORKSPACE_FORMAT_VERSION) {
      return { nodes: [], expanded: [] };
    }
    const nodes = normalizeNodes(data.nodes);
    const folderIds = new Set(nodes.filter(n => n.type === 'folder').map(n => n.id));
    const expanded = Array.isArray(data.expanded)
      ? [...new Set(data.expanded.filter(id => folderIds.has(id)))]
      : [];
    return { nodes, expanded };
  } catch {
    return { nodes: [], expanded: [] };
  }
}

export function saveWorkspace(state) {
  const folderIds = new Set(state.nodes.filter(n => n.type === 'folder').map(n => n.id));
  const payload = {
    format: WORKSPACE_FORMAT,
    version: WORKSPACE_FORMAT_VERSION,
    nodes: state.nodes.map(n => (
      n.type === 'folder'
        ? { id: n.id, type: 'folder', name: n.name, parentId: n.parentId ?? null }
        : { id: n.id, type: 'file', name: n.name, parentId: n.parentId ?? null, content: n.content }
    )),
    expanded: [...new Set((state.expanded || []).filter(id => folderIds.has(id)))],
  };
  try {
    localStorage.setItem(WORKSPACE_STORAGE_KEY, JSON.stringify(payload));
  } catch (err) {
    if (err && (err.name === 'QuotaExceededError' || err.code === 22)) {
      throw new Error('Browser storage is full (~5 MB limit). Export or delete some files to free space.');
    }
    throw err;
  }
}

export function getNodeById(state, id) {
  if (!id) return null;
  return state.nodes.find(n => n.id === id) || null;
}

export function getNodePath(state, id) {
  const parts = [];
  const seen = new Set();
  let cur = getNodeById(state, id);
  while (cur && !seen.has(cur.id)) {
    seen.add(cur.id);
    parts.unshift(cur.name);
    cur = cur.parentId ? getNodeById(state, cur.parentId) : null;
  }
  return parts.join('/');
}

export function getChildren(state, parentId = null) {
  return state.nodes
    .filter(n => (n.parentId ?? null) === (parentId ?? null))
    .sort((a, b) => {
      if (a.type !== b.type) return a.type === 'folder' ? -1 : 1;
      return a.name.localeCompare(b.name, undefined, { sensitivity: 'base', numeric: true });
    });
}

export function getAllFolders(state) {
  const result = [];
  function walk(parentId, depth, prefix) {
    const folders = getChildren(state, parentId).filter(n => n.type === 'folder');
    for (const folder of folders) {
      const path = prefix ? `${prefix}/${folder.name}` : folder.name;
      result.push({ id: folder.id, name: folder.name, path, depth });
      walk(folder.id, depth + 1, path);
    }
  }
  walk(null, 0, '');
  return result;
}

export function getDescendantIds(state, folderId) {
  const descendants = new Set();
  const stack = [folderId];
  while (stack.length) {
    const current = stack.pop();
    for (const node of state.nodes) {
      if (node.parentId === current && !descendants.has(node.id)) {
        descendants.add(node.id);
        if (node.type === 'folder') stack.push(node.id);
      }
    }
  }
  return descendants;
}

export function isDescendant(state, candidateId, ancestorId) {
  if (!candidateId || !ancestorId) return false;
  if (candidateId === ancestorId) return true;
  return getDescendantIds(state, ancestorId).has(candidateId);
}

export function findSiblingByName(state, parentId, name, excludeId = null) {
  const lower = name.trim().toLowerCase();
  return state.nodes.find(
    n => (n.parentId ?? null) === (parentId ?? null) &&
      n.id !== excludeId &&
      n.name.toLowerCase() === lower,
  ) || null;
}

export function expandAncestors(state, nodeId) {
  let cur = getNodeById(state, nodeId);
  while (cur) {
    if (cur.type === 'folder' && !state.expanded.includes(cur.id)) {
      state.expanded.push(cur.id);
    }
    cur = cur.parentId ? getNodeById(state, cur.parentId) : null;
  }
}

export function createFolder(state, parentId, rawName) {
  const v = validateNodeName(rawName);
  if (!v.ok) throw new Error(v.error);
  const targetParent = parentId ? getNodeById(state, parentId) : null;
  if (parentId && (!targetParent || targetParent.type !== 'folder')) {
    throw new Error('Target parent folder does not exist.');
  }
  if (findSiblingByName(state, targetParent ? targetParent.id : null, v.name)) {
    throw new Error(`A folder or file named "${v.name}" already exists here.`);
  }
  const folder = {
    id: makeId('f'),
    type: 'folder',
    name: v.name,
    parentId: targetParent ? targetParent.id : null,
  };
  state.nodes.push(folder);
  if (targetParent) expandAncestors(state, targetParent.id);
  state.expanded.push(folder.id);
  saveWorkspace(state);
  return folder;
}

export function createFile(state, parentId, rawName, content = '', { autoExt = true } = {}) {
  const prepared = autoExt ? ensureCppExtension(rawName) : rawName;
  const v = validateNodeName(prepared);
  if (!v.ok) throw new Error(v.error);
  const targetParent = parentId ? getNodeById(state, parentId) : null;
  if (parentId && (!targetParent || targetParent.type !== 'folder')) {
    throw new Error('Target folder does not exist.');
  }
  if (findSiblingByName(state, targetParent ? targetParent.id : null, v.name)) {
    throw new Error(`A file or folder named "${v.name}" already exists here.`);
  }
  const file = {
    id: makeId('n'),
    type: 'file',
    name: v.name,
    parentId: targetParent ? targetParent.id : null,
    content: typeof content === 'string' ? content : '',
  };
  state.nodes.push(file);
  if (targetParent) expandAncestors(state, targetParent.id);
  saveWorkspace(state);
  return file;
}

export function upsertFile(state, parentId, rawName, content = '', { autoExt = true } = {}) {
  const prepared = autoExt ? ensureCppExtension(rawName) : rawName;
  const v = validateNodeName(prepared);
  if (!v.ok) throw new Error(v.error);
  const targetParent = parentId ? getNodeById(state, parentId) : null;
  if (parentId && (!targetParent || targetParent.type !== 'folder')) {
    throw new Error('Target folder does not exist.');
  }
  const parentKey = targetParent ? targetParent.id : null;
  const existing = findSiblingByName(state, parentKey, v.name);
  if (existing) {
    if (existing.type !== 'file') {
      throw new Error(`A folder named "${v.name}" already exists here.`);
    }
    existing.name = v.name;
    existing.content = typeof content === 'string' ? content : '';
    if (targetParent) expandAncestors(state, targetParent.id);
    saveWorkspace(state);
    return { file: existing, updated: true };
  }
  const file = createFile(state, parentKey, v.name, content, { autoExt: false });
  return { file, updated: false };
}

export function saveFilesAsFolder(state, parentId, rawFolderName, fileList) {
  const v = validateNodeName(rawFolderName);
  if (!v.ok) throw new Error(v.error);
  const targetParent = parentId ? getNodeById(state, parentId) : null;
  if (parentId && (!targetParent || targetParent.type !== 'folder')) {
    throw new Error('Target parent folder does not exist.');
  }
  const parentKey = targetParent ? targetParent.id : null;
  let folder = findSiblingByName(state, parentKey, v.name);
  let updated = false;
  if (folder) {
    if (folder.type !== 'folder') {
      throw new Error(`A file named "${v.name}" already exists here.`);
    }
    updated = true;
  } else {
    folder = {
      id: makeId('f'),
      type: 'folder',
      name: v.name,
      parentId: parentKey,
    };
    state.nodes.push(folder);
  }

  const savedFiles = [];
  for (const item of fileList) {
    const fileV = validateNodeName(item.name);
    if (!fileV.ok) continue;
    const existing = findSiblingByName(state, folder.id, fileV.name);
    if (existing && existing.type === 'file') {
      existing.name = fileV.name;
      existing.content = item.content;
      savedFiles.push(existing);
    } else if (!existing) {
      const created = {
        id: makeId('n'),
        type: 'file',
        name: fileV.name,
        parentId: folder.id,
        content: item.content,
      };
      state.nodes.push(created);
      savedFiles.push(created);
    }
  }

  expandAncestors(state, folder.id);
  saveWorkspace(state);
  return { folder, files: savedFiles, updated };
}

export function updateFileContent(state, fileId, content) {
  const node = getNodeById(state, fileId);
  if (!node || node.type !== 'file') return false;
  if (node.content === content) return true;
  node.content = content;
  saveWorkspace(state);
  return true;
}

export function renameNode(state, id, rawNewName) {
  const node = getNodeById(state, id);
  if (!node) throw new Error('Item not found.');
  const v = validateNodeName(rawNewName);
  if (!v.ok) throw new Error(v.error);
  if (findSiblingByName(state, node.parentId, v.name, node.id)) {
    throw new Error(`An item named "${v.name}" already exists in this folder.`);
  }
  node.name = v.name;
  saveWorkspace(state);
  return node;
}

export function moveNode(state, id, targetParentId) {
  const node = getNodeById(state, id);
  if (!node) throw new Error('Item not found.');
  const destId = targetParentId || null;
  if ((node.parentId ?? null) === destId) return node;
  if (destId) {
    const dest = getNodeById(state, destId);
    if (!dest || dest.type !== 'folder') throw new Error('Destination folder not found.');
    if (node.type === 'folder' && isDescendant(state, destId, node.id)) {
      throw new Error('Cannot move a folder into itself or one of its subfolders.');
    }
  }
  if (findSiblingByName(state, destId, node.name, node.id)) {
    throw new Error(`An item named "${node.name}" already exists in the destination folder.`);
  }
  node.parentId = destId;
  if (destId) expandAncestors(state, destId);
  saveWorkspace(state);
  return node;
}

export function suggestCopyName(state, parentId, desiredName, isFile = true) {
  return uniqueSiblingName(state.nodes, parentId ?? null, desiredName, isFile);
}

export function duplicateFile(state, fileId) {
  const node = getNodeById(state, fileId);
  if (!node || node.type !== 'file') throw new Error('File not found.');
  const copyName = uniqueSiblingName(state.nodes, node.parentId, node.name, true);
  return createFile(state, node.parentId, copyName, node.content, { autoExt: false });
}

export function deleteNode(state, id) {
  const node = getNodeById(state, id);
  if (!node) return [];
  const toDelete = new Set([id]);
  if (node.type === 'folder') {
    for (const desc of getDescendantIds(state, id)) toDelete.add(desc);
  }
  state.nodes = state.nodes.filter(n => !toDelete.has(n.id));
  state.expanded = state.expanded.filter(fid => !toDelete.has(fid));
  saveWorkspace(state);
  return [...toDelete];
}

export function toggleFolderExpanded(state, folderId, force) {
  const idx = state.expanded.indexOf(folderId);
  const expand = typeof force === 'boolean' ? force : idx < 0;
  if (expand && idx < 0) state.expanded.push(folderId);
  else if (!expand && idx >= 0) state.expanded.splice(idx, 1);
  saveWorkspace(state);
  return expand;
}

export function collapseAllFolders(state) {
  if (!state.expanded.length) return false;
  state.expanded = [];
  saveWorkspace(state);
  return true;
}

export function getHeaderFilesForCompilation(state, excludePaths = new Set()) {
  const headers = [];
  for (const node of state.nodes) {
    if (node.type !== 'file' || !isHeaderFile(node.name)) continue;
    const path = getNodePath(state, node.id);
    if (excludePaths.has(path)) continue;
    headers.push({ name: path, content: node.content });
  }
  return headers;
}

export function collectExportEntries(state, selectedIds = null, { stripPrefix = '' } = {}) {
  let allowedIds;
  if (selectedIds === null) {
    allowedIds = new Set(state.nodes.map(n => n.id));
  } else {
    allowedIds = new Set();
    for (const id of selectedIds) {
      const node = getNodeById(state, id);
      if (!node) continue;
      allowedIds.add(node.id);
      if (node.type === 'folder') {
        for (const desc of getDescendantIds(state, node.id)) allowedIds.add(desc);
      }
    }
  }

  const prefix = stripPrefix ? stripPrefix.replace(/\/+$/, '') + '/' : '';
  const relPath = (full) => (prefix && full.startsWith(prefix) ? full.slice(prefix.length) : full);
  const entries = [];

  for (const node of state.nodes) {
    if (!allowedIds.has(node.id)) continue;
    if (node.type === 'file') {
      entries.push({ path: relPath(getNodePath(state, node.id)), content: node.content, isFolder: false });
    } else if (node.type === 'folder') {
      const hasIncludedChild = state.nodes.some(n => n.parentId === node.id && allowedIds.has(n.id));
      if (!hasIncludedChild) {
        entries.push({ path: relPath(getNodePath(state, node.id)), isFolder: true });
      }
    }
  }

  entries.sort((a, b) => a.path.localeCompare(b.path, undefined, { sensitivity: 'base' }));
  return entries;
}

function resolveExistingFolderPath(state, baseParentId, segments) {
  let cur = baseParentId || null;
  for (const seg of segments) {
    const match = findSiblingByName(state, cur, seg);
    if (!match || match.type !== 'folder') return { exists: false, folderId: null };
    cur = match.id;
  }
  return { exists: true, folderId: cur };
}

export function findImportConflicts(state, baseParentId, incomingFiles) {
  const conflicts = [];
  const seen = new Set();
  const basePath = baseParentId ? getNodePath(state, baseParentId) : '';
  for (const item of incomingFiles) {
    const parts = item.path.split('/').filter(Boolean);
    if (!parts.length) continue;
    const fileName = parts.pop();
    const { exists, folderId } = resolveExistingFolderPath(state, baseParentId, parts);
    if (!exists) continue;
    const existing = findSiblingByName(state, folderId, fileName);
    if (existing) {
      const display = basePath ? `${basePath}/${item.path}` : item.path;
      const key = display.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        conflicts.push(display);
      }
    }
  }
  return conflicts;
}

export function importEntries(state, baseParentId, incomingFiles, incomingFolders = [], conflictMode = 'copy') {
  const prevNodes = state.nodes.map(n => ({ ...n }));
  const prevExpanded = [...state.expanded];

  let created = 0;
  let overwritten = 0;
  let foldersCreated = 0;
  const importedNodes = [];
  const rootParent = baseParentId ? getNodeById(state, baseParentId) : null;
  const startParentId = (rootParent && rootParent.type === 'folder') ? rootParent.id : null;

  function ensureFolder(segments) {
    let cur = startParentId;
    for (const seg of segments) {
      const v = validateNodeName(seg);
      if (!v.ok) continue;
      const existing = findSiblingByName(state, cur, v.name);
      if (existing && existing.type === 'folder') {
        cur = existing.id;
      } else {
        const folderName = existing ? uniqueSiblingName(state.nodes, cur, v.name, false) : v.name;
        const folder = { id: makeId('f'), type: 'folder', name: folderName, parentId: cur };
        state.nodes.push(folder);
        foldersCreated += 1;
        cur = folder.id;
      }
      if (!state.expanded.includes(cur)) state.expanded.push(cur);
    }
    return cur;
  }

  try {
    if (startParentId) expandAncestors(state, startParentId);
    for (const folderPath of incomingFolders) {
      const parts = folderPath.split('/').filter(Boolean);
      if (parts.length) ensureFolder(parts);
    }

    for (const item of incomingFiles) {
      const parts = item.path.split('/').filter(Boolean);
      if (!parts.length) continue;
      const rawFileName = parts.pop();
      const v = validateNodeName(rawFileName);
      if (!v.ok) continue;
      const folderId = ensureFolder(parts);
      const existing = findSiblingByName(state, folderId, v.name);
      if (existing && existing.type === 'file' && conflictMode === 'overwrite') {
        existing.content = typeof item.content === 'string' ? item.content : '';
        overwritten += 1;
        importedNodes.push(existing);
      } else {
        const finalName = existing ? uniqueSiblingName(state.nodes, folderId, v.name, true) : v.name;
        const file = {
          id: makeId('n'),
          type: 'file',
          name: finalName,
          parentId: folderId,
          content: typeof item.content === 'string' ? item.content : '',
        };
        state.nodes.push(file);
        created += 1;
        importedNodes.push(file);
      }
    }

    saveWorkspace(state);
    return { created, overwritten, foldersCreated, importedNodes };
  } catch (err) {
    state.nodes = prevNodes;
    state.expanded = prevExpanded;
    throw err;
  }
}
