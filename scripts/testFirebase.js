const { db } = require("../config/firebase");

async function testFirebaseConnection() {
  try {
    // Try to access Firestore
    const testDoc = await db.collection("test").doc("connection").get();

    if (testDoc.exists) {
      console.log(
        "Firebase connection successful! Document data:",
        testDoc.data()
      );
    } else {
      console.log("Firebase connection successful! Document does not exist.");

      // Create a test document
      await db.collection("test").doc("connection").set({
        timestamp: new Date().toISOString(),
        message: "Test connection successful",
      });

      console.log("Test document created successfully!");
    }

    return true;
  } catch (error) {
    console.error("Error connecting to Firebase:", error);
    return false;
  }
}

// Run the test
testFirebaseConnection()
  .then((success) => {
    if (success) {
      console.log("Firebase connection test completed successfully!");
    } else {
      console.log("Firebase connection test failed!");
    }
  })
  .catch((error) => {
    console.error("Unexpected error during Firebase connection test:", error);
  });
