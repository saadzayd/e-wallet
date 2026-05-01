// ====================================
// Authentication System (Compat SDK)
// ====================================

(function () {
  'use strict';

  const auth = window.auth;
  const db = window.db;

  // ✅ Flag لمنع onAuthStateChanged من التدخل أثناء التسجيل
  let isRegistering = false;

  const loginForm = document.getElementById('login-form');
  const registerForm = document.getElementById('register-form');
  const logoutBtn = document.getElementById('logout-btn');

  // ---- Handle Registration ----
  if (registerForm) {
    registerForm.addEventListener('submit', async function (e) {
      e.preventDefault();
      const name = document.getElementById('name').value.trim();
      const email = document.getElementById('email').value.trim();
      const password = document.getElementById('password').value;

      if (!name || name.length < 3) {
        showToast('Name must be at least 3 characters', 'error');
        return;
      }
      if (!validateEmail(email)) {
        showToast('Please enter a valid email address', 'error');
        return;
      }
      if (password.length < 6) {
        showToast('Password must be at least 6 characters', 'error');
        return;
      }

      showLoader();

      // ✅ ارفع الـ flag قبل إنشاء الحساب
      isRegistering = true;

      try {
        const userCredential = await auth.createUserWithEmailAndPassword(email, password);
        const user = userCredential.user;

        // ✅ الآن اكتب في Firestore بأمان
        await db.collection("users").doc(user.uid).set({
          id: user.uid,
          name: name,
          email: email.toLowerCase(),
          balance: 1000,
          role: 'user',
          createdAt: firebase.firestore.FieldValue.serverTimestamp()
        });

        console.log("USER SAVED TO FIRESTORE ✅");

        hideLoader();
        showToast('Account created successfully! 🎉', 'success');

        // ✅ الآن انقل المستخدم بعد اكتمال الكتابة
        setTimeout(function () {
          isRegistering = false;
          window.location.href = 'dashboard.html';
        }, 1200);

      } catch (error) {
        isRegistering = false; // ✅ أعد تعيين الـ flag عند الخطأ
        console.error('Registration error:', error);
        hideLoader();
        let msg = error.message;
        if (error.code === 'auth/email-already-in-use') msg = 'This email is already registered';
        else if (error.code === 'auth/weak-password') msg = 'Password is too weak';
        else msg = msg.replace('Firebase: ', '');
        showToast(msg, 'error');
      }
    });
  }

  // ---- Handle Login ---- (بدون تغيير)
  if (loginForm) {
    loginForm.addEventListener('submit', async function (e) {
      e.preventDefault();
      const email = document.getElementById('email').value.trim();
      const password = document.getElementById('password').value;

      if (!validateEmail(email)) {
        showToast('Please enter a valid email', 'error');
        return;
      }

      showLoader();
      try {
        await auth.signInWithEmailAndPassword(email, password);
        showToast('Welcome back! 🚀', 'success');
        setTimeout(function () {
          window.location.href = 'dashboard.html';
        }, 800);
      } catch (error) {
        console.error('Login error:', error);
        hideLoader();
        let msg = error.message;
        if (error.code === 'auth/invalid-credential') msg = 'Invalid email or password';
        else if (error.code === 'auth/user-not-found') msg = 'No account found with this email';
        else if (error.code === 'auth/wrong-password') msg = 'Incorrect password';
        else msg = msg.replace('Firebase: ', '');
        showToast(msg, 'error');
      }
    });
  }

  // ---- Handle Logout ---- (بدون تغيير)
  if (logoutBtn) {
    logoutBtn.addEventListener('click', async function () {
      try {
        await auth.signOut();
        showToast('Signed out successfully', 'success');
        setTimeout(function () {
          window.location.href = 'login.html';
        }, 500);
      } catch (error) {
        console.error('Logout error:', error);
        showToast('Error signing out', 'error');
      }
    });
  }

  // ---- Session Persistence & Route Guard ----
  auth.onAuthStateChanged(async function (user) {
    // ✅ لا تتدخل أثناء عملية التسجيل
    if (isRegistering) return;

    const currentPage = window.location.pathname.split('/').pop() || 'index.html';
    const isAuthPage = currentPage === 'login.html' || currentPage === 'register.html';
    const isPublicPage = currentPage === 'index.html' || currentPage === '';

    if (user) {
      if (isAuthPage || isPublicPage) {
        window.location.href = 'dashboard.html';
        return;
      }

      try {
        const docSnap = await db.collection("users").doc(user.uid).get();
        if (docSnap.exists) {
          const userData = docSnap.data();
          window.dispatchEvent(new CustomEvent('user-loaded', {
            detail: { user: user, userData: userData }
          }));
        }
      } catch (err) {
        console.error("Error fetching user data:", err);
      }
    } else {
      if (!isAuthPage && !isPublicPage) {
        window.location.href = 'login.html';
      }
    }
  });

})();