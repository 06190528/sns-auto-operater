import axios from "axios";

/**
 * Gemini APIを使用してテキスト生成を行う
 *
 * @param prompt 指示テキスト
 * @param apiKey Gemini API Key
 * @param model モデル名 (デフォルトは "gemini-pro")
 * @param temperature 生成の多様性を制御するパラメータ (0.0〜1.0、デフォルトは0.7)
 * @param maxTokens 生成する最大トークン数 (デフォルトは800)
 * @returns 生成されたテキスト、エラーの場合はnull
 */
export async function generateWithGemini(
  prompt: string,
  apiKey: string,
  model: string = "gemini-pro",
  temperature: number = 0.7,
  maxTokens: number = 800
): Promise<string | null> {
  try {
    if (!prompt || !apiKey) {
      console.error(
        "[generateWithGemini] promptまたはapiKeyが指定されていません"
      );
      return null;
    }

    // APIエンドポイントURL
    const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;

    // リクエストボディ
    const requestBody = {
      contents: [
        {
          parts: [
            {
              text: prompt,
            },
          ],
        },
      ],
      generationConfig: {
        temperature: temperature,
        maxOutputTokens: maxTokens,
        topP: 0.95,
        topK: 40,
      },
    };

    // APIリクエスト
    const response = await axios.post(apiUrl, requestBody, {
      headers: {
        "Content-Type": "application/json",
      },
    });

    // レスポンスから生成されたテキストを抽出
    if (
      response.data &&
      response.data.candidates &&
      response.data.candidates.length > 0 &&
      response.data.candidates[0].content &&
      response.data.candidates[0].content.parts &&
      response.data.candidates[0].content.parts.length > 0
    ) {
      return response.data.candidates[0].content.parts[0].text;
    } else {
      console.error(
        "[generateWithGemini] 予期しないレスポンス形式:",
        response.data
      );
      return null;
    }
  } catch (error) {
    console.error(
      "[generateWithGemini] APIリクエスト中にエラーが発生しました:",
      error
    );
    return null;
  }
}

/**
 * Gemini APIを使用して画像付きのテキスト生成を行う
 *
 * @param prompt 指示テキスト
 * @param imageUrl 画像URL
 * @param apiKey Gemini API Key
 * @param model モデル名 (デフォルトは "gemini-1.5-flash")
 * @param temperature 生成の多様性を制御するパラメータ (0.0〜1.0、デフォルトは0.7)
 * @param maxTokens 生成する最大トークン数 (デフォルトは800)
 * @returns 生成されたテキスト、エラーの場合はnull
 */
export async function generateWithGeminiVision(
  prompt: string,
  imageUrl: string,
  apiKey: string,
  model: string = "gemini-1.5-flash",
  temperature: number = 0.7,
  maxTokens: number = 800
): Promise<string | null> {
  try {
    if (!prompt || !imageUrl || !apiKey) {
      console.error(
        "[generateWithGeminiVision] prompt、imageUrl、またはapiKeyが指定されていません"
      );
      return null;
    }

    // 画像をBase64エンコードされたデータに変換
    const imageResponse = await axios.get(imageUrl, {
      responseType: "arraybuffer",
    });
    const imageBase64 = Buffer.from(imageResponse.data, "binary").toString(
      "base64"
    );
    const mimeType = imageResponse.headers["content-type"] || "image/jpeg";

    // APIエンドポイントURL
    const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;

    // リクエストボディ
    const requestBody = {
      contents: [
        {
          parts: [
            {
              text: prompt,
            },
            {
              inline_data: {
                mime_type: mimeType,
                data: imageBase64,
              },
            },
          ],
        },
      ],
      generationConfig: {
        temperature: temperature,
        maxOutputTokens: maxTokens,
        topP: 0.95,
        topK: 40,
      },
    };

    // APIリクエスト
    const response = await axios.post(apiUrl, requestBody, {
      headers: {
        "Content-Type": "application/json",
      },
    });

    // レスポンスから生成されたテキストを抽出
    if (
      response.data &&
      response.data.candidates &&
      response.data.candidates.length > 0 &&
      response.data.candidates[0].content &&
      response.data.candidates[0].content.parts &&
      response.data.candidates[0].content.parts.length > 0
    ) {
      return response.data.candidates[0].content.parts[0].text;
    } else {
      console.error(
        "[generateWithGeminiVision] 予期しないレスポンス形式:",
        response.data
      );
      return null;
    }
  } catch (error) {
    console.error(
      "[generateWithGeminiVision] APIリクエスト中にエラーが発生しました:",
      error
    );
    return null;
  }
}

