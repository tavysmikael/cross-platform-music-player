import { execFileSync, spawnSync } from 'node:child_process';
const local=JSON.parse(execFileSync('npx',['supabase@3.7.0','status','-o','json'],{encoding:'utf8',stdio:['ignore','pipe','pipe']}));
const result=spawnSync(process.execPath,['--experimental-strip-types','--test','tests/auth.integration.test.ts'],{stdio:'inherit',env:{...process.env,TEST_SUPABASE_URL:local.API_URL,TEST_SUPABASE_ANON_KEY:local.ANON_KEY,TEST_SUPABASE_SERVICE_ROLE_KEY:local.SERVICE_ROLE_KEY}});process.exitCode=result.status??1;
