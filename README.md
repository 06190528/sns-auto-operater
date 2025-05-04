//onRequest のリプライ関数を呼ぶ
これを実装する

# Puppeteer Twitter Bot

A Twitter bot using Puppeteer for automation and Firebase for data storage. This bot can manage multiple Twitter accounts, handle login information securely, and track follow/unfollow actions.

## Features

- Manage multiple Twitter accounts
- Secure storage of login credentials and cookies in Firestore
- Automated following and unfollowing of users
- Tracking of follow/unfollow history
- Designed for deployment on Railway cloud service

## Setup

1. Install dependencies:

```bash
npm install
```

2. Copy `.env.example` to `.env` and fill in your credentials:

```bash
cp .env.example .env
```

3. Configure your Firebase credentials and Twitter credentials in the `.env` file.

## Project Structure

```
puppeteer-twitter-bot/
  ├── .env.example        // Environment variables template
  ├── package.json
  ├── firebase/
  │     └── firestoreClient.js   // Firestore read/write module
  ├── scripts/
  │     ├── saveCookies.js        // Login and save cookies to Firestore
  │     ├── loginWithCookies.js   // Login using cookies from Firestore
  │     └── followManager.js      // Manage following/unfollowing actions
  └── README.md
```

## Scripts

- `saveCookies.js`: Logs into Twitter and saves cookies to Firestore
- `loginWithCookies.js`: Retrieves cookies from Firestore and logs into Twitter
- `followManager.js`: Manages following and unfollowing users

## Firestore Data Structure

### Collection: accounts

- Document ID: accountId (string or hashed email)
- Fields:
  - email (string)
  - password (string)
  - cookie (string, base64)
  - createdAt (timestamp)
  - updatedAt (timestamp)

### Subcollection: follow_list

- Document ID: 0, 1, 2, ...
- Fields:
  - users (Array of up to 10,000 objects)
    - name (string)
    - followDate (timestamp)
    - didUnfollow (boolean)
    - unfollowDate (timestamp, optional)

## Usage

### Saving Cookies for Multiple Accounts

```bash
node scripts/saveCookies.js
```

This will process all accounts defined in your `.env` file.

### Logging in with Cookies

```bash
node scripts/loginWithCookies.js
```

This will log in to all accounts specified in the `ACCOUNT_IDS` environment variable.

### Following and Unfollowing Users

```bash
node scripts/followManager.js
```

This will follow and unfollow users specified in the `USERS_TO_FOLLOW` and `USERS_TO_UNFOLLOW` environment variables.

## Environment Variables

- `TWITTER_USERNAME`, `TWITTER_PASSWORD`: Default account credentials
- `ACCOUNT1_EMAIL`, `ACCOUNT1_PASSWORD`, etc.: Additional account credentials
- `ACCOUNT_IDS`: Comma-separated list of account IDs to use
- `USERS_TO_FOLLOW`: Comma-separated list of usernames to follow
- `USERS_TO_UNFOLLOW`: Comma-separated list of usernames to unfollow
- `FIREBASE_PROJECT_ID`, `FIREBASE_PRIVATE_KEY`, `FIREBASE_CLIENT_EMAIL`: Firebase credentials

## Dependencies

- puppeteer: For browser automation
- dotenv: For environment variable management
- firebase-admin: For Firestore database access

## Deployment

This project is designed to be deployed on Railway cloud service. When deploying:

1. Set up a new project on Railway
2. Connect your GitHub repository
3. Configure the environment variables in Railway's dashboard
4. Deploy the application

## Security Considerations

- Passwords are stored in Firestore. In a production environment, consider encrypting them.
- Cookies are stored as base64 strings in Firestore.
- Environment variables should be kept secure and never committed to version control.
