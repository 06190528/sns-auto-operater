const { db, admin } = require("../config/firebase");

// Save account data to Firestore
async function saveAccountData(accountId, accountData) {
  try {
    const accountRef = db.collection("accounts").doc(accountId);

    // Add timestamps
    const data = {
      ...accountData,
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    };

    // If this is a new account, add createdAt
    const doc = await accountRef.get();
    if (!doc.exists) {
      data.createdAt = admin.firestore.FieldValue.serverTimestamp();
    }

    await accountRef.set(data, { merge: true });
    console.log(`Account data saved successfully for ${accountId}`);
    return true;
  } catch (error) {
    console.error("Error saving account data:", error);
    throw error;
  }
}

// Load account data from Firestore
async function loadAccountData(accountId) {
  try {
    const doc = await db.collection("accounts").doc(accountId).get();
    if (doc.exists) {
      return doc.data();
    }
    return null;
  } catch (error) {
    console.error("Error loading account data:", error);
    throw error;
  }
}

// Add a user to the follow list
async function addFollowUser(accountId, userInfo) {
  try {
    // Get the follow_list collection for this account
    const followListRef = db
      .collection("accounts")
      .doc(accountId)
      .collection("follow_list");

    // Find a document with less than 10,000 users
    const querySnapshot = await followListRef
      .where("users", "<", 10000)
      .limit(1)
      .get();

    if (!querySnapshot.empty) {
      // Add to existing document
      const doc = querySnapshot.docs[0];
      await doc.ref.update({
        users: admin.firestore.FieldValue.arrayUnion(userInfo),
      });
    } else {
      // Create a new document
      await followListRef.add({
        users: [userInfo],
      });
    }

    console.log(
      `User ${userInfo.name} added to follow list for account ${accountId}`
    );
    return true;
  } catch (error) {
    console.error("Error adding user to follow list:", error);
    throw error;
  }
}

// Update a user's unfollow status
async function updateUnfollowUser(accountId, userName) {
  try {
    const followListRef = db
      .collection("accounts")
      .doc(accountId)
      .collection("follow_list");
    const querySnapshot = await followListRef.get();

    for (const doc of querySnapshot.docs) {
      const data = doc.data();
      const users = data.users || [];

      // Find the user in the array
      const userIndex = users.findIndex((user) => user.name === userName);

      if (userIndex !== -1) {
        // Update the user's unfollow status
        users[userIndex] = {
          ...users[userIndex],
          didUnfollow: true,
          unfollowDate: admin.firestore.FieldValue.serverTimestamp(),
        };

        // Update the document
        await doc.ref.update({ users });
        console.log(
          `User ${userName} marked as unfollowed for account ${accountId}`
        );
        return true;
      }
    }

    console.log(
      `User ${userName} not found in follow list for account ${accountId}`
    );
    return false;
  } catch (error) {
    console.error("Error updating unfollow status:", error);
    throw error;
  }
}

// Save cookies to Firestore
async function saveCookies(accountId, cookies) {
  try {
    // Convert cookies to base64 string
    const cookieString = Buffer.from(JSON.stringify(cookies)).toString(
      "base64"
    );

    // Save to account document
    await db.collection("accounts").doc(accountId).update({
      cookie: cookieString,
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    });

    console.log(`Cookies saved successfully for account ${accountId}`);
    return true;
  } catch (error) {
    console.error("Error saving cookies:", error);
    throw error;
  }
}

// Get cookies from Firestore
async function getCookies(accountId) {
  try {
    const doc = await db.collection("accounts").doc(accountId).get();
    if (doc.exists && doc.data().cookie) {
      // Convert base64 string back to cookies
      const cookieString = Buffer.from(doc.data().cookie, "base64").toString();
      return JSON.parse(cookieString);
    }
    return null;
  } catch (error) {
    console.error("Error getting cookies:", error);
    throw error;
  }
}

module.exports = {
  saveAccountData,
  loadAccountData,
  addFollowUser,
  updateUnfollowUser,
  saveCookies,
  getCookies,
};
