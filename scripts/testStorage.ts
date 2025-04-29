import * as fs from "fs";
import * as path from "path";
import * as os from "os";
import { bucket } from "../config/firebase";
console.log(`[Firebase] ストレージバケット名: ${bucket.name}`);

/**
 * Firebase Storageへの接続をテストする
 */
async function testStorageConnection(): Promise<void> {
  try {
    console.log("[testStorage] Firebase Storageへの接続テストを開始します");

    // バケット情報を取得
    console.log(`[testStorage] バケット名: ${bucket.name}`);

    // テスト用の一時ファイルを作成
    const tempFilePath = path.join(os.tmpdir(), "firebase-storage-test.txt");
    const testContent = `Firebase Storage connection test - ${new Date().toISOString()}`;
    fs.writeFileSync(tempFilePath, testContent);
    console.log(`[testStorage] テストファイルを作成しました: ${tempFilePath}`);

    // Firebase Storageにアップロード
    const destination = "test/storage-test.txt";
    console.log(`[testStorage] ファイルをアップロードします: ${destination}`);

    await bucket.upload(tempFilePath, {
      destination,
      metadata: {
        contentType: "text/plain",
      },
    });
    console.log("[testStorage] ファイルのアップロードに成功しました");

    // アップロードされたファイルの情報を取得
    const [metadata] = await bucket.file(destination).getMetadata();
    console.log(`[testStorage] アップロードされたファイルのメタデータ:`, {
      name: metadata.name,
      size: metadata.size,
      contentType: metadata.contentType,
      updated: metadata.updated,
    });

    // ファイルをダウンロード
    const downloadPath = path.join(
      os.tmpdir(),
      "firebase-storage-test-download.txt"
    );
    console.log(`[testStorage] ファイルをダウンロードします: ${downloadPath}`);

    await bucket.file(destination).download({
      destination: downloadPath,
    });

    // ダウンロードしたファイルの内容を確認
    const downloadedContent = fs.readFileSync(downloadPath, "utf8");
    console.log(
      `[testStorage] ダウンロードしたファイルの内容: ${downloadedContent}`
    );

    // ダウンロードしたファイルの内容が正しいか確認
    if (downloadedContent === testContent) {
      console.log("[testStorage] テスト成功: ファイルの内容が一致しました");
    } else {
      console.error("[testStorage] テスト失敗: ファイルの内容が一致しません");
      console.log(`期待: ${testContent}`);
      console.log(`実際: ${downloadedContent}`);
    }

    // テスト用ファイルを削除
    await bucket.file(destination).delete();
    console.log(`[testStorage] テストファイルを削除しました: ${destination}`);

    // ローカルの一時ファイルを削除
    fs.unlinkSync(tempFilePath);
    fs.unlinkSync(downloadPath);

    console.log(
      "[testStorage] Firebase Storageへの接続テストが完了しました: 成功"
    );
  } catch (error) {
    console.error(
      "[testStorage] Firebase Storageへの接続テストに失敗しました:",
      error
    );
  }
}

// テスト実行
testStorageConnection()
  .then(() => console.log("[testStorage] テスト完了"))
  .catch((error) => console.error("[testStorage] エラー:", error));
