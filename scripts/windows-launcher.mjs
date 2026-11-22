import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { createServer } from 'node:net';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const commandPrompt = join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'cmd.exe');
const host = '127.0.0.1';

function addressFor(port) {
  return 'http://' + host + ':' + port + '/entrar';
}

async function isReady(address) {
  try {
    const response = await fetch(address, { signal: AbortSignal.timeout(2000), redirect: 'manual' });
    if (!response.ok) {
      await response.body?.cancel();
      return false;
    }
    return (await response.text()).includes('<title>Entrar | FLG Select</title>');
  } catch {
    return false;
  }
}

function canListen(port) {
  return new Promise((resolve) => {
    const socket = createServer();
    socket.once('error', () => resolve(false));
    socket.listen({ host, port, exclusive: true }, () => socket.close(() => resolve(true)));
  });
}

async function selectPort() {
  const preferred = Number(process.env.PORT || 3000);
  if (!Number.isInteger(preferred) || preferred < 1024 || preferred > 65535) {
    throw new Error('A variável PORT deve indicar uma porta entre 1024 e 65535.');
  }
  for (let port = preferred; port <= Math.min(preferred + 10, 65535); port++) {
    if (await canListen(port)) return { port, reuse: false };
    if (await isReady(addressFor(port))) return { port, reuse: true };
  }
  throw new Error('As portas para o FLG Select estão ocupadas.');
}

function run(file, args) {
  const child = spawn(file, args, { cwd: root, stdio: 'inherit' });
  return new Promise((resolve) => {
    child.once('error', (error) => resolve({ error }));
    child.once('exit', (code) => resolve({ code }));
  });
}

async function openBrowser(address) {
  console.log('FLG Select disponível em ' + address);
  const { code } = await run(commandPrompt, ['/d', '/c', 'start', '', address]);
  if (code !== 0) console.log('O navegador não abriu automaticamente. Use o endereço acima.');
}

async function main() {
  const { port, reuse } = await selectPort();
  const address = addressFor(port);
  if (reuse) {
    console.log('O FLG Select já está rodando.');
    await openBrowser(address);
    return;
  }

  const dependencies = join(root, 'node_modules');
  if (!existsSync(join(dependencies, '.package-lock.json')) ||
      !existsSync(join(dependencies, 'next', 'dist', 'bin', 'next'))) {
    console.log('Instalando as dependências do projeto...');
    const { code, error } = await run(commandPrompt, ['/d', '/c', 'npm.cmd', 'ci', '--no-audit', '--no-fund']);
    if (error) throw error;
    if (code !== 0) throw new Error('Falha ao instalar as dependências. Confira a mensagem do npm acima.');
  }

  console.log('Iniciando o app. Pressione Ctrl+C para encerrar o servidor.');
  let interrupted = false;
  process.on('SIGINT', () => { interrupted = true; });

  let exited = false;
  const server = run(process.execPath, [join(root, 'scripts', 'local.mjs'), 'dev', '--port', String(port)]).then((result) => {
    exited = true;
    return result;
  });
  const deadline = Date.now() + 90000;
  let ready = false;
  while (!exited && !interrupted && Date.now() < deadline) {
    ready = await isReady(address);
    if (ready) {
      if (!interrupted) await openBrowser(address);
      break;
    }
    await delay(350);
  }
  if (!ready && !exited && !interrupted) {
    console.log('A inicialização está demorando. Quando estiver pronto, abra ' + address);
  }
  const { code, error } = await server;
  if (error) throw error;
  if (!interrupted && code !== 0) {
    throw new Error('O servidor foi encerrado. Confira a mensagem acima e as instruções no README.');
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
