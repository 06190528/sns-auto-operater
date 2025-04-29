const { join } = require("path");

/**
 * @type {import("puppeteer").Configuration}
 */
module.exports = {
  // プロジェクトのルートディレクトリにキャッシュディレクトリを設定
  // これによりRenderのビルド環境と実行環境の両方でChromeが使用できる
  cacheDirectory: join(__dirname, ".cache", "puppeteer"),
};
