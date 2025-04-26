/**
 * メールアドレスから安全なIDを生成する
 * 一意性を保ちつつファイル名やパスとして使用できる文字列に変換する
 *
 * @param email メールアドレス
 * @returns 安全なID文字列
 */
export function createSafeIdFromEmail(email: string): string {
  if (!email) return "";

  // Base64エンコーディングを使用して一意性を保つ
  // URLセーフなBase64（+を-に、/を_に置換）
  const base64 = Buffer.from(email)
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, ""); // パディングの=を削除

  return base64;
}

console.log(createSafeIdFromEmail("raryuhe@rapt.be"));

/**
 * 安全なIDからメールアドレスを復元する
 * createSafeIdFromEmailの逆変換
 *
 * @param safeId 安全なID文字列
 * @returns 元のメールアドレス
 */
export function getEmailFromSafeId(safeId: string): string {
  if (!safeId) return "";

  try {
    // Base64デコード前に変換を元に戻す
    let base64 = safeId.replace(/-/g, "+").replace(/_/g, "/");

    // パディングを復元（必要な場合）
    // Base64は4文字ごとにパディングが必要なので、長さを4の倍数に調整
    while (base64.length % 4) {
      base64 += "=";
    }

    // Base64デコード
    const email = Buffer.from(base64, "base64").toString();
    return email;
  } catch (error) {
    console.error("Failed to decode safeId:", error);
    return "";
  }
}

/**
 * 環境タイプを定義
 */
export enum EnvironmentType {
  LOCAL = "local",
  CLOUD = "cloud",
}

/**
 * 現在の環境を取得
 * 環境変数NODE_ENVが'production'の場合はクラウド環境と判定
 * @returns 環境タイプ
 */
export function getCurrentEnvironment(): EnvironmentType {
  return process.env.NODE_ENV === "production"
    ? EnvironmentType.CLOUD
    : EnvironmentType.LOCAL;
}

/**
 * メールアドレスからプロファイルのStorageパスを生成
 * @param email メールアドレス
 * @param env 環境タイプ（省略時は現在の環境を使用）
 * @returns Storageパス
 */
export function getProfilePath(email: string, env?: EnvironmentType): string {
  const environment = env || getCurrentEnvironment();
  const safeId = createSafeIdFromEmail(email);
  return `profiles/${environment}/${safeId}/profile.zip`;
}

/**
 * プロファイルパスからメールアドレスを抽出する
 *
 * @param profilePath プロファイルのパス
 * @returns メールアドレス、抽出できない場合は空文字列
 */
export function getEmailFromProfilePath(profilePath: string): string {
  try {
    // パスの形式: profiles/{environment}/{safeId}/profile.zip
    const parts = profilePath.split("/");
    if (parts.length < 4) {
      console.error("Invalid profile path format:", profilePath);
      return "";
    }

    // 3番目の要素がsafeId
    const safeId = parts[parts.length - 2];

    // 安全なIDからメールアドレスを復元
    return getEmailFromSafeId(safeId);
  } catch (error) {
    console.error("Failed to extract email from profile path:", error);
    return "";
  }
}

/**
 * メールアドレスから一時ファイルのパスを生成する
 *
 * @param email メールアドレス
 * @param suffix パスの末尾に追加する文字列（オプション）
 * @returns 一時ファイルのパス
 */
export function getTempFilePath(email: string, suffix: string = ""): string {
  const safeId = createSafeIdFromEmail(email);
  const timestamp = Date.now();
  return `${safeId}-${timestamp}${suffix}`;
}
