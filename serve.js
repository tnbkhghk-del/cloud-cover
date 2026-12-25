// Small local server with no dependencies: node serve.js [port]. Browsers do not load
// JavaScript modules from a double-clicked file, so a booth laptop runs this instead.
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {extname, join, normalize, sep} from 'node:path';
import {fileURLToPath} from 'node:url';

const root = fileURLToPath(new URL('.', import.meta.url));
const port = Number(process.argv[2]) || 4173;
const types = {'.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css'};

createServer(async (request, response) => {
    const refuse = () => response.writeHead(404, {'content-type': 'text/plain'}).end('Not found');
    try {
        const path = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
        const file = normalize(join(root, path === '/' ? 'index.html' : path));
        const type = types[extname(file)];
        if (!file.startsWith(root) || !type || file.slice(root.length).split(sep).some((part) => part.startsWith('.'))) {
            refuse();
            return;
        }
        const body = await readFile(file);
        response.writeHead(200, {'content-type': `${type}; charset=utf-8`, 'cache-control': 'no-store'}).end(body);
    } catch {
        refuse();
    }
}).listen(port, '127.0.0.1', () => console.log(`Cloud Cover: http://localhost:${port}`));
