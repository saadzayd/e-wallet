// ====================================
// Wallet System — Balance & Transfers (Compat SDK)
// ====================================
// Uses window.auth, window.db from firebase.js
// Uses window.showToast, window.showLoader, etc. from ui.js

(function () {
  'use strict';

  const auth = window.auth;
  const db = window.db;

  let currentUser = null;
  let currentUserData = null;

  // ---- Listen for user-loaded event from auth.js ----
  window.addEventListener('user-loaded', function (e) {
    const detail = e.detail;
    currentUser = detail.user;
    currentUserData = detail.userData;

    // Update UI greeting
    const greeting = document.getElementById('user-greeting');
    if (greeting) greeting.textContent = 'Hello, ' + currentUserData.name;

    const accountId = document.getElementById('account-id');
    if (accountId) accountId.textContent = currentUser.uid.substring(0, 8) + '...';

    // Start listening to balance in real-time
    listenToBalance(currentUser.uid);
  });

  // ---- Real-time Balance Listener ----
  function listenToBalance(uid) {
    db.collection("users").doc(uid).onSnapshot(function (docSnap) {
      if (docSnap.exists) {
        const data = docSnap.data();
        const balanceDisplay = document.getElementById('balance-display');
        if (balanceDisplay) {
          animateCounter(balanceDisplay, parseFloat(data.balance), 600, true);
        }
      }
    }, function (error) {
      console.error("Balance listener error:", error);
    });
  }

  // ---- Handle Transfer Form ----
  const transferForm = document.getElementById('transfer-form');
  if (transferForm) {
    transferForm.addEventListener('submit', async function (e) {
      e.preventDefault();
      const user = auth.currentUser;

      if (!user) {
        showToast("Session expired, please reload", "error");
        return;
      }

      const recipientEmail = document.getElementById('recipient-email').value.trim().toLowerCase();
      const amountStr = document.getElementById('transfer-amount').value;
      const amount = parseFloat(amountStr);

      // ---- Validations ----
      if (!validateEmail(recipientEmail)) {
        showToast("Invalid recipient email", "error");
        return;
      }

      if (recipientEmail === user.email.toLowerCase()) {
        showToast("You cannot send money to yourself", "error");
        return;
      }

      if (isNaN(amount) || amount <= 0) {
        showToast("Please enter a valid amount greater than 0", "error");
        return;
      }

      if (amount > 10000) {
        showToast("Maximum transfer amount is $10,000", "error");
        return;
      }

      showLoader();

      try {
        // Find recipient by email
        const querySnapshot = await db.collection("users")
          .where("email", "==", recipientEmail)
          .get();

        if (querySnapshot.empty) {
          hideLoader();
          showToast("Recipient not found. Check the email address.", "error");
          return;
        }

        const recipientDoc = querySnapshot.docs[0];
        const recipientId = recipientDoc.id;
        const recipientData = recipientDoc.data();

        // Execute atomic transaction using Firestore runTransaction
        await db.runTransaction(async function (transaction) {
          // Re-read sender balance inside transaction for consistency
          const senderRef = db.collection("users").doc(user.uid);
          const senderSnap = await transaction.get(senderRef);

          if (!senderSnap.exists) {
            throw new Error("Sender account not found");
          }

          const senderBalance = senderSnap.data().balance || 0;

          if (senderBalance < amount) {
            throw new Error("Insufficient balance");
          }

          // Re-read recipient balance
          const recipRef = db.collection("users").doc(recipientId);
          const recipSnap = await transaction.get(recipRef);

          if (!recipSnap.exists) {
            throw new Error("Recipient account not found");
          }

          const recipBalance = recipSnap.data().balance || 0;

          // Update both balances
          transaction.update(senderRef, {
            balance: senderBalance - amount
          });

          transaction.update(recipRef, {
            balance: recipBalance + amount
          });
        });

        // Create transaction record
        await db.collection("transactions").add({
          fromUser: user.uid,
          fromEmail: user.email.toLowerCase(),
          toUser: recipientId,
          toEmail: recipientEmail,
          amount: amount,
          timestamp: firebase.firestore.FieldValue.serverTimestamp()
        });

        showToast('Sent ' + formatCurrency(amount) + ' to ' + (recipientData.name || recipientEmail) + ' ✅', "success");
        transferForm.reset();

      } catch (error) {
        console.error("Transfer failed:", error);
        showToast(error.message || "Transfer failed. Please try again.", "error");
      } finally {
        hideLoader();
      }
    });
  }

  // ---- Add Funds (Demo Feature) ----
  const addFundsBtn = document.getElementById('add-funds-btn');
  if (addFundsBtn) {
    addFundsBtn.addEventListener('click', async function () {
      const user = auth.currentUser;

      if (!user) {
        showToast("You must be logged in", "error");
        return;
      }

      showLoader();
      try {
        const userRef = db.collection("users").doc(user.uid);
        const userSnap = await userRef.get();

        if (userSnap.exists) {
          const currentBalance = userSnap.data().balance || 0;
          await userRef.update({
            balance: currentBalance + 500
          });
          showToast("Added $500.00 to your wallet! 💰", "success");
        }
      } catch (error) {
        console.error("Add funds error:", error);
        showToast("Failed to add funds", "error");
      } finally {
        hideLoader();
      }
    });
  }

})();
