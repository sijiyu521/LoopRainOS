const path = require('path')

module.exports = {
  publicPath: './',
  

  transpileDependencies: [
    'vuetify'
  ],
  outputDir: './docs',
  devServer: {
    host: '0.0.0.0',
    proxy: {
      "/dev": {
        target: "http://127.0.0.1:8079",
        changeOrigin: true,
        pathRewrite: {
          '^/dev': ''
        }
      },
      "/api": {
        target: "http://127.0.0.1:8079",
        changeOrigin: true
      }
    },
  },
  productionSourceMap: false,
  configureWebpack: {
    resolve: {
      alias: {
        // typo-js 2 ships an ESM entry using import.meta, which webpack 4 cannot
        // parse. Force the CommonJS build for the spell-checker dependency.
        'typo-js$': path.resolve(__dirname, 'node_modules/typo-js/typo.js'),
      },
    },
  },
  pwa: {
    iconPaths: {
      favicon32: 'favicon.ico',
      favicon16: 'favicon.ico',
      appleTouchIcon: 'favicon.ico',
      maskIcon: 'favicon.ico',
      msTileImage: 'favicon.ico'
    }
  }
}
