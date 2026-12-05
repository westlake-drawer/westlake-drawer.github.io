import {copyFile, mkdir, readFile, writeFile} from 'node:fs/promises';
import path from 'node:path';

const root = process.cwd();
const dataDir = path.join(root, 'mcp', 'data');
await mkdir(dataDir, {recursive: true});
await copyFile(path.join(root, 'static', 'search-index.json'), path.join(dataDir, 'search-index.json'));
await writeFile(path.join(dataDir, 'paths.json'), await readFile(path.join(root, 'src', 'data', 'paths.json')));

// Publish paths.json with the built site so the standalone MCP package
// (westlake-drawer-mcp) can fetch it from the origin instead of falling
// back to its bundled snapshot.
await copyFile(path.join(root, 'src', 'data', 'paths.json'), path.join(root, 'static', 'paths.json'));
console.log('mcp data synced');
