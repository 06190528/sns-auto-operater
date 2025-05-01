/**
 * Twitter user follow information
 */
export interface FollowUser {
  /**
   * Twitter username (e.g. "atayu@ポケモン")
   */
  name: string;

  /**
   * Date when the user was followed
   */
  followDate: string;

  /**
   * Whether the user has been unfollowed
   */
  didUnfollow: boolean;

  /**
   * Date when the user was unfollowed (if applicable)
   */
  unfollowDate?: string;
}

/**
 * Twitter account information stored in Firestore
 */
export interface TwitterAccount {
  /**
   * Twitter account email
   */
  email: string;

  /**
   * Twitter account password
   */
  password: string;

  /**
   * Twitter account name
   */
  name: string;

  /**
   * Base64 encoded cookie string (deprecated)
   * @deprecated Use profilePath instead
   */
  cookie?: string;

  /**
   * Path to the Chrome profile in Firebase Storage
   */
  profilePath?: string;

  /**
   * Creation timestamp
   */
  createdAt?: Date;

  /**
   * Last update timestamp
   */
  updatedAt?: Date;

  /**
   * List of users followed by this account
   */
  followList?: FollowUser[];
}

/**
 * Follow list document structure in Firestore
 */
export interface FollowList {
  /**
   * Array of users being followed/unfollowed
   */
  users: FollowUser[];
}

/**
 * Twitter user profile information
 */
export interface TwitterUserProfile {
  /**
   * Twitter username
   */
  username: string;

  /**
   * Twitter display name
   */
  displayName: string;

  /**
   * Twitter bio description
   */
  bio?: string;

  /**
   * Number of followers
   */
  followersCount?: number;

  /**
   * Number of following
   */
  followingCount?: number;

  /**
   * Is this user following the current account
   */
  isFollowingMe?: boolean;

  /**
   * Is the current account following this user
   */
  isFollowedByMe?: boolean;
}

/**
 * Operation result interface
 */
export interface OperationResult {
  /**
   * Whether the operation was successful
   */
  success: boolean;

  /**
   * Message describing the result
   */
  message: string;

  /**
   * Additional data returned by the operation
   */
  data?: any;

  /**
   * Error object if operation failed
   */
  error?: Error;
}

/**
 * Twitter API クレデンシャル情報インターフェース
 * X（旧Twitter）のAPI接続に必要な認証情報を格納
 */
export interface TwitterApi {
  /**
   * Xのクライアントアプリケーション識別子
   * OAuth認証に使用
   */
  x_client_id: string;

  /**
   * Xのクライアントシークレット
   * OAuth認証に使用
   */
  x_client_secret: string;

  /**
   * XのAPIキー
   * APIリクエスト時の認証に使用
   */
  x_api_key: string;

  /**
   * XのAPIキーシークレット
   * APIリクエスト時の認証に使用
   */
  x_api_key_secret: string;

  /**
   * アクセストークン（オプション）
   * 既に取得済みの場合に設定
   */
  access_token?: string;

  /**
   * アクセストークンシークレット（オプション）
   * 既に取得済みの場合に設定
   */
  access_token_secret?: string;

  /**
   * アクセストークンの有効期限（オプション）
   */
  expires_at?: Date;
}
