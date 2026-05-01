// ====================================
// Transactions History — Real-time (Compat SDK)
// ====================================
// Uses window.auth, window.db from firebase.js
// Uses window.formatCurrency from ui.js

(function() {
  'use strict';

  const auth = window.auth;
  const db = window.db;

  const transactionList = document.getElementById('transaction-list');
  let allTransactions = new Map(); // Use Map to avoid duplicates by doc ID

  // Wait for auth state
  auth.onAuthStateChanged(function(user) {
    if (user && transactionList) {
      listenToTransactions(user.uid);
    }
  });

  function listenToTransactions(uid) {
    const txRef = db.collection("transactions");

    // Query 1: Transactions sent by this user
    txRef.where("fromUser", "==", uid).onSnapshot(function(snapshot) {
      snapshot.forEach(function(doc) {
        allTransactions.set(doc.id, Object.assign({}, doc.data(), { docId: doc.id }));
      });
      // Handle removed docs
      snapshot.docChanges().forEach(function(change) {
        if (change.type === 'removed') {
          allTransactions.delete(change.doc.id);
        }
      });
      renderTransactions(uid);
    }, function(error) {
      console.error("Sent transactions listener error:", error);
    });

    // Query 2: Transactions received by this user
    txRef.where("toUser", "==", uid).onSnapshot(function(snapshot) {
      snapshot.forEach(function(doc) {
        allTransactions.set(doc.id, Object.assign({}, doc.data(), { docId: doc.id }));
      });
      snapshot.docChanges().forEach(function(change) {
        if (change.type === 'removed') {
          allTransactions.delete(change.doc.id);
        }
      });
      renderTransactions(uid);
    }, function(error) {
      console.error("Received transactions listener error:", error);
    });
  }

  function renderTransactions(currentUserId) {
    if (!transactionList) return;

    // Convert Map to array and sort by timestamp descending
    var transactions = Array.from(allTransactions.values());
    transactions.sort(function(a, b) {
      var timeA = a.timestamp ? a.timestamp.toMillis() : 0;
      var timeB = b.timestamp ? b.timestamp.toMillis() : 0;
      return timeB - timeA;
    });

    if (transactions.length === 0) {
      transactionList.innerHTML = 
        '<div class="empty-state">' +
          '<div class="empty-icon"><i class="fa-solid fa-receipt"></i></div>' +
          '<p>No transactions yet</p>' +
          '<span class="text-muted" style="font-size: 0.85rem;">Send money to get started</span>' +
        '</div>';
      return;
    }

    transactionList.innerHTML = '';

    transactions.forEach(function(tx, index) {
      var isSender = tx.fromUser === currentUserId;
      var amountClass = isSender ? 'negative' : 'positive';
      var amountPrefix = isSender ? '-' : '+';
      var iconClass = isSender ? 'icon-down' : 'icon-up';
      var iconName = isSender ? 'fa-arrow-up-right' : 'fa-arrow-down-left';

      // Format date
      var dateStr = 'Just now';
      if (tx.timestamp) {
        var date = tx.timestamp.toDate();
        var now = new Date();
        var diffMs = now - date;
        var diffMins = Math.floor(diffMs / 60000);
        var diffHours = Math.floor(diffMs / 3600000);
        var diffDays = Math.floor(diffMs / 86400000);

        if (diffMins < 1) dateStr = 'Just now';
        else if (diffMins < 60) dateStr = diffMins + 'm ago';
        else if (diffHours < 24) dateStr = diffHours + 'h ago';
        else if (diffDays < 7) dateStr = diffDays + 'd ago';
        else dateStr = date.toLocaleDateString() + ' ' + date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      }

      var title = isSender
        ? 'Sent to ' + (tx.toEmail || 'Unknown')
        : 'Received from ' + (tx.fromEmail || 'Unknown');

      var txHTML = 
        '<div class="transaction-item" style="animation-delay: ' + (index * 0.05) + 's">' +
          '<div class="transaction-info">' +
            '<div class="transaction-icon ' + iconClass + '">' +
              '<i class="fa-solid ' + iconName + '"></i>' +
            '</div>' +
            '<div class="transaction-details">' +
              '<h4>' + title + '</h4>' +
              '<p>' + dateStr + '</p>' +
            '</div>' +
          '</div>' +
          '<div class="transaction-amount ' + amountClass + '">' +
            amountPrefix + formatCurrency(tx.amount) +
          '</div>' +
        '</div>';

      transactionList.insertAdjacentHTML('beforeend', txHTML);
    });
  }

  // Refresh button
  var refreshBtn = document.getElementById('refresh-btn');
  if (refreshBtn) {
    refreshBtn.addEventListener('click', function() {
      refreshBtn.classList.add('spinning');
      setTimeout(function() { refreshBtn.classList.remove('spinning'); }, 600);
    });
  }

})();
