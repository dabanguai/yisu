/**
 * @type {import('electron-builder').Configuration}
 * @see https://www.electron.build/configuration/configuration
 */
const config = {
  directories: {
    output: 'dist/electron',
  },
  publish: null,
  npmRebuild: false,
  files: ['dist/**/*', '!dist/electron/**/*'],
  extraResources: [
    {
      from: '.env.production',
      to: '.env.production',
    },
  ],
};

module.exports = config;