/**
 * Gemini APIを使用して画像URLとテキストプロンプトを元にコンテンツを生成する
 *
 * @param prompt 指示テキスト
 * @param imageUrls 画像URLの配列
 * @param apiKey Gemini API Key
 * @param model モデル名 (デフォルトは "gemini-1.5-flash")
 * @param temperature 生成の多様性を制御するパラメータ (0.0〜1.0、デフォルトは0.7)
 * @param maxTokens 生成する最大トークン数 (デフォルトは800)
 * @returns 生成されたテキスト、エラーの場合はnull
 */
export async function generateWithGeminiWithImagesUrls(
  prompt: string,
  imageUrls: string[],
  apiKey: string,
  model: string = "gemini-1.5-flash",
  temperature: number = 0.7,
  maxTokens: number = 800
): Promise<string | null> {
  try {
    if (!prompt || !apiKey || !imageUrls || imageUrls.length === 0) {
      console.error(
        "[generateWithGeminiWithImagesUrls] prompt、apiKey、またはimageUrlsが指定されていません"
      );
      return null;
    }

    console.log(
      `[generateWithGeminiWithImagesUrls] 画像数: ${imageUrls.length}`
    );

    // 画像URLから画像データを取得してBase64に変換
    const imageParts = await Promise.all(
      imageUrls.map(async (url) => {
        try {
          // 画像をフェッチ
          const response = await axios.get(url, {
            responseType: "arraybuffer",
          });

          // MIMEタイプを推測（URL拡張子から）
          let mimeType = "image/jpeg"; // デフォルト
          if (url.toLowerCase().endsWith(".png")) {
            mimeType = "image/png";
          } else if (url.toLowerCase().endsWith(".gif")) {
            mimeType = "image/gif";
          } else if (url.toLowerCase().endsWith(".webp")) {
            mimeType = "image/webp";
          }

          // Base64に変換
          const base64Image = Buffer.from(response.data).toString("base64");

          return {
            inlineData: {
              data: base64Image,
              mimeType: mimeType,
            },
          };
        } catch (error) {
          console.error(
            `[generateWithGeminiWithImagesUrls] 画像の取得に失敗しました: ${url}`,
            error
          );
          return null;
        }
      })
    );

    // nullの画像を除外
    const validImageParts = imageParts.filter((part) => part !== null);

    if (validImageParts.length === 0) {
      console.error(
        "[generateWithGeminiWithImagesUrls] 有効な画像がありません"
      );
      return null;
    }

    // APIエンドポイントURL
    const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;

    // パーツの配列を作成（画像パーツとテキストパーツ）
    const parts = [
      ...validImageParts,
      {
        text: prompt,
      },
    ];

    // リクエストボディ
    const requestBody = {
      contents: [
        {
          parts: parts,
        },
      ],
      generationConfig: {
        temperature: temperature,
        maxOutputTokens: maxTokens,
        topP: 0.95,
        topK: 40,
      },
    };

    // APIリクエスト
    console.log("[generateWithGeminiWithImagesUrls] APIリクエスト送信中...");
    const response = await axios.post(apiUrl, requestBody, {
      headers: {
        "Content-Type": "application/json",
      },
    });

    // レスポンスから生成されたテキストを抽出
    if (
      response.data &&
      response.data.candidates &&
      response.data.candidates.length > 0 &&
      response.data.candidates[0].content &&
      response.data.candidates[0].content.parts &&
      response.data.candidates[0].content.parts.length > 0
    ) {
      const generatedText = response.data.candidates[0].content.parts[0].text;
      console.log("[generateWithGeminiWithImagesUrls] テキスト生成成功");
      return generatedText;
    } else {
      console.error(
        "[generateWithGeminiWithImagesUrls] 予期しないレスポンス形式:",
        response.data
      );
      return null;
    }
  } catch (error) {
    console.error(
      "[generateWithGeminiWithImagesUrls] APIリクエスト中にエラーが発生しました:",
      error
    );
    return null;
  }
}
