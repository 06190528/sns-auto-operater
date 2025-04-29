import * as admin from "firebase-admin";

// 環境に基づいて認証情報を設定
let credential: admin.credential.Credential;
let storageBucketName: string;

// ServiceAccount型の定義
interface ServiceAccount {
  type: string;
  project_id: string;
  private_key_id: string;
  private_key: string;
  client_email: string;
  client_id: string;
  auth_uri: string;
  token_uri: string;
  auth_provider_x509_cert_url: string;
  client_x509_cert_url: string;
  universe_domain: string;
}

// 環境に基づいて認証情報を設定
if (process.env.NODE_ENV === "production") {
  console.log("[Firebase] 本番環境で初期化します");

  // 本番環境では環境変数から認証情報を取得
  const serviceAccount: ServiceAccount = {
    type: "service_account",
    project_id: process.env.FIREBASE_PROJECT_ID || "",
    private_key_id: process.env.FIREBASE_PRIVATE_KEY_ID || "",
    private_key: (process.env.FIREBASE_PRIVATE_KEY || "").replace(/\\n/g, "\n"),
    client_email: process.env.FIREBASE_CLIENT_EMAIL || "",
    client_id: process.env.FIREBASE_CLIENT_ID || "",
    auth_uri: process.env.FIREBASE_AUTH_URI || "",
    token_uri: process.env.FIREBASE_TOKEN_URI || "",
    auth_provider_x509_cert_url:
      process.env.FIREBASE_AUTH_PROVIDER_X509_CERT_URL || "",
    client_x509_cert_url: process.env.FIREBASE_CLIENT_X509_CERT_URL || "",
    universe_domain: process.env.FIREBASE_UNIVERSE_DOMAIN || "googleapis.com",
  };

  credential = admin.credential.cert(serviceAccount as admin.ServiceAccount);
  storageBucketName = `${serviceAccount.project_id}.firebasestorage.app`;
} else {
  console.log("[Firebase] 開発環境で初期化します");

  // 開発環境ではJSONファイルから認証情報を取得
  const serviceAccount = require("./keys/sns-auto-operater-firebase-adminsdk-fbsvc-834a26132a.json");
  credential = admin.credential.cert(serviceAccount);
  storageBucketName = `${serviceAccount.project_id}.firebasestorage.app`;
}

// アプリケーションの初期化
admin.initializeApp({
  credential: credential,
  storageBucket: storageBucketName,
});

// バケット名をログ出力
const bucket = admin.storage().bucket();
console.log(`[Firebase] ストレージバケット名: ${bucket.name}`);

// Firestoreインスタンスの取得
const db = admin.firestore();

export { admin, db, bucket };
