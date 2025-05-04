import * as admin from "firebase-admin";
import * as path from "path";
import * as fs from "fs";

/**
 * Firebase管理者SDKを初期化する
 * 環境に応じて適切な認証情報を使用する
 * @returns 初期化されたFirebase管理者インスタンス
 */
export const initializeFirebaseAdmin = (): admin.app.App => {
  if (admin.apps.length > 0) {
    return admin.apps[0]!;
  }

  // サービスアカウントのJSONファイルのパス（ローカル開発環境用）
  const serviceAccountPath = path.resolve(
    __dirname,
    "../../../config/keys/sns-auto-operater-firebase-adminsdk-fbsvc-834a26132a.json"
  );

  try {
    // サービスアカウントファイルが存在する場合はそれを使用
    if (fs.existsSync(serviceAccountPath)) {
      const serviceAccount = require(serviceAccountPath);
      const app = admin.initializeApp({
        credential: admin.credential.cert(serviceAccount),
      });
      console.log("Firebase初期化成功 (ローカルサービスアカウント使用)");
      return app;
    } else {
      // 環境変数またはデフォルト設定で初期化
      const app = admin.initializeApp();
      console.log("Firebase初期化成功 (デフォルト認証情報使用)");
      return app;
    }
  } catch (error) {
    console.error("Firebase初期化中にエラーが発生しました:", error);
    throw error;
  }
};

/**
 * Firestoreインスタンスを取得する
 * 必要に応じてFirebaseを初期化してから返す
 * @returns Firestoreインスタンス
 */
export const getFirestore = (): admin.firestore.Firestore => {
  initializeFirebaseAdmin();
  return admin.firestore();
};

/**
 * Firebase管理者インスタンスを取得する
 * 必要に応じてFirebaseを初期化してから返す
 * @returns Firebase管理者インスタンス
 */
export const getAdmin = (): typeof admin => {
  initializeFirebaseAdmin();
  return admin;
};
