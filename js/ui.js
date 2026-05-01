// ====================================
// UI Utilities — Toasts, Loader, Helpers
// ====================================
// No imports needed — this uses plain JS and is loaded via <script> tag.

/**
 * Show a toast notification
 * @param {string} message 
 * @param {'info'|'success'|'error'} type 
 */
window.showToast = function(message, type = 'info') {
  const container = document.getElementById('toast-container');
  if (!container) return;

  const toast = document.createElement('div');
  toast.className = `toast ${type}`;

  let icon = 'fa-info-circle';
  if (type === 'success') icon = 'fa-check-circle';
  if (type === 'error') icon = 'fa-exclamation-circle';

  toast.innerHTML = `
    <i class="fa-solid ${icon}"></i>
    <span>${message}</span>
  `;

  container.appendChild(toast);

  // Trigger reflow so animation plays
  toast.offsetHeight;

  setTimeout(() => {
    toast.classList.add('hide');
    setTimeout(() => {
      if (container.contains(toast)) {
        container.removeChild(toast);
      }
    }, 400);
  }, 3500);
};

/**
 * Show the global loader overlay
 */
window.showLoader = function() {
  const loader = document.getElementById('global-loader');
  if (loader) loader.classList.add('active');
};

/**
 * Hide the global loader overlay
 */
window.hideLoader = function() {
  const loader = document.getElementById('global-loader');
  if (loader) loader.classList.remove('active');
};

/**
 * Validate email format
 * @param {string} email 
 * @returns {boolean}
 */
window.validateEmail = function(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email).toLowerCase());
};

/**
 * Format currency
 * @param {number} amount 
 * @returns {string}
 */
window.formatCurrency = function(amount) {
  return '$' + parseFloat(amount).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
};

/**
 * Animate a number counter
 * @param {HTMLElement} element 
 * @param {number} target 
 * @param {number} duration ms
 * @param {boolean} isCurrency 
 */
window.animateCounter = function(element, target, duration = 800, isCurrency = true) {
  const start = parseFloat(element.dataset.currentValue || '0');
  const startTime = performance.now();

  const update = (currentTime) => {
    const elapsed = currentTime - startTime;
    const progress = Math.min(elapsed / duration, 1);
    // Ease out cubic
    const eased = 1 - Math.pow(1 - progress, 3);
    const current = start + (target - start) * eased;

    element.textContent = isCurrency ? formatCurrency(current) : Math.round(current).toString();

    if (progress < 1) {
      requestAnimationFrame(update);
    } else {
      element.dataset.currentValue = target;
      element.textContent = isCurrency ? formatCurrency(target) : Math.round(target).toString();
    }
  };

  requestAnimationFrame(update);
};
