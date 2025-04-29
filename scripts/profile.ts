import { TwitterAccount } from "../src/models/TwitterAccount";
import * as puppeteer from "puppeteer";
import * as dotenv from "dotenv";
import * as path from "path";
import * as os from "os";
import * as fs from "fs";
import * as util from "util";
import * as childProcess from "child_process";
import { admin } from "../config/firebase";
import {
  createSafeIdFromEmail,
  getProfilePath,
  getTempFilePath,
} from "../utils";

// プロミス化
const exec = util.promisify(childProcess.exec);

// .envファイルから環境変数を読み込む
dotenv.config();

/**
 * Chrome Profileを圧縮してFirebase Storageに保存する
 *
 * @param tempUserDataDir Chrome Profileの一時ディレクトリパス
 * @param account TwitterAccountインスタンス
 * @returns 保存が成功したかどうか
 */
export async function saveProfileToStorage(
  tempUserDataDir: string,
  account: TwitterAccount
): Promise<boolean> {
  try {
    // 安全なIDとパスを生成
    const safeId = createSafeIdFromEmail(account.email);
    const tempZipPath = path.join(os.tmpdir(), `${safeId}-profile.zip`);
    const destination = getProfilePath(account.email);
    const tempFileList = path.join(os.tmpdir(), `${safeId}-files.txt`);

    console.log(
      "[saveProfileToStorage] 圧縮対象ファイルをリストアップします...-------------------------------------"
    );
    console.log("[saveProfileToStorage] tempZipPath", tempZipPath);
    console.log("[saveProfileToStorage] tempUserDataDir", tempUserDataDir);
    console.log("[saveProfileToStorage] destination", destination);
    console.log("[saveProfileToStorage] tempFileList", tempFileList);

    console.log(
      `[saveProfileToStorage] Chrome profileを圧縮します: ${tempUserDataDir} -> ${tempZipPath}`
    );

    try {
      // findコマンドを使用して通常ファイルとディレクトリのみをリストアップ（ソケットなどの特殊ファイルを除外）
      console.log(
        `[saveProfileToStorage] 圧縮対象ファイルをリストアップします...`
      );
      await exec(
        `find "${tempUserDataDir}" -type f -o -type d | grep -v "Cache" | grep -v "GPUCache" | grep -v "CrashPad" | grep -v ".log" | grep -v ".so" > "${tempFileList}"`
      );

      // リストを使用して圧縮（-@オプションでファイルリストを指定）
      console.log(`[saveProfileToStorage] リストされたファイルを圧縮します...`);
      await exec(
        `cd "${os.tmpdir()}" && zip -r "${tempZipPath}" . -i@"${tempFileList}"`
      );

      // 一時ファイルリストを削除
      fs.unlinkSync(tempFileList);
    } catch (zipError) {
      console.warn(
        `[saveProfileToStorage] 圧縮中にエラーが発生しましたが、続行します:`,
        zipError
      );

      // 代替方法：より単純だが制限のあるzipコマンド（警告は出るかもしれないが続行する）
      console.log(`[saveProfileToStorage] 代替方法で圧縮を試みます...`);
      try {
        await exec(
          `zip -r "${tempZipPath}" "${tempUserDataDir}" -x "*/Socket*" "*/socket*" "*/Cache/*" "*/GPUCache/*" "*/Crashpad/*" "*/*.log" "*/*.so"`
        );
      } catch (fallbackZipError) {
        console.warn(
          `[saveProfileToStorage] 代替圧縮でも警告がありますが、続行します:`,
          fallbackZipError
        );
      }
    }

    // zipファイルが作成されたか確認
    if (!fs.existsSync(tempZipPath) || fs.statSync(tempZipPath).size === 0) {
      throw new Error("圧縮ファイルの作成に失敗しました");
    }

    console.log(
      `[saveProfileToStorage] Chrome profileの圧縮が完了しました: ${
        fs.statSync(tempZipPath).size
      } bytes`
    );

    // Firebase Storageにアップロード
    const bucket = admin.storage().bucket();

    await bucket.upload(tempZipPath, {
      destination,
      metadata: {
        contentType: "application/zip",
      },
    });

    console.log(
      `[saveProfileToStorage] Chrome profileをFirebase Storageにアップロードしました: ${destination}`
    );

    // 一時ファイルを削除
    fs.unlinkSync(tempZipPath);

    // アカウント情報を更新（profilePathが変わった場合のみ）
    if (account.profilePath !== destination) {
      const result = await account.update({ profilePath: destination });
      return result;
    }

    return true;
  } catch (error) {
    console.error("[saveProfileToStorage] エラーが発生しました:", error);
    return false;
  }
}

/**
 * Firebase StorageからChrome Profileをダウンロードして解凍する
 *
 * @param account TwitterAccountインスタンス
 * @returns 解凍されたプロファイルのディレクトリパス、失敗した場合はnull
 */
export async function fetchProfileToStorage(
  account: TwitterAccount
): Promise<string | null> {
  try {
    if (!account.profilePath) {
      console.error(
        `[fetchProfileToStorage] アカウント ${account.email} にプロファイルパスが設定されていません`
      );
      return null;
    }

    // 安全なIDを使用して一時ディレクトリとZIPファイルのパスを生成
    const tempDirName = getTempFilePath(account.email, "-profile");
    const tempZipName = getTempFilePath(account.email, "-profile.zip");

    const tempDir = path.join(os.tmpdir(), tempDirName);
    const tempZipPath = path.join(os.tmpdir(), tempZipName);

    console.log(
      `[fetchProfileToStorage] プロファイルをダウンロードします: ${account.profilePath}`
    );

    // Firebase Storageからダウンロード
    const bucket = admin.storage().bucket();

    try {
      await bucket.file(account.profilePath).download({
        destination: tempZipPath,
      });
    } catch (downloadError) {
      console.error(
        `[fetchProfileToStorage] プロファイルのダウンロードに失敗しました:`,
        downloadError
      );
      return null;
    }

    console.log(
      `[fetchProfileToStorage] プロファイルをダウンロードしました: ${tempZipPath}`
    );

    // 解凍先ディレクトリを作成
    if (!fs.existsSync(tempDir)) {
      fs.mkdirSync(tempDir, { recursive: true });
    }

    // ZIPファイルを解凍
    try {
      console.log(
        `[fetchProfileToStorage] プロファイルを解凍します: ${tempZipPath} -> ${tempDir}`
      );
      await exec(`unzip -o "${tempZipPath}" -d "${tempDir}"`);
      console.log(`[fetchProfileToStorage] プロファイルの解凍が完了しました`);
    } catch (unzipError) {
      console.error(
        `[fetchProfileToStorage] プロファイルの解凍に失敗しました:`,
        unzipError
      );

      // 一時ファイルの削除
      try {
        fs.unlinkSync(tempZipPath);
      } catch (err) {
        // 無視
      }

      return null;
    }

    // 一時ZIPファイルを削除
    try {
      fs.unlinkSync(tempZipPath);
      console.log(
        `[fetchProfileToStorage] 一時ZIPファイルを削除しました: ${tempZipPath}`
      );
    } catch (rmError) {
      console.warn(
        `[fetchProfileToStorage] 一時ZIPファイルの削除に失敗しました: ${rmError}`
      );
      // 続行
    }

    return tempDir;
  } catch (error) {
    console.error(`[fetchProfileToStorage] エラーが発生しました:`, error);
    return null;
  }
}
