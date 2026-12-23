import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { config as loadEnv } from "dotenv";
import { applicationDefault, getApps, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import {
  BookingStateError,
  SlotUnavailableError,
  cancelBooking,
  closeBookingStore,
  connectBookingStore,
  createBooking,
  getBooking,
  listBookings,
  listSlots,
  seedSlots,
  syncProfile,
  verifyBooking,
} from "./booking-store.mjs";

const here = fileURLToPath(new URL(".", import.meta.url));
loadEnv({ path: resolve(here, ".env") });
const publicRoot = resolve(here, "..", "frontend", "dist");
const dataPath = resolve(here, "data", "temples.json");
const seedPath = resolve(here, "data", "slot-seed.json");
const port = Number(process.env.PORT || 4174);
const host = process.env.HOST || "127.0.0.1";
const templeIds = [
  ["tirumala", "Sri Venkateswara Temple"],
  ["tiruchanur", "Sri Padmavathi Ammavari Temple"],
  ["govindaraja", "Sri Govindaraja Swamy Temple"],
  ["kapileswara", "Sri Kapileswara Swamy Temple"],
  ["kodandarama", "Sri Kodandarama Swamy Temple"],
  ["srikalahasti", "Sri Kalahasteeswara Temple"],
  ["kanipakam", "Sri Kanipakam Vinayaka Temple"],
  ["nagalapuram", "Sri Vedanarayanaswami Temple"],
  ["appalayagunta", "Sri Prasanna Venkateswara Swamy Temple"],
];
let firebaseAdminAuth;
const rateLimits = new Map();
function rateLimit(req, res, limit, windowMs) {
  const now = Date.now();
  const key = `${req.socket.remoteAddress || "unknown"}:${req.method}:${req.url?.split("?")[0] || "/"}`;
  if (rateLimits.size > 10_000) {
    for (const [entry, value] of rateLimits) {
      if (value.resetAt <= now) rateLimits.delete(entry);
    }
  }
  const current = rateLimits.get(key);
  if (!current || current.resetAt <= now) {
    rateLimits.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (current.count >= limit) {
    res.setHeader("Retry-After", String(Math.ceil((current.resetAt - now) / 1000)));
    json(res, 429, { error: "Too many requests. Please wait and try again." });
    return false;
  }
  current.count += 1;
  return true;
}

async function getFirebaseAdminAuth() {
  if (firebaseAdminAuth) return firebaseAdminAuth;
  const projectId = process.env.FIREBASE_PROJECT_ID;
  if (!projectId) throw new Error("FIREBASE_PROJECT_ID is not configured.");
  const app = getApps().find((candidate) => candidate.name === "darshanease-auth") ||
    initializeApp({
      credential: applicationDefault(),
      projectId,
    }, "darshanease-auth");
  firebaseAdminAuth = getAuth(app);
  return firebaseAdminAuth;
}

async function requireFirebaseUser(req, res) {
  const match = /^Bearer\s+([^\s]+)$/i.exec(String(req.headers.authorization || ""));
  if (!match) {
    json(res, 401, { error: "Sign in is required." });
    return null;
  }
  try {
    // Revocation lookups require Google credentials; local development still verifies the signed token.
    const checkRevoked = process.env.NODE_ENV !== "development";
    const identity = await (await getFirebaseAdminAuth()).verifyIdToken(match[1], checkRevoked);
    if (!identity.email) {
      json(res, 403, { error: "A Firebase email account is required." });
      return null;
    }
    return identity;
  } catch (error) {
    if (error?.code === "auth/id-token-expired" || error?.code === "auth/id-token-revoked" ||
        error?.code === "auth/invalid-id-token" || error?.code === "auth/user-disabled") {
      json(res, 401, { error: "Your session is invalid or expired. Sign in again." });
      return null;
    }
    console.error("Firebase token verification is unavailable:", error?.message || error);
    json(res, 503, { error: "Authentication service is temporarily unavailable." });
    return null;
  }
}

const json = (res, status, value) => {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
  });
  res.end(JSON.stringify(value));
};

async function loadCatalog() {
  return JSON.parse(await readFile(dataPath, "utf8"));
}

const darshanCategories = new Set([
  "General Darshan",
  "Special Entry Darshan",
  "VIP Darshan",
]);
const fallbackSevas = {
  kapileswara: ["Archana Experience", "Special Darshan Experience"],
  srikalahasti: ["Archana Experience", "Special Darshan Experience"],
  kanipakam: ["Archana Experience", "Special Darshan Experience"],
};

function sevaOptions(temple) {
  const known = (temple.activities || []).map((activity) => activity.name);
  return known.length ? known : (fallbackSevas[temple.id] || []);
}

async function readJsonBody(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 8_192) throw new Error("Request body exceeds 8 KB.");
    chunks.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch (error) {
    if (error instanceof SyntaxError) throw new Error("Request body must be valid JSON.");
    throw error;
  }
}

