import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
// En E2E, Playwright pointe le proxy vers son API de test (tasktimer_test).
const apiTarget = process.env.VITE_API_TARGET || 'http://localhost:3000';
export default defineConfig({ plugins:[vue()], server:{ port:5173, proxy:{ '/api': apiTarget } } });
