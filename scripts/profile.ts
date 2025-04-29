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
import { generateProfilePath } from "./userAccount";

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

    // tempUserDataDirが存在するか確認
    if (!fs.existsSync(tempUserDataDir)) {
      console.error(
        `[saveProfileToStorage] エラー: tempUserDataDir '${tempUserDataDir}' が存在しません`
      );
      return false;
    }

    // tempUserDataDirの内容を確認
    const dirContents = fs.readdirSync(tempUserDataDir);
    console.log(`[saveProfileToStorage] tempUserDataDirの内容:`, dirContents);
    console.log(
      `[saveProfileToStorage] tempUserDataDirの項目数: ${dirContents.length}`
    );

    console.log(
      `[saveProfileToStorage] Chrome profileを圧縮します: ${tempUserDataDir} -> ${tempZipPath}`
    );

    try {
      // findコマンドを使用して通常ファイルとディレクトリのみをリストアップ（ソケットなどの特殊ファイルを除外）
      console.log(
        `[saveProfileToStorage] 圧縮対象ファイルをリストアップします...`
      );

      // ディレクトリが存在するか確認
      if (!fs.existsSync(tempUserDataDir)) {
        console.error(
          `[saveProfileToStorage] エラー: 対象ディレクトリが存在しません: ${tempUserDataDir}`
        );
        return false;
      }

      // 圧縮前のディレクトリのパスとファイル数を確認
      const fileStat = fs.statSync(tempUserDataDir);
      console.log(`[saveProfileToStorage] 対象ディレクトリの情報:`, {
        path: tempUserDataDir,
        isDirectory: fileStat.isDirectory(),
        size: fileStat.size,
        created: fileStat.birthtime,
      });

      // ファイルの一覧を取得（最大100件まで）
      const allFiles = [];
      const findCommand = `find "${tempUserDataDir}" -type f | head -n 100`;
      console.log(
        `[saveProfileToStorage] 実行するfindコマンド: ${findCommand}`
      );

      try {
        const { stdout } = await exec(findCommand);
        const fileList = stdout
          .split("\n")
          .filter((line) => line.trim() !== "");
        console.log(
          `[saveProfileToStorage] 見つかったファイル数: ${fileList.length}`
        );
        if (fileList.length > 0) {
          console.log(
            `[saveProfileToStorage] 最初の10ファイル:`,
            fileList.slice(0, 10)
          );
        } else {
          console.error(
            `[saveProfileToStorage] ディレクトリ内にファイルが見つかりません`
          );
        }
      } catch (findError) {
        console.error(
          `[saveProfileToStorage] findコマンド実行中にエラーが発生しました:`,
          findError
        );
      }

      await exec(
        `find "${tempUserDataDir}" -type f -o -type d | grep -v "Cache" | grep -v "GPUCache" | grep -v "CrashPad" | grep -v ".log" | grep -v ".so" > "${tempFileList}"`
      );

      // ファイルリストの内容を確認
      const fileListContent = fs.readFileSync(tempFileList, "utf8");
      console.log(
        `[saveProfileToStorage] ファイルリストの行数: ${
          fileListContent.split("\n").length
        }`
      );
      console.log(
        `[saveProfileToStorage] ファイルリストの最初の10行:`,
        fileListContent.split("\n").join("\n")
      );

      // リストを使用して圧縮（-@オプションでファイルリストを指定）
      console.log(`[saveProfileToStorage] リストされたファイルを圧縮します...`);

      // 絶対パスから相対パスを作成するためにカレントディレクトリを変更
      console.log(
        `[saveProfileToStorage] tempUserDataDirに直接移動して圧縮を試みます`
      );
      try {
        const directZipCommand = `cd "${tempUserDataDir}" && zip -r "${tempZipPath}" .`;
        console.log(
          `[saveProfileToStorage] 実行するZIPコマンド: ${directZipCommand}`
        );

        const { stdout, stderr } = await exec(directZipCommand);
        console.log(`[saveProfileToStorage] 直接ZIPコマンドの出力:`, stdout);
        if (stderr) {
          console.warn(
            `[saveProfileToStorage] 直接ZIPコマンドのエラー出力:`,
            stderr
          );
        }
      } catch (directZipError) {
        console.error(
          `[saveProfileToStorage] 直接圧縮中にエラーが発生しました:`,
          directZipError
        );

        // 元のコマンド実行
        const zipCommand = `cd "${os.tmpdir()}" && zip -r "${tempZipPath}" . -i@"${tempFileList}"`;
        console.log(
          `[saveProfileToStorage] 実行する元のZIPコマンド: ${zipCommand}`
        );

        const { stdout, stderr } = await exec(zipCommand);
        console.log(`[saveProfileToStorage] ZIPコマンドの出力:`, stdout);
        if (stderr) {
          console.warn(
            `[saveProfileToStorage] ZIPコマンドのエラー出力:`,
            stderr
          );
        }
      }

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
        const fallbackZipCommand = `zip -r "${tempZipPath}" "${tempUserDataDir}" -x "*/Socket*" "*/socket*" "*/Cache/*" "*/GPUCache/*" "*/Crashpad/*" "*/*.log" "*/*.so"`;
        console.log(
          `[saveProfileToStorage] 実行する代替ZIPコマンド: ${fallbackZipCommand}`
        );

        const { stdout, stderr } = await exec(fallbackZipCommand);
        console.log(`[saveProfileToStorage] 代替ZIPコマンドの出力:`, stdout);
        if (stderr) {
          console.warn(
            `[saveProfileToStorage] 代替ZIPコマンドのエラー出力:`,
            stderr
          );
        }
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

    // 代替の圧縮方法を試す
    if (fs.statSync(tempZipPath).size < 1000) {
      // 1KB未満なら問題がありそう
      console.log(
        `[saveProfileToStorage] 圧縮ファイルが小さすぎるため、代替方法を試みます`
      );
      try {
        // 直接コピーして圧縮する方法
        const directZipCommand = `cd "${tempUserDataDir}" && zip -r "${tempZipPath}" .`;
        console.log(
          `[saveProfileToStorage] 直接圧縮コマンド: ${directZipCommand}`
        );

        await exec(directZipCommand);
        console.log(
          `[saveProfileToStorage] 直接圧縮が完了しました: ${
            fs.statSync(tempZipPath).size
          } bytes`
        );
      } catch (directZipError) {
        console.warn(
          `[saveProfileToStorage] 直接圧縮でもエラーが発生しました:`,
          directZipError
        );
      }
    }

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
    if (generateProfilePath(account) !== destination) {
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
    if (!generateProfilePath(account)) {
      console.error(
        `[fetchProfileToStorage] アカウント ${account.email} にプロファイルパスが設定されていません`
      );
      return null;
    }

    // 安全なIDを使用して一時ディレクトリとZIPファイルのパスを生成
    const tempDirName = getTempFilePath(account.email, "-profile");
    const tempZipName = getTempFilePath(account.email, "-profile.zip");

    console.log(`[fetchProfileToStorage] tempDirName: ${tempDirName}`);
    console.log(`[fetchProfileToStorage] tempZipName: ${tempZipName}`);

    const tempDir = path.join(os.tmpdir(), tempDirName);
    const tempZipPath = path.join(os.tmpdir(), tempZipName);

    // Firebase Storageからダウンロード
    const bucket = admin.storage().bucket();

    try {
      await bucket.file(generateProfilePath(account)).download({
        destination: tempZipPath,
      });

      // ダウンロードしたZIPファイルの検証
      if (fs.existsSync(tempZipPath)) {
        const stats = fs.statSync(tempZipPath);
        console.log(
          `[fetchProfileToStorage] ダウンロードしたZIPファイルのサイズ: ${stats.size} bytes`
        );

        if (stats.size < 100) {
          console.error(
            `[fetchProfileToStorage] ダウンロードしたZIPファイルが小さすぎます (${stats.size} bytes)`
          );
        }

        // ZIPファイルの内容を確認
        try {
          const { stdout, stderr } = await exec(`unzip -l "${tempZipPath}"`);
          console.log(
            `[fetchProfileToStorage] ZIPファイルの内容リスト:`,
            stdout
          );
          if (stderr) {
            console.warn(
              `[fetchProfileToStorage] ZIPファイルリスト取得のエラー出力:`,
              stderr
            );
          }
        } catch (listError) {
          console.error(
            `[fetchProfileToStorage] ZIPファイルのリスト取得に失敗しました:`,
            listError
          );
        }
      } else {
        console.error(
          `[fetchProfileToStorage] ダウンロードに失敗: ファイルが存在しません: ${tempZipPath}`
        );
        return null;
      }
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
      const unzipCommand = `unzip -o "${tempZipPath}" -d "${tempDir}"`;
      console.log(
        `[fetchProfileToStorage] 実行する解凍コマンド: ${unzipCommand}`
      );

      const { stdout, stderr } = await exec(unzipCommand);
      console.log(`[fetchProfileToStorage] 解凍コマンドの出力:`, stdout);
      if (stderr) {
        console.warn(
          `[fetchProfileToStorage] 解凍コマンドのエラー出力:`,
          stderr
        );
      }

      console.log(`[fetchProfileToStorage] プロファイルの解凍が完了しました`);

      // 解凍後のディレクトリ内容を確認
      if (fs.existsSync(tempDir)) {
        const dirContents = fs.readdirSync(tempDir);
        console.log(
          `[fetchProfileToStorage] 解凍後のディレクトリ内容: ${JSON.stringify(
            dirContents
          )}`
        );
        console.log(
          `[fetchProfileToStorage] 解凍後のディレクトリ項目数: ${dirContents.length}`
        );
      } else {
        console.error(
          `[fetchProfileToStorage] 解凍後のディレクトリが存在しません`
        );
      }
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

// 一旦コードの内容は変更せず
// 適切なログを追加して問題の究明を急ぎたいです。
