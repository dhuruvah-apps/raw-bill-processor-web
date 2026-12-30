const { createConfig } = require('@nx/angular-rspack');

// `rspack serve` uses the development options and `rspack build` the production ones.
module.exports = createConfig(
  {
    options: {
      root: __dirname,
      index: './src/index.html',
      browser: './src/main.ts',
      tsConfig: './tsconfig.app.json',
      assets: [{ glob: '**/*', input: 'public' }],
      styles: ['./src/styles.scss'],
      inlineStyleLanguage: 'scss',
      stylePreprocessorOptions: { includePaths: ['node_modules'] },
      outputPath: { base: 'dist' },
      devServer: { port: 4200, proxyConfig: 'proxy.conf.json' },
    },
  },
  {
    production: { options: { optimization: true, outputHashing: 'all', sourceMap: false } },
    development: { options: { optimization: false, outputHashing: 'none', sourceMap: true } },
  },
);
