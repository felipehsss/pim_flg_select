import { spawn, spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { hash } from 'bcryptjs';
import pg from 'pg';
import { seed } from './seed.mjs';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const state = join(root, '.local');
const data = join(state, 'postgres');
const credentials = join(state, 'postgres-password');
const port = Number(process.env.FLG_POSTGRES_PORT ?? 55432);
const windows = process.platform === 'win32';

function binary(name) {
  const bin = process.env.FLG_POSTGRES_BIN;
  if (bin) return join(bin, windows ? `${name}.exe` : name);
  if (windows) {
    const variants = ['18', '17', '16', '15', '14'];
    for (const version of variants) {
      const path = join(process.env.ProgramFiles ?? 'C:/Program Files', 'PostgreSQL', version, 'bin', `${name}.exe`);
      if (existsSync(path)) return path;
    }
  }
  return name;
}

function pgCommand(name, args, quiet = false) {
  return spawnSync(binary(name), args, { stdio: quiet ? 'ignore' : 'inherit', windowsHide: true });
}

function check(result, command) {
  if (result.status !== 0) {
    throw new Error(`${command} falhou. ${result.error?.message ?? 'Veja a saída acima.'}`);
  }
}

function ownedDatabase() {
  if (!Number.isInteger(port) || port < 1024 || port > 65535) throw new Error('FLG_POSTGRES_PORT inválida.');
  mkdirSync(state, { recursive: true });
  if (!existsSync(join(data, 'PG_VERSION'))) {
    if (!existsSync(credentials)) writeFileSync(credentials, `${randomBytes(24).toString('hex')}\n`, { mode: 0o600 });
    check(pgCommand('initdb', ['-D', data, '-U', 'flg_select', '-A', 'scram-sha-256', '--encoding=UTF8', '--no-locale', `--pwfile=${credentials}`]), 'initdb');
  }
  if (!existsSync(credentials)) throw new Error('O arquivo .local/postgres-password do banco local está ausente.');
  if (pgCommand('pg_ctl', ['-D', data, 'status'], true).status !== 0) {
    check(pgCommand('pg_ctl', ['-D', data, '-l', join(state, 'postgres.log'), '-o', `-h 127.0.0.1 -p ${port}`, '-w', 'start']), 'pg_ctl start');
  }
  return `postgresql://flg_select:${readFileSync(credentials, 'utf8').trim()}@127.0.0.1:${port}/postgres`;
}

async function prepare(connectionString) {
  const pool = new pg.Pool({ connectionString, connectionTimeoutMillis: 5000 });
  try {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query('SELECT pg_advisory_xact_lock(646000101)');
      await client.query(readFileSync(join(root, 'db', 'schema.sql'), 'utf8'));
      if (process.env.FLG_DEMO !== '0') await seed(client, hash);
      await client.query(readFileSync(join(root, 'db', 'workshop.sql'), 'utf8'));
      await client.query('COMMIT');
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  } finally {
    await pool.end();
  }
}

async function main() {
  const [mode = 'dev', ...args] = process.argv.slice(2);
  if (mode === 'stop') {
    if (existsSync(join(data, 'PG_VERSION')) && pgCommand('pg_ctl', ['-D', data, 'status'], true).status === 0) {
      check(pgCommand('pg_ctl', ['-D', data, '-m', 'fast', '-w', 'stop']), 'pg_ctl stop');
    }
    return;
  }
  const databaseUrl = process.env.DATABASE_URL || ownedDatabase();
  await prepare(databaseUrl);
  if (mode === 'init') {
    console.log('Banco do FLG Select pronto.');
    return;
  }
  const next = spawn(process.execPath, [join(root, 'node_modules', 'next', 'dist', 'bin', 'next'), mode, '--hostname', '127.0.0.1', ...args], {
    cwd: root,
    env: { ...process.env, DATABASE_URL: databaseUrl, NEXT_TELEMETRY_DISABLED: '1' },
    stdio: 'inherit',
  });
  next.on('error', (error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
  for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => next.kill(signal));
  next.on('exit', (code) => { process.exitCode = code ?? 0; });
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
