import { defineConfig } from '@playwright/test';
const syncRun=Boolean(process.env.TEST_SUPABASE_SERVICE_ROLE_KEY);
const port=process.env.ENTREFAIXAS_TEST_PORT ?? (syncRun?4174:4173);
const baseURL=`http://localhost:${port}`;
export default defineConfig({testDir:'./tests/e2e',workers:1,timeout:45000,use:{baseURL,browserName:'chromium',trace:syncRun?'off':'retain-on-failure'},webServer:{command:`npx http-server dist -p ${port} -c-1`,url:baseURL,reuseExistingServer:!syncRun&&!process.env.CI},reporter:[['list'],['html',{open:'never'}]]});