async function serveFile(req, res, pathname) {
  let decoded;
  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    json(res, 400, { error: "Malformed URL path." });
    return;
  }
  const requested = decoded === "/" ? "/index.html" : decoded;
  const file = resolve(publicRoot, `.${requested}`);
  if (!file.startsWith(`${publicRoot}${sep}`) && file !== publicRoot) {
    json(res, 403, { error: "Forbidden path." });
    return;
  }
  try {
    const content = await readFile(file);
    const types = {
      ".css": "text/css; charset=utf-8",
      ".html": "text/html; charset=utf-8",
      ".js": "text/javascript; charset=utf-8",
      ".json": "application/json; charset=utf-8",
      ".jpg": "image/jpeg",
      ".jpeg": "image/jpeg",
      ".mp3": "audio/mpeg",
      ".mp4": "video/mp4",
      ".png": "image/png",
      ".svg": "image/svg+xml",
    };
    res.writeHead(200, {
      "Content-Type": types[extname(file).toLowerCase()] || "application/octet-stream",
      "X-Content-Type-Options": "nosniff",
    });
    if (req.method === "HEAD") res.end();
    else res.end(content);
  } catch {
    json(res, 404, { error: "File not found." });
  }
}

const server = createServer((req, res) => {
  handleRequest(req, res).catch((error) => {
    console.error("Request failed:", error);
    if (res.headersSent) {
      res.destroy();
      return;
    }
    json(res, error?.name === "MongooseServerSelectionError" ? 503 : 500, {
      error: "The request could not be completed. Please try again.",
    });
  });
});

