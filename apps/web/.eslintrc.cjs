module.exports = {
  extends: ['../../packages/eslint-config/index.js'],
  parserOptions: {
    project: './tsconfig.json',
    tsconfigRootDir: __dirname,
  },
  ignorePatterns: ['vite.config.ts', 'tailwind.config.cjs', 'postcss.config.cjs'],
  overrides: [
    {
      // react-three-fiber declares its own JSX intrinsics (<mesh>, <pointLight>,
      // <meshStandardMaterial> …). eslint-plugin-react validates props against the
      // DOM spec, so every three.js prop reads as "unknown". TypeScript already
      // type-checks these against @types/three.
      files: ['src/components/three/**/*.tsx', 'src/scenes/**/*.tsx'],
      rules: {
        'react/no-unknown-property': 'off',
      },
    },
  ],
};
