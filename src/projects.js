// Saved projects live in localStorage as a single versioned JSON document:
//
// {
//   "format": "simplecpp-projects",
//   "version": 1,
//   "projects": [
//     {
//       "name": "My project",
//       "activeFile": "main.cpp",
//       "files": [{ "name": "main.cpp", "content": "..." }]
//     }
//   ]
// }
//
// Keeping the schema explicit and validating it on read means a corrupt or
// unrelated localStorage value can never break the editor on startup.

export const PROJECTS_STORAGE_KEY = 'simplecpp.projects';
export const PROJECTS_FORMAT = 'simplecpp-projects';
export const PROJECTS_FORMAT_VERSION = 1;

function normalizeProject(raw) {
  if (!raw || typeof raw !== 'object') return null;
  if (typeof raw.name !== 'string') return null;
  const name = raw.name.trim();
  if (!name || !Array.isArray(raw.files) || raw.files.length === 0) return null;

  const seen = new Set();
  const files = [];
  for (const file of raw.files) {
    if (!file || typeof file.name !== 'string' || typeof file.content !== 'string') return null;
    if (!file.name || seen.has(file.name)) return null;
    seen.add(file.name);
    files.push({ name: file.name, content: file.content });
  }

  const activeFile = typeof raw.activeFile === 'string' && seen.has(raw.activeFile)
    ? raw.activeFile
    : files[0].name;
  return { name, activeFile, files };
}

export function loadSavedProjects() {
  try {
    const raw = localStorage.getItem(PROJECTS_STORAGE_KEY);
    if (!raw) return [];
    const data = JSON.parse(raw);
    if (!data || data.format !== PROJECTS_FORMAT ||
        data.version !== PROJECTS_FORMAT_VERSION || !Array.isArray(data.projects)) {
      return [];
    }
    const projects = [];
    const seen = new Set();
    for (const entry of data.projects) {
      const project = normalizeProject(entry);
      if (project && !seen.has(project.name)) {
        seen.add(project.name);
        projects.push(project);
      }
    }
    return projects;
  } catch {
    return [];
  }
}

export function saveSavedProject(name, files, activeFile) {
  const project = normalizeProject({ name, files, activeFile });
  if (!project) throw new Error('Project needs a name and at least one file.');

  const projects = loadSavedProjects();
  const index = projects.findIndex(p => p.name === project.name);
  const updated = index >= 0;
  if (updated) projects[index] = project;
  else projects.push(project);

  const payload = {
    format: PROJECTS_FORMAT,
    version: PROJECTS_FORMAT_VERSION,
    projects,
  };
  localStorage.setItem(PROJECTS_STORAGE_KEY, JSON.stringify(payload));
  return { project, updated };
}
