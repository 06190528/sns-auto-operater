import * as admin from "firebase-admin";
import { AbstractAccount } from "../abstractAccount";
import { NewActress, NewActressResponse } from "./types";
import axios from "axios";
import * as cheerio from "cheerio";

/**
 * おすすめの新人女優を投稿するアカウント
 */
export class RecommendedNewActressesAccount extends AbstractAccount {
  /**
   * コンストラクタ
   */
  constructor() {
    // メールアドレスは固定
    super("raryuhe@rapt.be");
  }

  /**
   * 新人女優の情報を投稿する
   * @returns 投稿が成功したかどうか
   */
  async post(): Promise<boolean> {
    try {
      // アカウント初期化
      const initialized = await this.initialize();
      if (!initialized) {
        console.error("アカウントの初期化に失敗しました");
        return false;
      }

      // 新人女優情報を取得
      const newActresses = await this.fetchNewActresses();

      console.log(newActresses);

      return true;
    } catch (error) {
      console.error("投稿中にエラーが発生しました:", error);
      return false;
    }
  }

  /**
   * 新人女優の情報を取得する
   * @returns 新人女優の情報のリスト
   */
  async fetchNewActresses(): Promise<NewActressResponse> {
    try {
      // 現在の年月を取得
      const now = new Date();
      const year = now.getFullYear();
      const month = now.getMonth() + 1; // JavaScript の月は 0 から始まるため +1

      // 2桁の月表記を作成（例: 5 → 05）
      const paddedMonth = String(month).padStart(2, "0");

      // メインのスクレイピング用URL
      const mainUrl = `https://av.zetsubou.org/all-of-newface-${year}/${paddedMonth}/`;

      console.log(`新人女優情報を取得します: ${mainUrl}`);

      try {
        // メインURLでスクレイピングを試行
        const { htmlContent } = await this.scrapeWebsite(mainUrl);
        const actressData = this.extractActressData(htmlContent);

        if (actressData.length > 0) {
          return actressData;
        }

        throw new Error("メインURLからデータを取得できませんでした");
      } catch (mainError) {
        console.error(
          "メインページからのスクレイピングに失敗しました:",
          mainError
        );

        // 代替URLを試してみる (パターン1)
        const altUrl1 = `https://av.zetsubou.org/category/newface/newface${year}${paddedMonth}/`;
        console.log(`代替URL1で試行: ${altUrl1}`);

        try {
          const { htmlContent } = await this.scrapeWebsite(altUrl1);
          const actressData = this.extractActressData(htmlContent);

          if (actressData.length > 0) {
            return actressData;
          }

          throw new Error("代替URL1からデータを取得できませんでした");
        } catch (altError1) {
          console.error(
            "代替URL1からのスクレイピングに失敗しました:",
            altError1
          );

          // 代替URLを試してみる (パターン2 - 月の部分を数字のみに)
          const altUrl2 = `https://av.zetsubou.org/all-of-newface-${year}/${month}/`;
          console.log(`代替URL2で試行: ${altUrl2}`);

          try {
            const { htmlContent } = await this.scrapeWebsite(altUrl2);
            const actressData = this.extractActressData(htmlContent);

            if (actressData.length > 0) {
              return actressData;
            }

            throw new Error("代替URL2からデータを取得できませんでした");
          } catch (altError2) {
            console.error(
              "代替URL2からのスクレイピングに失敗しました:",
              altError2
            );

            // 最後の手段として、より一般的なカテゴリページも試す
            const generalUrl = `https://av.zetsubou.org/category/newface/`;
            console.log(`一般カテゴリURLで試行: ${generalUrl}`);

            try {
              const { htmlContent } = await this.scrapeWebsite(generalUrl);
              const actressData = this.extractActressData(htmlContent);

              if (actressData.length > 0) {
                return actressData;
              }

              // すべての試行が失敗した場合は空配列を返す
              console.error("すべてのURLからデータを取得できませんでした");
              return [];
            } catch (generalError) {
              console.error(
                "一般カテゴリからのスクレイピングに失敗しました:",
                generalError
              );
              return [];
            }
          }
        }
      }
    } catch (error) {
      console.error("新人女優情報取得中にエラーが発生しました:", error);
      // エラーが発生した場合は空の配列を返す
      return [];
    }
  }

