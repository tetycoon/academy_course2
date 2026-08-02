module.exports = {
  extends: ['../../packages/eslint-config/index.js'],
  parserOptions: {
    project: './tsconfig.json',
    tsconfigRootDir: __dirname,
  },
  ignorePatterns: ['vite.config.ts', 'tailwind.config.cjs', 'postcss.config.cjs'],
};
