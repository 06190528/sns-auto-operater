import { db, admin } from "../config/firebase";
import {
  FollowUser,
  TwitterAccount,
  FollowList,
  OperationResult,
} from "../types";

// Save account data to Firestore
export async function saveAccountData(
  accountId: string,
  accountData: Partial<TwitterAccount>
): Promise<boolean> {
  try {
    const accountRef = db.collection("accounts").doc(accountId);

    // Add timestamps
    const data = {
      ...accountData,
      updatedAt: admin.firestore.FieldValue.serverTimestamp() as any,
    };

    // If this is a new account, add createdAt
    const doc = await accountRef.get();
    if (!doc.exists) {
      data.createdAt = admin.firestore.FieldValue.serverTimestamp() as any;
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
export async function loadAccountData(
  accountId: string
): Promise<TwitterAccount | null> {
  try {
    const doc = await db.collection("accounts").doc(accountId).get();
    if (doc.exists) {
      return doc.data() as TwitterAccount;
    }
    return null;
  } catch (error) {
    console.error("Error loading account data:", error);
    throw error;
  }
}

// Add a user to the follow list
export async function addFollowUser(
  accountId: string,
  userInfo: FollowUser
): Promise<boolean> {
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
export async function updateUnfollowUser(
  accountId: string,
  userName: string
): Promise<boolean> {
  try {
    const followListRef = db
      .collection("accounts")
      .doc(accountId)
      .collection("follow_list");
    const querySnapshot = await followListRef.get();

    for (const doc of querySnapshot.docs) {
      const data = doc.data() as FollowList;
      const users = data.users || [];

      // Find the user in the array
      const userIndex = users.findIndex((user) => user.name === userName);

      if (userIndex !== -1) {
        // Update the user's unfollow status
        const now = new Date().toISOString();
        users[userIndex] = {
          ...users[userIndex],
          didUnfollow: true,
          unfollowDate: now,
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
export async function saveCookies(
  accountId: string,
  cookies: any[]
): Promise<boolean> {
  try {
    // Convert cookies to base64 string
    const cookieString = Buffer.from(JSON.stringify(cookies)).toString(
      "base64"
    );

    // Save to account document
    await db
      .collection("accounts")
      .doc(accountId)
      .update({
        cookie: cookieString,
        updatedAt: admin.firestore.FieldValue.serverTimestamp() as any,
      });

    console.log(`Cookies saved successfully for account ${accountId}`);
    return true;
  } catch (error) {
    console.error("Error saving cookies:", error);
    throw error;
  }
}

// Get cookies from Firestore
export async function getCookies(accountId: string): Promise<any[] | null> {
  try {
    const doc = await db.collection("accounts").doc(accountId).get();
    if (doc.exists && doc.data()?.cookie) {
      // Convert base64 string back to cookies
      const cookieString = Buffer.from(
        doc.data()?.cookie as string,
        "base64"
      ).toString();
      return JSON.parse(cookieString);
    }
    return null;
  } catch (error) {
    console.error("Error getting cookies:", error);
    throw error;
  }
}
