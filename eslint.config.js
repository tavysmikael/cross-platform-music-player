const { defineConfig } = require('eslint/config');
const expo = require('eslint-config-expo/flat');
module.exports = defineConfig([expo,
 { ignores: ['dist/**', 'node_modules/**', 'playwright-report/**', 'test-results/**'] },
 // expo-audio returns an imperative native handle: its documented setters are mutable.
 { files:['src/audio/usePlayback.ts'],rules:{'react-hooks/immutability':'off','react-hooks/set-state-in-effect':'off'} },
]);
