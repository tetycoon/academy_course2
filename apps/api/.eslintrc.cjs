module.exports = {
  extends: ['../../packages/eslint-config/index.js'],
  parserOptions: {
    project: './tsconfig.eslint.json',
    tsconfigRootDir: __dirname,
  },
};