async function handleRequest(req, res) {
  const url = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
  if (req.method === "GET" && url.pathname === "/api/firebase-config") {
    const { FIREBASE_API_KEY, FIREBASE_AUTH_DOMAIN, FIREBASE_PROJECT_ID, FIREBASE_APP_ID } = process.env;
    if (!FIREBASE_API_KEY || !FIREBASE_AUTH_DOMAIN || !FIREBASE_PROJECT_ID || !FIREBASE_APP_ID) {
      json(res, 503, { error: "Firebase Email/Password Authentication is not configured." });
      return;
    }
    json(res, 200, {
      apiKey: FIREBASE_API_KEY,
      authDomain: FIREBASE_AUTH_DOMAIN,
      projectId: FIREBASE_PROJECT_ID,
      appId: FIREBASE_APP_ID,
    });
    return;
  }

  if (req.method === "GET" && url.pathname === "/api/temples") {
    try {
      json(res, 200, await loadCatalog());
    } catch (error) {
      console.error("Could not read temple catalog:", error);
      json(res, 500, { error: "Temple catalog could not be loaded." });
    }
    return;
  }

  if (req.method === "GET" && url.pathname === "/api/profile") {
    if (!rateLimit(req, res, 60, 60_000)) return;
    const identity = await requireFirebaseUser(req, res);
    if (!identity) return;
    const profile = await syncProfile(identity);
    json(res, 200, { profile });
    return;
  }

  if (req.method === "GET" && url.pathname === "/api/slots") {
    const templeId = url.searchParams.get("templeId");
    if (!templeId || !templeIds.some(([id]) => id === templeId)) {
      json(res, 400, { error: "A valid templeId is required." });
      return;
    }
    const slots = await listSlots(templeId);
    json(res, 200, {
      scope: "DarshanEase seat counts only; not official temple inventory",
      availability: "Seats shown are tracked by DarshanEase; official temple availability is not connected.",
      slots,
    });
    return;
  }

  if (req.method === "GET" && url.pathname === "/api/bookings") {
    if (!rateLimit(req, res, 60, 60_000)) return;
    const identity = await requireFirebaseUser(req, res);
    if (!identity) return;
    json(res, 200, { bookings: await listBookings(identity.uid) });
    return;
  }

  if (req.method === "GET" && url.pathname.startsWith("/api/tickets/") && url.pathname.endsWith("/verify")) {
    const reference = url.pathname.split("/")[3];
    json(res, 200, await verifyBooking(reference));
    return;
  }

  if (req.method === "POST" &&
      url.pathname === "/api/bookings") {
    if (!rateLimit(req, res, 20, 60_000)) return;
    const identity = await requireFirebaseUser(req, res);
    if (!identity) return;
    if (!String(req.headers["content-type"] || "").toLowerCase().startsWith("application/json")) {
      json(res, 415, { error: "Booking requests must use application/json." });
      return;
    }
    if (req.headers.origin && req.headers.origin !== `http://${req.headers.host}`) {
      json(res, 403, { error: "Cross-origin booking requests are not allowed." });
      return;
    }
    let payload;
    try {
      const chunks = [];
      let size = 0;
      for await (const chunk of req) {
        size += chunk.length;
        if (size > 8_192) throw new Error("Request body exceeds 8 KB.");
        chunks.push(chunk);
      }
      payload = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    } catch (error) {
      json(res, 400, { error: error instanceof SyntaxError ? "Request body must be valid JSON." : error.message });
      return;
    }
    const { slotId, quantity, requestKey } = payload || {};
    if (typeof slotId !== "string" || !Number.isInteger(quantity) || quantity < 1 || quantity > 6 ||
        typeof requestKey !== "string" || !/^[\w-]{16,80}$/.test(requestKey)) {
      json(res, 400, { error: "Check the selected slot, devotee details, quantity, and request key." });
      return;
    }
    const { templeId, kind, category, itemName, date, devotees } = payload;
    if (typeof templeId !== "string" || !["DARSHAN", "SEVA"].includes(kind) ||
        typeof itemName !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date || "") ||
        !Array.isArray(devotees) || devotees.length !== quantity ||
        devotees.some((person) => !person || typeof person.name !== "string" ||
          !person.name.trim() || person.name.trim().length > 100 ||
          !Number.isInteger(person.age) || person.age < 0 || person.age > 120)) {
      json(res, 400, { error: "Enter a valid darshan type, date, quantity, and name and age for each devotee." });
      return;
    }
    const catalog = await loadCatalog();
    const temple = catalog.temples.find((item) => item.id === templeId);
    if (!temple) {
      json(res, 400, { error: "Select a valid temple." });
      return;
    }
    let unitPrice;
    if (kind === "DARSHAN") {
      if (!darshanCategories.has(category) || itemName !== category) {
        json(res, 400, { error: "Select a valid darshan type." });
        return;
      }
      unitPrice = 0;
    } else {
      if (!sevaOptions(temple).includes(itemName)) {
        json(res, 400, { error: "Select a listed seva for this temple." });
        return;
      }
      unitPrice = 0;
    }
    try {
      const result = await createBooking({
        slotId,
        templeId,
        templeName: temple.name,
        kind,
        category,
        itemName,
        date,
        quantity,
        devotees: devotees.map((person) => ({ name: person.name.trim(), age: person.age })),
        requestKey,
        userId: identity.uid,
        unitPrice,
      });
      json(res, result.reused ? 200 : 201, {
        booking: result.booking,
        reused: result.reused,
        notice: "This confirms a DarshanEase booking only. It is not a temple-issued ticket, does not confirm official temple inventory, and no payment was collected.",
      });
    } catch (error) {
      if (error instanceof SlotUnavailableError) {
        json(res, 409, { error: error.message });
        return;
      }
      console.error("MongoDB booking transaction failed:", error);
      json(res, 503, { error: "The booking could not be confirmed because the booking service is unavailable. Please try again." });
    }
    return;
  }

  const cancelRoute = /^\/api\/bookings\/([^/]+)\/cancel$/.exec(url.pathname);
  if (req.method === "POST" && cancelRoute) {
    if (!rateLimit(req, res, 30, 60_000)) return;
    const identity = await requireFirebaseUser(req, res);
    if (!identity) return;
    try {
      const booking = await cancelBooking(decodeURIComponent(cancelRoute[1]), identity.uid);
      if (!booking) {
        json(res, 404, { error: "Booking not found." });
        return;
      }
      json(res, 200, {
        booking,
        notice: "The DarshanEase booking was cancelled and its seat count updated. This does not cancel any separate official temple booking.",
      });
    } catch (error) {
      if (error instanceof BookingStateError) {
        json(res, 409, { error: error.message });
        return;
      }
      console.error("MongoDB booking cancellation failed:", error);
      json(res, 503, { error: "The booking could not be cancelled because the booking service is unavailable. Please try again." });
    }
    return;
  }

  const bookingReference = /^\/api\/bookings\/([^/]+)$/.exec(url.pathname);
  if (req.method === "GET" && bookingReference) {
    const identity = await requireFirebaseUser(req, res);
    if (!identity) return;
    const booking = await getBooking(decodeURIComponent(bookingReference[1]), identity.uid);
    if (!booking) {
      json(res, 404, { error: "Booking not found." });
      return;
    }
    json(res, 200, { booking });
    return;
  }

  if ((req.method === "GET" || req.method === "HEAD") && !url.pathname.startsWith("/api/")) {
    await serveFile(req, res, url.pathname);
    return;
  }
  json(res, 405, { error: "Method not allowed." });
}

try {
  await connectBookingStore(process.env.MONGODB_URI || process.env.DATABASE_URL);
  const seed = JSON.parse(await readFile(seedPath, "utf8"));
  await seedSlots(seed, templeIds.map(([id]) => id));
} catch (error) {
  console.error("Could not connect to MongoDB or seed DarshanEase slots:", error);
  await closeBookingStore();
  process.exitCode = 1;
  throw error;
}

server.listen(port, host, () => {
  console.log(`DarshanEase listening at http://${host}:${port}`);
  console.log("DarshanEase booking seats are available; official temple inventory is not connected.");
});
