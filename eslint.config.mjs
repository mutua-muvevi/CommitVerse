import { defineConfig, globalIgnores } from 'eslint/config';
import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTs from 'eslint-config-next/typescript';

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    // The 3D engine follows the React Three Fiber model: three.js objects (camera, scene,
    // materials, fog) are mutated imperatively inside effects and frame loops. The React
    // Compiler immutability rule cannot tell those apart from React state, so it is off here.
    files: ['src/engine/**/*.tsx'],
    rules: {
      'react-hooks/immutability': 'off',
    },
  },
  globalIgnores([
    '.next/**',
    'out/**',
    'build/**',
    'next-env.d.ts',
    'drizzle/**',
    'playwright-report/**',
    'test-results/**',
  ]),
]);

export default eslintConfig;
