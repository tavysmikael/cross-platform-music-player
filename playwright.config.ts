import { defineConfig } from '@playwright/test';
export default defineConfig({testDir:'./tests/e2e',workers:1,timeout:45000,use:{baseURL:'http://localhost:4173',browserName:'chromium',trace:'retain-on-failure'},webServer:{command:'npx http-server dist -p 4173 -c-1',url:'http://localhost:4173',reuseExistingServer:!process.env.CI},reporter:[['list'],['html',{open:'never'}]]});
