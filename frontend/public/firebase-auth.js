import { initializeApp } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js";
import {
  browserLocalPersistence,
  createUserWithEmailAndPassword,
  getAuth,
  onAuthStateChanged,
  reload,
  sendPasswordResetEmail,
  setPersistence,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js";

let auth;

function authError(error) {
  const messages = {
    "auth/invalid-email": "Enter a valid email address.",
    "auth/email-already-in-use": "An account already exists for this email. Sign in instead.",
    "auth/weak-password": "Choose a stronger password (at least 8 characters).",
    "auth/invalid-credential": "Email or password is incorrect.",
    "auth/wrong-password": "Email or password is incorrect.",
    "auth/user-not-found": "Email or password is incorrect.",
    "auth/user-disabled": "This account is disabled. Contact support.",
    "auth/too-many-requests": "Too many attempts. Wait a while before trying again.",
    "auth/network-request-failed": "Network error. Check your connection and try again.",
    "auth/operation-not-allowed": "Email/password sign-in is not enabled for this Firebase project.",
    "auth/invalid-action-code": "This verification or reset link has expired or was already used.",
    "auth/expired-action-code": "This verification or reset link has expired. Request a new one.",
    "auth/requires-recent-login": "Sign in again before changing account details.",
  };
  if (error?.code === "auth/invalid-email") return new Error(messages[error.code]);
  return new Error(messages[error?.code] || "Authentication failed. Please try again.");
}

async function syncProfile(user) {
  const token = await user.getIdToken();
  const response = await fetch("/api/profile", {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });
  if (!response.ok) {
    throw new Error(response.status === 401 || response.status === 403 || response.status === 503
      ? "Your verified account could not be synchronized with the account service. Please try again."
      : "Could not load your account profile. Please try again.");
  }
  return response.json();
}

function announceAuthState(user, state = {}) {
  window.dispatchEvent(new CustomEvent("darshanease-auth-state", {
    detail: { user, ...state },
  }));
}

async function syncProfileForUser(user) {
  try {
    await syncProfile(user);
  } catch (error) {
    if (auth.currentUser?.uid !== user.uid) return;
    console.error("Could not synchronize the authenticated profile:", error);
    announceAuthState(user, { profileError: error });
  }
}

const ready = (async () => {
  let response;
  try {
    response = await fetch("/api/firebase-config", { cache: "no-store" });
  } catch {
    throw new Error("Network error while loading authentication. Check your connection and try again.");
  }
  if (!response.ok) {
    throw new Error(response.status === 503
      ? "Firebase is not configured on this server yet."
      : "Could not load Firebase configuration.");
  }
  const app = initializeApp(await response.json());
  auth = getAuth(app);
  auth.languageCode = "en";
  await setPersistence(auth, browserLocalPersistence);
  onAuthStateChanged(auth, async (currentUser) => {
    if (!currentUser) {
      announceAuthState(null);
      return;
    }
    try {
      await reload(currentUser);
      await currentUser.getIdToken(true);
      if (auth.currentUser?.uid !== currentUser.uid) return;
      announceAuthState(currentUser);
      void syncProfileForUser(currentUser);
    } catch (error) {
      if (auth.currentUser?.uid !== currentUser.uid) return;
      console.error("Could not refresh or sync the authenticated profile:", error);
      announceAuthState(currentUser, { profileError: error });
    }
  });
})();

ready.catch((error) => console.error("Firebase Authentication initialization failed:", error));

async function register(name, email, password) {
  await ready;
  try {
    if (auth.currentUser) await signOut(auth);
    const credential = await createUserWithEmailAndPassword(auth, email, password);
    await updateProfile(credential.user, { displayName: name });
    await credential.user.getIdToken(true);
    return credential.user;
  } catch (error) {
    throw error?.code ? authError(error) : error;
  }
}

async function login(email, password) {
  await ready;
  try {
    if (auth.currentUser) await signOut(auth);
    const credential = await signInWithEmailAndPassword(auth, email, password);
    return credential.user;
  } catch (error) {
    throw error?.code ? authError(error) : error;
  }
}

async function resetPassword(email) {
  await ready;
  try {
    await sendPasswordResetEmail(auth, email);
  } catch (error) {
    throw error?.code ? authError(error) : error;
  }
}

async function getIdToken() {
  await ready;
  if (!auth.currentUser) throw new Error("Sign in to continue.");
  return auth.currentUser.getIdToken();
}

async function logout() {
  await ready;
  await signOut(auth);
}

window.DarshanAuth = {
  ready,
  register,
  login,
  resetPassword,
  getIdToken,
  logout,
};
