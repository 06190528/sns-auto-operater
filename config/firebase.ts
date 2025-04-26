import * as admin from "firebase-admin";
import * as path from "path";
// サービスアカウント型の定義
interface ServiceAccount {
  projectId: string;
  privateKey: string;
  clientEmail: string;
}

// JSONファイルからインポート
const serviceAccount =
  require("./keys/sns-auto-operater-firebase-adminsdk-fbsvc-834a26132a.json") as ServiceAccount;

// アプリケーションの初期化
admin.initializeApp({
  credential: admin.credential.cert(serviceAccount),
});

// Firestoreインスタンスの取得
const db = admin.firestore();

export { admin, db };
