const { createConfig } = require('@nx/angular-rspack');

// `rspack serve` uses the development options and `rspack build` the production ones.
// No inline script ends up in index.html (inlineCritical is off), so its Content-Security-Policy can be `script-src 'self'`.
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
      // A page shown in another site's frame could be used for clickjacking: say no in every response, as production must too.
      devServer: {
        port: 4200,
        proxyConfig: 'proxy.conf.json',
        headers: { 'X-Frame-Options': 'DENY', 'Content-Security-Policy': "frame-ancestors 'none'" },
      },
    },
  },
  {
    production: {
      options: {
        optimization: { scripts: true, styles: { minify: true, inlineCritical: false }, fonts: { inline: false } },
        outputHashing: 'all',
        sourceMap: false,
      },
    },
    development: { options: { optimization: false, outputHashing: 'none', sourceMap: true } },
  },
);
