const admin = require("firebase-admin");
const path = require("path");
const serviceAccount = require("./keys/sns-auto-operater-firebase-adminsdk-fbsvc-834a26132a.json");

// Initialize the app
admin.initializeApp({
  credential: admin.credential.cert(serviceAccount),
});

// Get Firestore instance
const db = admin.firestore();

module.exports = {
  admin,
  db,
};