  /**
   * 指定されたURLからウェブサイトをスクレイプする
   * @param url スクレイプするURL
   * @returns HTMLコンテンツとファイルパス
   */
  private async scrapeWebsite(url: string): Promise<{ htmlContent: string }> {
    try {
      console.log(`Fetching HTML from ${url}...`);

      // ブラウザをエミュレートするヘッダーを設定
      const headers = {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36",
        Accept:
          "text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8",
        "Accept-Language": "ja-JP,ja;q=0.9,en-US;q=0.8,en;q=0.7",
        Connection: "keep-alive",
        "Upgrade-Insecure-Requests": "1",
        "Cache-Control": "max-age=0",
      };

      const response = await axios.get(url, { headers });
      console.log(`HTML content fetched successfully from ${url}`);

      return { htmlContent: response.data };
    } catch (error) {
      console.error("Error scraping website:", error);
      throw error;
    }
  }

  /**
   * HTMLコンテンツから女優データを抽出する
   * @param htmlContent HTMLコンテンツ
   * @returns 女優データの配列
   */
  private extractActressData(htmlContent: string): NewActressResponse {
    const $ = cheerio.load(htmlContent);
    const actresses: NewActress[] = [];

    // まず、h4要素から女優名を検索する方法を試す
    try {
      // h4要素を探して女優名を取得
      $("h4").each((i, element) => {
        try {
          // h4から女優名を取得
          const actressName = $(element).text().trim();

          // 女優名セクションでない場合はスキップ
          if (
            !actressName ||
            actressName.includes("作品紹介") ||
            actressName.includes("無料サンプル")
          ) {
            return;
          }

          // h4の後にあるbox-dateクラスを探す
          const boxDate = $(element).nextAll(".box-date").first();

          if (boxDate.length) {
            // 発売日を抽出
            const boxDateText = boxDate.html() || "";
            const releaseDate =
              boxDateText.match(/配信開始日：(\d{4}\/\d{2}\/\d{2})/)?.[1] || "";

            // 品番を抽出
            const productNumber =
              boxDateText.match(/型番：([a-z0-9_-]+)/i)?.[1] || "";

            // いいね数を抽出
            const likesCount = boxDate.find(".red").text() || "0";

            // スタジオ名を取得（h4の前のh3要素）
            let studio = "";
            const prevH3 = $(element).prevAll("h3").first();
            if (prevH3.length) {
              studio = prevH3.text().trim();
            }

            // 作品タイトル（box21-styleクラス内）
            let workTitle = "";
            const box21Style = $(element)
              .nextAll(".box21-l")
              .first()
              .find(".box21-style");
            if (box21Style.length) {
              workTitle = box21Style.text().trim();
            }

            // 画像URLを取得
            const imageUrl =
              $(element).nextAll(".box21-l").first().find("img").attr("src") ||
              "";

            actresses.push({
              name: actressName,
              studio,
              releaseDate,
              productNumber,
              likesCount,
              workTitle,
              imageUrl,
            });
          }
        } catch (error) {
          console.error("Error parsing actress data:", error);
        }
      });

      // h4要素からデータが取得できた場合はそれを返す
      if (actresses.length > 0) {
        console.log(
          `h4セレクタで${actresses.length}件の新人女優情報を取得しました`
        );
        return actresses;
      }
    } catch (h4Error) {
      console.error("h4要素からのデータ抽出に失敗:", h4Error);
    }

    // h4からデータが取得できなかった場合は、代替のセレクタパターンを試す
    try {
      // サイトの記事一覧から抽出を試みる
      // 複数のセレクタパターンを試して記事を見つける
      const possibleSelectors = [
        ".entry-card-wrap",
        "article.post",
        ".archive-entry",
        ".article",
        ".post-list-item",
      ];

      // すべてのセレクタを試す
      for (const selector of possibleSelectors) {
        console.log(`セレクタを試行: ${selector}`);
        let found = false;

        $(selector).each((i: number, elem: any) => {
          try {
            found = true;

            // タイトルを取得するための複数の候補セレクタ
            const titleSelectors = [
              ".entry-card-title",
              ".entry-title",
              "h2",
              "h3",
              ".post-title",
            ];
            let title = "";

            for (const ts of titleSelectors) {
              const t = $(elem).find(ts).text().trim();
              if (t) {
                title = t;
                break;
              }
            }

            // 内容を取得するための複数の候補セレクタ
            const contentSelectors = [
              ".entry-card-content",
              ".entry-content",
              ".post-content",
              ".content",
            ];
            let content = "";

            for (const cs of contentSelectors) {
              const c = $(elem).find(cs).text().trim();
              if (c) {
                content = c;
                break;
              }
            }

            // 画像を取得するための複数の候補セレクタ
            const imageSelectors = [
              "img",
              ".entry-card-thumb-image",
              ".thumbnail img",
            ];
            let imageUrl = "";

            for (const is of imageSelectors) {
              const img =
                $(elem).find(is).attr("src") ||
                $(elem).find(is).attr("data-src") ||
                "";
              if (img) {
                imageUrl = img;
                break;
              }
            }

            // 記事が新人情報に関するものかチェック
            const keywords = ["新人", "デビュー", "(AV|av|Av)女優", "新作"];
            const now = new Date();
            const year = now.getFullYear();
            const month = now.getMonth() + 1;

            // キーワードをタイトルやコンテンツで探す
            const hasRelevantKeyword = keywords.some((keyword) => {
              const regex = new RegExp(keyword, "i");
              return regex.test(title) || regex.test(content);
            });

            if (
              hasRelevantKeyword ||
              title.includes(`${year}年`) ||
              title.includes(`${month}月`)
            ) {
              // タイトルから名前を抽出試行
              const nameMatch = title.match(/^([^\s]+)/);
              const name = nameMatch ? nameMatch[1] : "不明";

              // 作品タイトルはタイトルの残りの部分
              const workTitle = title.replace(name, "").trim() || title;

              // メーカー/スタジオ情報の抽出試行
              let studio = "不明";
              const studioPatterns = [
                /メーカー[:：]\s*([^,\n]+)/i,
                /制作[:：]\s*([^,\n]+)/i,
                /スタジオ[:：]\s*([^,\n]+)/i,
                /maker[:：]\s*([^,\n]+)/i,
              ];

              for (const pattern of studioPatterns) {
                const match = content.match(pattern);
                if (match && match[1]) {
                  studio = match[1].trim();
                  break;
                }
              }

              // 発売日情報の抽出試行
              let releaseDate = `${year}/${String(month).padStart(2, "0")}/01`;
              const datePatterns = [
                /(\d{4}[\/\-\.年]\d{1,2}[\/\-\.月]\d{1,2})/,
                /発売日[:：]\s*(\d{4}[\/\-\.年]\d{1,2}[\/\-\.月]\d{1,2})/i,
                /リリース[:：]\s*(\d{4}[\/\-\.年]\d{1,2}[\/\-\.月]\d{1,2})/i,
              ];

              for (const pattern of datePatterns) {
                const match = content.match(pattern);
                if (match && match[1]) {
                  releaseDate = match[1]
                    .replace(/[年月日]/g, "/")
                    .replace(/\/$/g, "");
                  break;
                }
              }

              // 品番情報の抽出試行
              let productNumber = "不明";
              const productPatterns = [
                /品番[:：]\s*([A-Za-z0-9\-]+)/i,
                /番号[:：]\s*([A-Za-z0-9\-]+)/i,
                /商品番号[:：]\s*([A-Za-z0-9\-]+)/i,
              ];

              for (const pattern of productPatterns) {
                const match = content.match(pattern);
                if (match && match[1]) {
                  productNumber = match[1].trim();
                  break;
                }
              }

              // いいね数の抽出試行
              let likesCount = "0";
              const likesPatterns = [
                /(\d+)\s*いいね/i,
                /いいね\s*(\d+)/i,
                /(\d+)\s*likes/i,
              ];

              for (const pattern of likesPatterns) {
                const match = content.match(pattern);
                if (match && match[1]) {
                  likesCount = match[1].trim();
                  break;
                }
              }

              // データを追加
              actresses.push({
                name,
                studio,
                releaseDate,
                productNumber,
                likesCount,
                workTitle,
                imageUrl,
              });
            }
          } catch (parseError) {
            console.error("エントリのパース中にエラー:", parseError);
          }
        });

        // 何かデータが見つかったら終了
        if (found && actresses.length > 0) {
          console.log(
            `代替セレクタで${actresses.length}件の新人女優情報を取得しました`
          );
          return actresses;
        }
      }
    } catch (alternativeError) {
      console.error("代替セレクタからのデータ抽出に失敗:", alternativeError);
    }

    // 両方の方法でデータが取得できなかった場合は空の配列を返す
    console.log("データを抽出できませんでした");
    return [];
  }
}
