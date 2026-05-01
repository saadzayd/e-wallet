// ====================================
// Analytics System — Admin Dashboard (Compat SDK)
// ====================================
// Uses window.db from firebase.js
// Uses window.showLoader, window.hideLoader, window.formatCurrency from ui.js

(function() {
  'use strict';

  var db = window.db;

  // Chart instances
  var lineChart, barChart, pieChart;

  // Chart.js global defaults for dark theme
  if (typeof Chart !== 'undefined') {
    Chart.defaults.color = '#94a3b8';
    Chart.defaults.borderColor = 'rgba(255, 255, 255, 0.06)';
    Chart.defaults.font.family = "'Inter', sans-serif";
  }

  document.addEventListener('DOMContentLoaded', function() {
    loadAnalytics();
  });

  async function loadAnalytics() {
    showLoader();
    try {
      // ---- Fetch Users ----
      var usersSnap = await db.collection("users").get();
      var usersCount = usersSnap.size;
      var usersMap = {};
      var usersTableData = [];

      usersSnap.forEach(function(docSnap) {
        var data = docSnap.data();
        usersMap[docSnap.id] = data.email || docSnap.id;
        usersTableData.push({
          id: docSnap.id,
          name: data.name || 'N/A',
          email: data.email || 'N/A',
          balance: data.balance || 0,
          createdAt: data.createdAt
        });
      });

      // Update stat card
      animateStatCounter('stat-users', usersCount, false);

      // ---- Fetch Transactions ----
      var txSnap = await db.collection("transactions").orderBy("timestamp", "asc").get();

      var txCount = 0;
      var totalVolume = 0;

      var dailyData = {};
      var userActivity = {};
      var sizeDistribution = {
        'Small (< $50)': 0,
        'Medium ($50-$500)': 0,
        'Large (> $500)': 0
      };
      var allTxData = [];

      txSnap.forEach(function(docSnap) {
        var tx = docSnap.data();
        txCount++;
        var amount = parseFloat(tx.amount);
        totalVolume += amount;

        allTxData.push(tx);

        // Group by day
        if (tx.timestamp) {
          var date = tx.timestamp.toDate();
          var dayStr = date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
          if (!dailyData[dayStr]) dailyData[dayStr] = { count: 0, volume: 0 };
          dailyData[dayStr].count++;
          dailyData[dayStr].volume += amount;
        }

        // Group by sender
        var sender = tx.fromEmail || tx.fromUser;
        if (!userActivity[sender]) userActivity[sender] = 0;
        userActivity[sender]++;

        // Distribution
        if (amount < 50) sizeDistribution['Small (< $50)']++;
        else if (amount <= 500) sizeDistribution['Medium ($50-$500)']++;
        else sizeDistribution['Large (> $500)']++;
      });

      // Update stat cards
      animateStatCounter('stat-transactions', txCount, false);
      animateStatCounter('stat-volume', totalVolume, true);

      // Render charts
      renderCharts(dailyData, userActivity, sizeDistribution);

      // Render users table
      renderUsersTable(usersTableData, userActivity);

      // Render recent transactions table
      renderRecentTransactions(allTxData.reverse().slice(0, 20));

    } catch (error) {
      console.error("Error loading analytics:", error);
    } finally {
      hideLoader();
    }
  }

  // ---- Animate stat card numbers ----
  function animateStatCounter(elementId, target, isCurrency) {
    var el = document.getElementById(elementId);
    if (!el) return;

    var duration = 1000;
    var startTime = performance.now();

    function update(currentTime) {
      var elapsed = currentTime - startTime;
      var progress = Math.min(elapsed / duration, 1);
      var eased = 1 - Math.pow(1 - progress, 3);
      var current = target * eased;

      if (isCurrency) {
        el.textContent = formatCurrency(current);
      } else {
        el.textContent = Math.round(current).toLocaleString();
      }

      if (progress < 1) requestAnimationFrame(update);
    }

    requestAnimationFrame(update);
  }

  // ---- Render Charts ----
  function renderCharts(dailyData, userActivity, sizeDistribution) {
    // Destroy existing charts
    if (lineChart) lineChart.destroy();
    if (barChart) barChart.destroy();
    if (pieChart) pieChart.destroy();

    // 1. Line Chart — Daily Activity
    var ctxLine = document.getElementById('lineChart');
    if (ctxLine) {
      var dates = Object.keys(dailyData);
      var dailyCounts = dates.map(function(d) { return dailyData[d].count; });

      lineChart = new Chart(ctxLine.getContext('2d'), {
        type: 'line',
        data: {
          labels: dates.length > 0 ? dates : ['No Data'],
          datasets: [{
            label: 'Transactions',
            data: dailyCounts.length > 0 ? dailyCounts : [0],
            borderColor: '#6366f1',
            backgroundColor: function(ctx) {
              var gradient = ctx.chart.ctx.createLinearGradient(0, 0, 0, 300);
              gradient.addColorStop(0, 'rgba(99, 102, 241, 0.3)');
              gradient.addColorStop(1, 'rgba(99, 102, 241, 0.0)');
              return gradient;
            },
            borderWidth: 3,
            tension: 0.4,
            fill: true,
            pointBackgroundColor: '#818cf8',
            pointBorderColor: '#6366f1',
            pointRadius: 4,
            pointHoverRadius: 7
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { display: false },
            tooltip: {
              backgroundColor: 'rgba(15, 23, 42, 0.9)',
              borderColor: 'rgba(99, 102, 241, 0.3)',
              borderWidth: 1,
              cornerRadius: 8,
              padding: 12
            }
          },
          scales: {
            y: {
              beginAtZero: true,
              ticks: { precision: 0 },
              grid: { color: 'rgba(255,255,255,0.04)' }
            },
            x: {
              grid: { display: false }
            }
          }
        }
      });
    }

    // 2. Doughnut Chart — Distribution
    var ctxPie = document.getElementById('pieChart');
    if (ctxPie) {
      var distValues = Object.values(sizeDistribution);
      var hasData = distValues.some(function(v) { return v > 0; });

      pieChart = new Chart(ctxPie.getContext('2d'), {
        type: 'doughnut',
        data: {
          labels: Object.keys(sizeDistribution),
          datasets: [{
            data: hasData ? distValues : [1, 1, 1],
            backgroundColor: hasData
              ? ['#10b981', '#6366f1', '#ec4899']
              : ['rgba(255,255,255,0.05)', 'rgba(255,255,255,0.05)', 'rgba(255,255,255,0.05)'],
            borderWidth: 0,
            hoverOffset: 8
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          cutout: '72%',
          plugins: {
            legend: {
              position: 'bottom',
              labels: { padding: 16, usePointStyle: true, pointStyleWidth: 10 }
            },
            tooltip: {
              backgroundColor: 'rgba(15, 23, 42, 0.9)',
              borderColor: 'rgba(99, 102, 241, 0.3)',
              borderWidth: 1,
              cornerRadius: 8,
              padding: 12
            }
          }
        }
      });
    }

    // 3. Bar Chart — Top Active Users
    var ctxBar = document.getElementById('barChart');
    if (ctxBar) {
      var sortedUsers = Object.keys(userActivity)
        .sort(function(a, b) { return userActivity[b] - userActivity[a]; })
        .slice(0, 8);
      var userCounts = sortedUsers.map(function(u) { return userActivity[u]; });
      // Truncate email labels
      var labels = sortedUsers.map(function(u) { return u.length > 20 ? u.substring(0, 18) + '...' : u; });

      barChart = new Chart(ctxBar.getContext('2d'), {
        type: 'bar',
        data: {
          labels: labels.length > 0 ? labels : ['No Data'],
          datasets: [{
            label: 'Transactions Sent',
            data: userCounts.length > 0 ? userCounts : [0],
            backgroundColor: function(ctx) {
              var gradient = ctx.chart.ctx.createLinearGradient(0, 0, 0, 400);
              gradient.addColorStop(0, 'rgba(6, 182, 212, 0.9)');
              gradient.addColorStop(1, 'rgba(99, 102, 241, 0.6)');
              return gradient;
            },
            borderRadius: 6,
            borderSkipped: false
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { display: false },
            tooltip: {
              backgroundColor: 'rgba(15, 23, 42, 0.9)',
              borderColor: 'rgba(6, 182, 212, 0.3)',
              borderWidth: 1,
              cornerRadius: 8,
              padding: 12
            }
          },
          scales: {
            y: {
              beginAtZero: true,
              ticks: { precision: 0 },
              grid: { color: 'rgba(255,255,255,0.04)' }
            },
            x: {
              grid: { display: false },
              ticks: { maxRotation: 45 }
            }
          }
        }
      });
    }
  }

  // ---- Render Users Table ----
  function renderUsersTable(users, userActivity) {
    var container = document.getElementById('users-table-body');
    if (!container) return;

    if (users.length === 0) {
      container.innerHTML = '<tr><td colspan="5" style="text-align:center; color: var(--text-muted); padding: 2rem;">No users found</td></tr>';
      return;
    }

    // Sort by balance descending
    users.sort(function(a, b) { return b.balance - a.balance; });

    container.innerHTML = users.map(function(u, i) {
      var txCount = userActivity[u.email] || 0;
      var isHighActivity = txCount >= 5;
      return '' +
        '<tr class="table-row-animate" style="animation-delay: ' + (i * 0.04) + 's">' +
          '<td>' +
            '<div class="user-cell">' +
              '<div class="user-avatar">' + (u.name || '?').charAt(0).toUpperCase() + '</div>' +
              '<span>' + u.name + '</span>' +
            '</div>' +
          '</td>' +
          '<td>' + u.email + '</td>' +
          '<td class="text-accent">' + formatCurrency(u.balance) + '</td>' +
          '<td>' +
            '<span class="' + (isHighActivity ? 'badge badge-warning' : 'badge badge-default') + '">' + txCount + ' txns</span>' +
          '</td>' +
          '<td>' + (u.createdAt ? u.createdAt.toDate().toLocaleDateString() : 'N/A') + '</td>' +
        '</tr>';
    }).join('');
  }

  // ---- Render Recent Transactions ----
  function renderRecentTransactions(transactions) {
    var container = document.getElementById('recent-tx-body');
    if (!container) return;

    if (transactions.length === 0) {
      container.innerHTML = '<tr><td colspan="5" style="text-align:center; color: var(--text-muted); padding: 2rem;">No transactions yet</td></tr>';
      return;
    }

    container.innerHTML = transactions.map(function(tx, i) {
      var dateStr = 'N/A';
      if (tx.timestamp) {
        var d = tx.timestamp.toDate();
        dateStr = d.toLocaleDateString() + ' ' + d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      }
      return '' +
        '<tr class="table-row-animate" style="animation-delay: ' + (i * 0.03) + 's">' +
          '<td>' + (tx.fromEmail || tx.fromUser) + '</td>' +
          '<td>' + (tx.toEmail || tx.toUser) + '</td>' +
          '<td class="text-accent">' + formatCurrency(tx.amount) + '</td>' +
          '<td>' + dateStr + '</td>' +
        '</tr>';
    }).join('');
  }

})();
