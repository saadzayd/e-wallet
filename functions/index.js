const functions = require("firebase-functions");
const admin = require("firebase-admin");
admin.initializeApp();

const db = admin.firestore();

exports.transferMoney = functions.https.onCall(async (data, context) => {
  // 1. Verify Authentication
  if (!context.auth) {
    throw new functions.https.HttpsError(
      "unauthenticated",
      "You must be logged in to transfer money."
    );
  }

  const senderId = context.auth.uid;
  const senderEmail = context.auth.token.email;
  const { recipientEmail, amountStr } = data;
  const amount = parseFloat(amountStr);

  // 2. Input Validation
  if (!recipientEmail || typeof recipientEmail !== "string") {
    throw new functions.https.HttpsError(
      "invalid-argument",
      "Invalid recipient email."
    );
  }

  if (recipientEmail.toLowerCase() === senderEmail.toLowerCase()) {
    throw new functions.https.HttpsError(
      "invalid-argument",
      "You cannot send money to yourself."
    );
  }

  if (isNaN(amount) || amount <= 0) {
    throw new functions.https.HttpsError(
      "invalid-argument",
      "Please enter a valid amount greater than 0."
    );
  }

  try {
    return await db.runTransaction(async (transaction) => {
      // 3. Find recipient by email
      const usersRef = db.collection("users");
      const q = usersRef.where("email", "==", recipientEmail.toLowerCase());
      const querySnapshot = await transaction.get(q);

      if (querySnapshot.empty) {
        throw new functions.https.HttpsError(
          "not-found",
          "Recipient not found."
        );
      }

      const recipientDoc = querySnapshot.docs[0];
      const recipientId = recipientDoc.id;

      // 4. Get Sender Document
      const senderRef = db.collection("users").doc(senderId);
      const senderSnap = await transaction.get(senderRef);

      if (!senderSnap.exists) {
        throw new functions.https.HttpsError(
          "not-found",
          "Sender does not exist!"
        );
      }

      const currentBalance = senderSnap.data().balance || 0;
      if (currentBalance < amount) {
        throw new functions.https.HttpsError(
          "failed-precondition",
          "Insufficient balance!"
        );
      }

      // 5. Update Balances
      transaction.update(senderRef, {
        balance: currentBalance - amount,
      });

      const receiverBalance = recipientDoc.data().balance || 0;
      transaction.update(recipientDoc.ref, {
        balance: receiverBalance + amount,
      });

      // 6. Create Transaction Record
      const newTransactionRef = db.collection("transactions").doc();
      transaction.set(newTransactionRef, {
        id: newTransactionRef.id,
        fromUser: senderId,
        fromEmail: senderEmail,
        toUser: recipientId,
        toEmail: recipientEmail,
        amount: amount,
        timestamp: admin.firestore.FieldValue.serverTimestamp(),
      });

      return { success: true, message: "Transfer successful!" };
    });
  } catch (error) {
    console.error("Transfer error:", error);
    if (error instanceof functions.https.HttpsError) {
      throw error;
    }
    throw new functions.https.HttpsError(
      "internal",
      "An error occurred while processing the transfer."
    );
  }
});
