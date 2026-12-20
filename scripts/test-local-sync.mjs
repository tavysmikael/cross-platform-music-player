import { execFileSync, spawnSync } from 'node:child_process';

const local = JSON.parse(execFileSync('npx', ['supabase@3.7.0', 'status', '-o', 'json'], {
 encoding: 'utf8',
 stdio: ['ignore', 'pipe', 'pipe'],
}));
if (new URL(local.API_URL).hostname !== '127.0.0.1') {
 throw new Error('The synchronization test requires Supabase on loopback.');
}
const build = spawnSync('npm', ['run', 'build'], {
 stdio: 'inherit',
 env: { ...process.env, EXPO_PUBLIC_SUPABASE_URL: local.API_URL, EXPO_PUBLIC_SUPABASE_ANON_KEY: local.ANON_KEY },
});
if (build.status !== 0) process.exit(build.status ?? 1);
const test = spawnSync('npm', ['run', 'test:e2e', '--', 'tests/e2e/sync.spec.ts'], {
 stdio: 'inherit',
 env: { ...process.env, TEST_SUPABASE_URL: local.API_URL, TEST_SUPABASE_SERVICE_ROLE_KEY: local.SERVICE_ROLE_KEY },
});
process.exitCode = test.status ?? 1;
