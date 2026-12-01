// Runs the Tailwind watcher and the Express server (auto-restarting) together,
// without extra packages. Works on Windows, macOS and Linux.
const { spawn } = require('node:child_process');
const path = require('node:path');

const root = path.join(__dirname, '..');
const tailwindBin = path.join(root, 'node_modules', 'tailwindcss', 'lib', 'cli.js');

const procs = [
  spawn(process.execPath, [tailwindBin, '-i', './src/input.css', '-o', './public/css/styles.css', '--watch'], { cwd: root, stdio: 'inherit' }),
  spawn(process.execPath, ['--watch-path=server.js', 'server.js'], { cwd: root, stdio: 'inherit', env: { ...process.env, NODE_ENV: 'development' } }),
];

const stop = () => { procs.forEach((p) => p.kill()); process.exit(); };
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
procs.forEach((p) => p.on('exit', (code) => { if (code) stop(); }));
