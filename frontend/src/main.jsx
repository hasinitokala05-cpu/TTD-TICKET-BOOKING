import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import "./styles.css";

const AUTH_PAGES = new Set(["login", "register", "reset-password"]);
const DARSHAN_CATEGORIES = [
  { name: "General Darshan", description: "A DarshanEase booking option for this temple." },
  { name: "Special Entry Darshan", description: "A DarshanEase booking option for this temple." },
  { name: "VIP Darshan", description: "A DarshanEase booking option for this temple." },
];
const FALLBACK_SEVAS = {
  kapileswara: ["Archana Experience", "Special Darshan Experience"],
  srikalahasti: ["Archana Experience", "Special Darshan Experience"],
  kanipakam: ["Archana Experience", "Special Darshan Experience"],
};
const GALLERIES = {
  tirumala: ["/images/sri-venkateswara-tirumala.jpg", "/images/tirumala-view.jpg", "/images/tirumala-entrance.jpg"],
  tiruchanur: ["/images/padmavathi-tiruchanur.jpg", "/images/tirumala-view.jpg"],
  govindaraja: ["/images/govindaraja-gopuram.jpg", "/images/govindaraja-side.jpg", "/images/govindaraja-tirupati.jpg"],
  kapileswara: ["/images/kapileswara-tirupati.jpg", "/images/tirumala-view.jpg"],
  kodandarama: ["/images/kodandarama-tirupati.jpg", "/images/tirumala-view.jpg"],
  srikalahasti: ["/images/srikalahasteeswara.jpg", "/images/tirumala-view.jpg"],
  kanipakam: ["/images/kanipakam-vinayaka.jpg", "/images/tirumala-view.jpg"],
  nagalapuram: ["/images/vedanarayana-nagalapuram.jpg", "/images/tirumala-view.jpg"],
  appalayagunta: ["/images/prasanna-venkateswara-appalayagunta.jpg", "/images/tirumala-view.jpg"],
};
const hasValue = (value) => value != null && String(value).trim() &&
  !/(not verified|not specified|not stated|requires confirmation|confirm|not established|not listed|consult|check|do not|not confirmed)/i.test(String(value));
const initialBooking = () => ({
  templeId: "",
  templeName: "",
  kind: "DARSHAN",
  category: "",
  itemName: "",
  quantity: 1,
  date: "",
  slotId: "",
  devotees: [{ name: "", age: "" }],
  requestKey: "",
});

async function requestJson(url, options = {}, authenticated = false) {
  const headers = { ...(options.headers || {}) };
  if (authenticated) {
    if (!window.DarshanAuth) throw new Error("Authentication is still loading. Try again shortly.");
    headers.Authorization = `Bearer ${await window.DarshanAuth.getIdToken()}`;
  }
  const response = await fetch(url, { ...options, headers, cache: options.cache || "no-store" });
  let result;
  try {
    result = await response.json();
  } catch {
    throw new Error(`The server returned an invalid response (${response.status}).`);
  }
  if (!response.ok) throw new Error(result.error || `Request failed (${response.status}).`);
  return result;
}

function Intro({ onDone }) {
  const chantRef = useRef(null);
  const audioStarted = useRef(false);

  useEffect(() => {
    const audio = chantRef.current;
    const startChant = () => {
      if (!audio || audioStarted.current) return;
      audio.volume = .65;
      audio.play().then(() => {
        audioStarted.current = true;
      }).catch((error) => {
        if (error.name !== "NotAllowedError") console.error("Devotional chant playback failed:", error);
      });
    };
    const timer = window.setTimeout(onDone, 25000);
    startChant();
    window.addEventListener("pointerdown", startChant);
    window.addEventListener("keydown", startChant);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("pointerdown", startChant);
      window.removeEventListener("keydown", startChant);
    };
  }, [onDone]);

  return (
    <div className="intro-screen">
      <video autoPlay muted playsInline preload="auto" onEnded={onDone} onError={onDone}>
        <source src="/Opening_doors_and_deity_appearance.mp4" type="video/mp4" />
      </video>
      <audio ref={chantRef} src="/audio/darshan-chant-original.mp3" preload="auto" loop />
      <p className="intro-slogan">Om Namo Venkatesaya</p>
    </div>
  );
}

function AuthScreen({
  page, auth, authError, authNotice, busy, onLogin, onRegister, onReset,
  onNavigate, onLogout,
}) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const heading = {
    login: "Welcome to DarshanEase",
    register: "Create your account",
    "reset-password": "Reset password",
  }[page];

  function submit(event) {
    event.preventDefault();
    if (page === "login") void onLogin(email, password);
    if (page === "register") void onRegister(name, email, password);
    if (page === "reset-password") void onReset(email);
  }

  return (
    <main className="login-screen">
      <section className="login-box" aria-labelledby="auth-heading">
        <h1 id="auth-heading">{heading}</h1>
        {auth.user && (
          <div className="auth-session-notice">
            <p>A session is already active for {auth.user.email || "this account"}.</p>
            <button type="button" className="o" onClick={onLogout} disabled={busy}>Sign out of this session</button>
          </div>
        )}
        <form onSubmit={submit}>
          {page === "reset-password" && <p>Enter your account email and we’ll request a password-reset link.</p>}
          {page === "register" && (
            <>
              <label htmlFor="auth-name">Full name</label>
              <input id="auth-name" autoComplete="name" maxLength="80" value={name} onChange={(event) => setName(event.target.value)} required />
            </>
          )}
          <label htmlFor="auth-email">Email address</label>
          <input id="auth-email" type="email" autoComplete="email" maxLength="254" placeholder="you@example.com" value={email} onChange={(event) => setEmail(event.target.value)} required />
          {(page === "login" || page === "register") && (
            <>
              <label htmlFor="auth-password">Password</label>
              <input
                id="auth-password"
                type="password"
                autoComplete={page === "register" ? "new-password" : "current-password"}
                minLength={page === "register" ? 8 : undefined}
                maxLength="128"
                placeholder={page === "register" ? "At least 8 characters" : "Password"}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
              />
            </>
          )}
          <p className="auth-error" role="alert">{authError}</p>
          {authNotice && <p className="auth-notice" role="status">{authNotice}</p>}
          <button type="submit" disabled={busy}>
            {busy ? "Please wait…" : page === "login" ? "Sign in" : page === "register" ? "Create account" : "Send reset email"}
          </button>
          {page === "login" && (
            <>
              <p><button type="button" className="o" onClick={() => onNavigate("register")}>Create an account</button></p>
              <button type="button" className="o" onClick={() => onNavigate("reset-password")}>Forgot password?</button>
            </>
          )}
          {page === "register" && <p>Already registered? <button type="button" className="o" onClick={() => onNavigate("login")}>Sign in</button></p>}
          {page === "reset-password" && <p><button type="button" className="o" onClick={() => onNavigate("login")}>Back to sign in</button></p>}
        </form>
      </section>
    </main>
  );
}

function Header({ page, onNavigate, onLogout, user }) {
  const links = [
    ["home", "Temples"],
    ["explore", "Explore"],
    ["mine", "My Bookings"],
    ["profile", "Profile"],
  ];
  return (
    <header>
      <b>DarshanEase</b>
      <span className="muted header-user">{user?.displayName || user?.email}</span>
      {links.map(([route, label]) => (
        <button key={route} type="button" className={`o ${page === route ? "active-nav" : ""}`} onClick={() => onNavigate(route)}>
          {label}
        </button>
      ))}
      <button type="button" onClick={onLogout}>Sign out</button>
    </header>
  );
}

function TempleImage({ item, src = item.image, className = "" }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [src]);
  return failed || !src
    ? <div className={`temple-placeholder ${className}`}>{item.name}</div>
    : <img className={className} src={src} alt={item.name} loading="lazy" onError={() => setFailed(true)} />;
}

function App() {
  const [page, setPage] = useState("login");
  const [auth, setAuth] = useState({ ready: false, user: null });
  const [introVisible, setIntroVisible] = useState(true);
  const [authError, setAuthError] = useState("");
  const [authNotice, setAuthNotice] = useState("");
  const [authWarning, setAuthWarning] = useState("");
  const [authBusy, setAuthBusy] = useState(false);
  const [catalog, setCatalog] = useState(null);
  const [catalogError, setCatalogError] = useState("");
  const [selectedTempleId, setSelectedTempleId] = useState("");
  const [slots, setSlots] = useState([]);
  const [slotError, setSlotError] = useState("");
  const [booking, setBooking] = useState(initialBooking);
  const [bookingError, setBookingError] = useState("");
  const [bookingBusy, setBookingBusy] = useState(false);
  const [demoPaymentMethod, setDemoPaymentMethod] = useState("upi");
  const [paymentQrError, setPaymentQrError] = useState("");
  const [currentBooking, setCurrentBooking] = useState(null);
  const [bookings, setBookings] = useState([]);
  const [bookingsError, setBookingsError] = useState("");
  const qrRef = useRef(null);
  const demoPaymentQrRef = useRef(null);
  const introDone = useCallback(() => setIntroVisible(false), []);

  const selectedTemple = catalog?.temples.find((item) => item.id === selectedTempleId) || null;
  const availableDates = useMemo(
    () => [...new Set(slots.filter((slot) => slot.remaining > 0).map((slot) => slot.date))],
    [slots],
  );
  const dateSlots = useMemo(
    () => slots.filter((slot) => slot.date === booking.date && slot.remaining > 0),
    [slots, booking.date],
  );
  const selectedSlot = slots.find((slot) => slot.id === booking.slotId) || null;
  const sevas = useMemo(() => {
    if (!selectedTemple) return [];
    if (selectedTemple.activities?.length) return selectedTemple.activities;
    return (FALLBACK_SEVAS[selectedTemple.id] || []).map((name) => ({
      name,
      description: "A DarshanEase-created booking option for this internal experience.",
      days: "Available on listed DarshanEase dates",
      timing: "Choose an available time slot",
    }));
  }, [selectedTemple]);

  useEffect(() => {
    const handleAuthState = (event) => {
      const state = event.detail || {};
      setAuth({
        ready: true,
        user: state.user || null,
        profileError: state.profileError || null,
      });
    };
    window.addEventListener("darshanease-auth-state", handleAuthState);
    return () => window.removeEventListener("darshanease-auth-state", handleAuthState);
  }, []);

  useEffect(() => {
    let active = true;
    requestJson("/api/temples")
      .then((result) => {
        if (!Array.isArray(result.temples) || result.temples.length !== 9) {
          throw new Error("Temple catalog is incomplete.");
        }
        if (active) setCatalog(result);
      })
      .catch((error) => {
        console.error("Temple catalog failed to load:", error);
        if (active) setCatalogError(error.message || "Temple information could not be loaded.");
      });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (introVisible || !auth.ready) return;
    if (!auth.user) {
      setAuthWarning("");
      setPage("login");
      return;
    }
    if (auth.profileError) {
      setAuthWarning("You are signed in, but the account profile service is unavailable. Some booking features may not work yet.");
    } else setAuthWarning("");
    setPage((current) => AUTH_PAGES.has(current) ? "home" : current);
  }, [auth, introVisible]);

  useEffect(() => {
    if (page !== "mine" || !auth.user) return undefined;
    let active = true;
    setBookingsError("");
    requestJson("/api/bookings", {}, true)
      .then((result) => { if (active) setBookings(result.bookings || []); })
      .catch((error) => { if (active) setBookingsError(error.message || "Could not load your bookings."); });
    return () => { active = false; };
  }, [page, auth.user]);

  useEffect(() => {
    if (page !== "digital-ticket" || !currentBooking || !qrRef.current || !window.QRCode ||
        currentBooking.status !== "CONFIRMED") return undefined;
    qrRef.current.replaceChildren();
    const verifyUrl = `${window.location.origin}/api/tickets/${encodeURIComponent(currentBooking.reference)}/verify`;
    new window.QRCode(qrRef.current, { text: verifyUrl, width: 140, height: 140 });
    return () => qrRef.current?.replaceChildren();
  }, [page, currentBooking]);

  useEffect(() => {
    if (page !== "booking-payment" || !demoPaymentQrRef.current) return undefined;
    const container = demoPaymentQrRef.current;
    container.replaceChildren();
    if (!window.QRCode) {
      setPaymentQrError("The demo QR could not be displayed because the QR generator is unavailable.");
      return () => container.replaceChildren();
    }
    setPaymentQrError("");
    new window.QRCode(container, {
      text: `DARSHANEASE DEMO CHECKOUT - ${demoPaymentMethod.toUpperCase()} - NO REAL PAYMENT`,
      width: 180,
      height: 180,
    });
    return () => container.replaceChildren();
  }, [page, demoPaymentMethod]);

  const navigate = useCallback((destination) => {
    let next = destination;
    if (!auth.user && !AUTH_PAGES.has(destination)) next = "login";
    else if (auth.user && AUTH_PAGES.has(destination)) next = "home";
    setAuthError("");
    setBookingError("");
    setPage(next);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [auth]);

  async function loadSlots(templeId) {
    setSlotError("");
    const result = await requestJson(`/api/slots?templeId=${encodeURIComponent(templeId)}`);
    setSlots(result.slots || []);
    return result.slots || [];
  }

  async function openTemple(templeId) {
    setSelectedTempleId(templeId);
    setSlotError("");
    try {
      await loadSlots(templeId);
    } catch (error) {
      setSlots([]);
      setSlotError(error.message || "Could not load time slots.");
    }
    navigate("details");
  }

  async function startBooking(kind, name) {
    if (!selectedTemple) return;
    try {
      let templeSlots = slots;
      if (!slots.length) templeSlots = await loadSlots(selectedTemple.id);
      const dates = [...new Set(templeSlots.filter((slot) => slot.remaining > 0).map((slot) => slot.date))];
      const date = dates[0] || "";
      const available = templeSlots.find((slot) => slot.date === date && slot.remaining > 0);
      setBooking({
        ...initialBooking(),
        templeId: selectedTemple.id,
        templeName: selectedTemple.name,
        kind,
        category: name,
        itemName: name,
        date,
        slotId: available?.id || "",
      });
      setBookingError("");
      navigate("book");
    } catch (error) {
      setSlotError(error.message || "Could not load time slots.");
    }
  }

  async function withAuthAction(action) {
    setAuthBusy(true);
    setAuthError("");
    setAuthNotice("");
    try {
      await action();
    } catch (error) {
      setAuthError(error.message || "Authentication failed. Please try again.");
    } finally {
      setAuthBusy(false);
    }
  }

  function login(email, password) {
    return withAuthAction(async () => {
      const signedIn = await window.DarshanAuth.login(email.trim(), password);
      setAuth((previous) => ({
        ...previous,
        ready: true,
        user: signedIn,
        profileError: null,
      }));
      setAuthWarning("");
      setPage("home");
    });
  }

  function register(name, email, password) {
    return withAuthAction(async () => {
      if (!name.trim() || name.trim().length > 80) throw new Error("Enter your name (up to 80 characters).");
      if (password.length < 8) throw new Error("Choose a password with at least 8 characters.");
      const created = await window.DarshanAuth.register(name.trim(), email.trim(), password);
      setAuth((previous) => ({
        ...previous,
        ready: true,
        user: created,
        profileError: null,
      }));
      setPage("home");
    });
  }

  function resetPassword(email) {
    return withAuthAction(async () => {
      if (!email.trim()) throw new Error("Enter your account email address.");
      await window.DarshanAuth.resetPassword(email.trim());
      setAuthNotice("If an account exists for that email, a password-reset link has been sent.");
    });
  }

  function logout() {
    return withAuthAction(async () => {
      await window.DarshanAuth.logout();
      setAuth({ ready: true, user: null });
      setPage("login");
    });
  }

  function updateDevotee(index, key, value) {
    setBooking((current) => ({
      ...current,
      devotees: current.devotees.map((person, personIndex) =>
        personIndex === index ? { ...person, [key]: value } : person),
    }));
  }

  function changeQuantity(quantity) {
    setBooking((current) => ({
      ...current,
      quantity,
      devotees: Array.from({ length: quantity }, (_, index) => current.devotees[index] || { name: "", age: "" }),
    }));
  }

  function reviewBooking(event) {
    event.preventDefault();
    if (!selectedSlot) {
      setBookingError("Choose an available date and time slot.");
      return;
    }
    if (booking.devotees.some((person) => {
      const age = Number(person.age);
      return !person.name.trim() || !Number.isInteger(age) || age < 0 || age > 120;
    })) {
      setBookingError("Enter a name and valid age for every devotee.");
      return;
    }
    setBookingError("");
    navigate("booking-summary");
  }

  async function createBooking() {
    setBookingBusy(true);
    setBookingError("");
    try {
      const requestKey = booking.requestKey || window.crypto.randomUUID();
      const result = await requestJson("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          slotId: booking.slotId,
          templeId: booking.templeId,
          kind: booking.kind,
          category: booking.category,
          itemName: booking.itemName,
          date: booking.date,
          quantity: booking.quantity,
          devotees: booking.devotees.map((person) => ({ name: person.name.trim(), age: Number(person.age) })),
          requestKey,
        }),
      }, true);
      setBooking((current) => ({ ...current, requestKey }));
      setCurrentBooking({
        ...result.booking,
        demoPayment: !result.reused,
        demoPaymentMethod: result.reused ? "" : demoPaymentMethod,
      });
      navigate("digital-ticket");
    } catch (error) {
      setBookingError(error.message || "Could not confirm the booking.");
    } finally {
      setBookingBusy(false);
    }
  }

  async function showBooking(reference) {
    try {
      const result = await requestJson(`/api/bookings/${encodeURIComponent(reference)}`, {}, true);
      setCurrentBooking(result.booking);
      navigate("digital-ticket");
    } catch (error) {
      setBookingsError(error.message || "Could not load this booking.");
    }
  }

  async function cancelBooking(reference) {
    if (!window.confirm("Cancel this DarshanEase booking?")) return;
    setBookingsError("");
    try {
      await requestJson(`/api/bookings/${encodeURIComponent(reference)}/cancel`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      }, true);
      const result = await requestJson("/api/bookings", {}, true);
      setBookings(result.bookings || []);
    } catch (error) {
      setBookingsError(error.message || "Could not cancel this booking.");
    }
  }

  function downloadTicketPdf() {
    if (!currentBooking) return;
    const JsPDF = window.jspdf?.jsPDF;
    if (!JsPDF) {
      window.print();
      return;
    }
    const pdf = new JsPDF();
    let y = 20;
    pdf.setTextColor(90, 20, 32);
    pdf.setFontSize(20);
    pdf.text("DarshanEase · Booking Confirmation", 18, y);
    y += 14;
    pdf.setFontSize(11);
    pdf.setTextColor(50, 42, 32);
    const lines = [
      `Reference: ${currentBooking.reference}`,
      `Temple: ${currentBooking.templeName}`,
      `Darshan / Seva: ${currentBooking.itemName}`,
      `Date: ${currentBooking.date}`,
      `Time: ${currentBooking.startTime} - ${currentBooking.endTime}`,
      ...(currentBooking.demoPayment
        ? [`Demo checkout: ${currentBooking.demoPaymentMethod === "upi" ? "UPI" : "Card"} · ₹0.00`]
        : []),
      "Devotees:",
      ...(currentBooking.devotees || []).map((person) => `${person.name}, age ${person.age}`),
    ];
    for (const line of lines) {
      const wrapped = pdf.splitTextToSize(line, 170);
      pdf.text(wrapped, 18, y);
      y += wrapped.length * 6 + 2;
    }
    const qr = qrRef.current?.querySelector("canvas");
    if (qr) pdf.addImage(qr.toDataURL("image/png"), "PNG", 18, y + 4, 42, 42);
    pdf.save(`${currentBooking.reference}.pdf`);
  }

  function renderHome() {
    if (catalogError) return <div className="catalog-alert" role="alert"><strong>Temple information could not be loaded.</strong><br />{catalogError}</div>;
    if (!catalog) return <p>Loading temple information…</p>;
    return (
      <>
        <div className="catalog-title">
          <div>
            <h1>{page === "explore" ? "Explore Temples" : "Darshan & Seva Guide"}</h1>
            <p>Temple information, Darshan categories and special sevas.</p>
          </div>
        </div>
        <div className="temple-grid">
          {catalog.temples.map((item) => (
            <article className="temple-card" key={item.id}>
              <TempleImage item={item} />
              <div className="temple-card-content">
                <h2>{item.name}</h2>
                <span className="catalog-chip">{item.location}</span>
                {hasValue(item.description) && <p>{item.description}</p>}
                <button type="button" onClick={() => void openTemple(item.id)}>View Details</button>
              </div>
            </article>
          ))}
        </div>
      </>
    );
  }

  function renderDetails() {
    if (!selectedTemple) return <><h1>Choose a temple</h1><button type="button" onClick={() => navigate("home")}>Browse temples</button></>;
    const hours = selectedTemple.hours || {};
    const hourRows = [
      ["Opening", hours.opening],
      ["Closing", hours.closing],
      ["Darshan", hours.darshan],
      ["Special timings", hours.special],
      ["Ritual breaks", hours.closure],
    ].filter(([, value]) => hasValue(value));
    const observances = [...(selectedTemple.weeklyActivities || []), ...(selectedTemple.festivals || [])].filter(hasValue);
    const gallery = [...new Set(GALLERIES[selectedTemple.id] || [selectedTemple.image].filter(Boolean))];
    return (
      <>
        <div className="catalog-actions"><button type="button" className="o" onClick={() => navigate("home")}>← All temples</button></div>
        {slotError && <p className="catalog-alert" role="alert">{slotError}</p>}
        <section className="catalog-detail-hero">
          <TempleImage item={selectedTemple} />
          <div>
            <h1>{selectedTemple.name}</h1>
            <p><b>Location:</b> {selectedTemple.location}, Andhra Pradesh</p>
            {hasValue(selectedTemple.description) && <p>{selectedTemple.description}</p>}
            {hasValue(selectedTemple.management) && <p><b>Management:</b> {selectedTemple.management}</p>}
            {selectedTemple.bookingUrl && (
              <p>
                <a href={selectedTemple.bookingUrl} target="_blank" rel="noopener noreferrer">
                  Official temple booking portal
                </a>
              </p>
            )}
            <button type="button" onClick={() => void startBooking("DARSHAN", DARSHAN_CATEGORIES[0].name)}>Book Darshan</button>
          </div>
        </section>
        {gallery.length > 1 && (
          <section>
            <h2>Gallery</h2>
            <div className="catalog-gallery">
              {gallery.map((image) => <TempleImage key={image} item={selectedTemple} src={image} />)}
            </div>
          </section>
        )}
        {hourRows.length > 0 && (
          <section className="data-panel">
            <h2 className="catalog-panel-title">Darshan Timings</h2>
            {hourRows.map(([label, value]) => <p key={label}><b>{label}:</b> {value}</p>)}
          </section>
        )}
        {observances.length > 0 && (
          <section className="data-panel">
            <h2 className="catalog-panel-title">Special Observances</h2>
            <ul className="catalog-list">{observances.map((entry, index) => <li key={`${entry}-${index}`}>{entry}</li>)}</ul>
          </section>
        )}
        {hasValue(selectedTemple.history) && <section className="data-panel"><h2>Temple History</h2><p>{selectedTemple.history}</p></section>}
        <section>
          <h2>Darshan Categories</h2>
          <div className="activity-grid">
            {DARSHAN_CATEGORIES.map((category) => (
              <article className="activity-card" key={category.name}>
                <div className="activity-content">
                  <h3>{category.name}</h3>
                  <p>{category.description}</p>
                  <button type="button" onClick={() => void startBooking("DARSHAN", category.name)}>Book Darshan</button>
                </div>
              </article>
            ))}
          </div>
        </section>
        <section>
          <h2>Special Sevas</h2>
          {sevas.length > 0 ? (
            <div className="activity-grid">
              {sevas.map((activity) => {
                return (
                  <article className="activity-card seva-card" key={activity.name}>
                    <TempleImage item={selectedTemple} src={activity.image || selectedTemple.image} />
                    <div className="activity-content">
                      <h3>{activity.name}</h3>
                      <p>{activity.description || "A special temple experience."}</p>
                      <div className="activity-meta">
                        <b>Days:</b> {activity.days || "Select an available date"}<br />
                        <b>Timing:</b> {activity.timing || "Choose an available time slot"}
                      </div>
                      <button type="button" onClick={() => void startBooking("SEVA", activity.name)}>Book Seva</button>
                    </div>
                  </article>
                );
              })}
            </div>
          ) : <p className="catalog-no-data">No seva details are currently listed for this temple.</p>}
        </section>
      </>
    );
  }

  function renderBook() {
    if (!booking.templeId) return <><h1>Choose a temple before starting a booking.</h1><button type="button" onClick={() => navigate("home")}>Browse temples</button></>;
    const maximum = Math.min(6, selectedSlot?.remaining || 6);
    return (
      <form className="booking-layout" onSubmit={reviewBooking}>
        <div className="booking-heading">
          <span className="catalog-chip">{booking.kind === "SEVA" ? "Special Seva · DarshanEase booking" : "Darshan · DarshanEase booking"}</span>
          <h1>{booking.itemName}</h1>
          <p>{booking.templeName}</p>
        </div>
        <div className="booking-stepper"><span className="current">1 · Details</span><span>2 · Review</span><span>3 · Payment</span></div>
        <section className="data-panel">
          <h2>DarshanEase Booking Slots</h2>
          <label htmlFor="booking-date">Date</label>
          <select
            id="booking-date"
            className="catalog-date"
            value={booking.date}
            onChange={(event) => {
              const date = event.target.value;
              const firstSlot = slots.find((slot) => slot.date === date && slot.remaining > 0);
              setBooking((current) => {
                const quantity = Math.min(current.quantity, firstSlot?.remaining || 1);
                return {
                  ...current,
                  date,
                  slotId: firstSlot?.id || "",
                  quantity,
                  devotees: current.devotees.slice(0, quantity),
                };
              });
            }}
          >
            {availableDates.map((date) => <option key={date} value={date}>{date}</option>)}
          </select>
          <label htmlFor="booking-slot">Time slot</label>
          <select
            id="booking-slot"
            className="catalog-date"
            value={booking.slotId}
            onChange={(event) => {
              const nextSlot = slots.find((slot) => slot.id === event.target.value);
              setBooking((current) => {
                const quantity = Math.min(current.quantity, nextSlot?.remaining || 1);
                return {
                  ...current,
                  slotId: event.target.value,
                  quantity,
                  devotees: current.devotees.slice(0, quantity),
                };
              });
            }}
          >
            {dateSlots.map((slot) => (
              <option key={slot.id} value={slot.id}>
                {slot.startTime}–{slot.endTime} · {slot.remaining} seats remaining
              </option>
            ))}
          </select>
          {selectedSlot
            ? <p className="catalog-no-data">Remaining seats: {selectedSlot.remaining}</p>
            : <p className="catalog-alert">No available times for this date.</p>}
        </section>
        <section className="data-panel">
          <h2>Devotees</h2>
          <label htmlFor="devotee-count">Number of devotees (1–{maximum})</label>
          <select id="devotee-count" className="catalog-date" value={booking.quantity} onChange={(event) => changeQuantity(Number(event.target.value))}>
            {Array.from({ length: maximum }, (_, index) => index + 1).map((count) => <option key={count} value={count}>{count}</option>)}
          </select>
          <div>
            {booking.devotees.map((person, index) => (
              <div className="devotee-row" key={index}>
                <h3>Devotee {index + 1}</h3>
                <label>
                  Name
                  <input maxLength="100" autoComplete="name" value={person.name} onChange={(event) => updateDevotee(index, "name", event.target.value)} required />
                </label>
                <label>
                  Age
                  <input type="number" min="0" max="120" value={person.age} onChange={(event) => updateDevotee(index, "age", event.target.value)} required />
                </label>
              </div>
            ))}
          </div>
        </section>
        {bookingError && <p className="catalog-alert" role="alert">{bookingError}</p>}
        <div className="catalog-actions">
          <button type="submit" disabled={!selectedSlot}>Review Booking</button>
          <button type="button" className="o" onClick={() => navigate("details")}>Back to temple</button>
        </div>
      </form>
    );
  }

  function renderSummary() {
    return (
      <div className="booking-layout">
        <h1>Review DarshanEase Booking</h1>
        <div className="booking-stepper"><span>1 · Details</span><span className="current">2 · Review</span><span>3 · Payment</span></div>
        <section className="data-panel">
          <h2>{booking.templeName}</h2>
          <p><b>Booking:</b> {booking.itemName}</p>
          <p><b>Date:</b> {booking.date} · <b>Time:</b> {selectedSlot?.startTime}–{selectedSlot?.endTime}</p>
          <p><b>Devotees:</b> {booking.quantity}</p>
          <ul className="catalog-list">
            {booking.devotees.map((person, index) => <li key={index}>{person.name} · age {person.age}</li>)}
          </ul>
        </section>
        {bookingError && <p className="catalog-alert" role="alert">{bookingError}</p>}
        <div className="catalog-actions">
          <button type="button" onClick={() => navigate("booking-payment")}>Continue to Payment</button>
          <button type="button" className="o" onClick={() => navigate("book")}>Edit details</button>
        </div>
      </div>
    );
  }

  function renderPayment() {
    return (
      <div className="booking-layout">
        <h1>Demo Payment</h1>
        <div className="booking-stepper"><span>1 · Details</span><span>2 · Review</span><span className="current">3 · Payment</span></div>
        <section className="data-panel">
          <h2>Checkout summary</h2>
          <p><b>Temple:</b> {booking.templeName}</p>
          <p><b>Booking:</b> {booking.itemName}</p>
          <p><b>Date &amp; time:</b> {booking.date} · {selectedSlot?.startTime}–{selectedSlot?.endTime}</p>
          <p><b>Devotees:</b> {booking.quantity}</p>
          <p><b>Demo total:</b> ₹0.00</p>
          <label htmlFor="demo-payment-method">Demo payment method</label>
          <select
            id="demo-payment-method"
            className="catalog-date"
            value={demoPaymentMethod}
            onChange={(event) => setDemoPaymentMethod(event.target.value)}
          >
            <option value="upi">UPI (simulated)</option>
            <option value="card">Card (simulated)</option>
          </select>
          <p><b>Demo QR</b> · Not payable</p>
          <div ref={demoPaymentQrRef} className="ticket-qr" aria-label="Non-payable demo QR code" />
          {paymentQrError && <p className="catalog-alert" role="alert">{paymentQrError}</p>}
        </section>
        {bookingError && <p className="catalog-alert" role="alert">{bookingError}</p>}
        <div className="catalog-actions">
          <button type="button" onClick={() => void createBooking()} disabled={bookingBusy}>
            {bookingBusy ? "Completing demo checkout…" : "Complete Demo Checkout"}
          </button>
          <button type="button" className="o" onClick={() => navigate("booking-summary")}>Back to review</button>
        </div>
      </div>
    );
  }

  function renderTicket() {
    if (!currentBooking) return <><h1>Choose a booking to view its confirmation.</h1><button type="button" onClick={() => navigate("mine")}>My Bookings</button></>;
    const confirmed = currentBooking.status === "CONFIRMED";
    return (
      <div className="ticket-wrap">
        <article className="ticket-card">
          <div className="ticket-brand">
            <span>DarshanEase</span>
            <strong>{confirmed ? "DARSHANEASE BOOKING CONFIRMED" : currentBooking.status}</strong>
          </div>
          <h1>{currentBooking.templeName}</h1>
          <p className="ticket-kind">{currentBooking.itemName}</p>
          <div className="ticket-grid">
            <p><b>Booking reference</b><br />{currentBooking.reference}</p>
            <p><b>Date &amp; time</b><br />{currentBooking.date} · {currentBooking.startTime}–{currentBooking.endTime}</p>
            <p><b>Devotees</b><br />{currentBooking.quantity}</p>
            <p><b>Booking type</b><br />DarshanEase-managed</p>
            <p>
              <b>Checkout</b><br />
              {currentBooking.demoPayment
                ? `Simulated ${currentBooking.demoPaymentMethod === "upi" ? "UPI" : "Card"} · ₹0.00`
                : "Not collected"}
            </p>
          </div>
          <h2>Devotee Details</h2>
          {(currentBooking.devotees || []).length > 0
            ? <ul className="catalog-list">{currentBooking.devotees.map((person, index) => <li key={index}>{person.name} · age {person.age}</li>)}</ul>
            : <p>Devotee details are not available for this earlier reservation.</p>}
          {confirmed && (
            <>
              <div ref={qrRef} className="ticket-qr" aria-label="Booking verification QR code" />
              <p className="ticket-verify">Scan to view booking details.</p>
            </>
          )}
        </article>
        <div className="catalog-actions no-print">
          {confirmed && <button type="button" onClick={downloadTicketPdf}>Download Confirmation</button>}
          {confirmed && <button type="button" className="o" onClick={() => window.print()}>Print Confirmation</button>}
          <button type="button" className="o" onClick={() => navigate("mine")}>My Bookings</button>
          <button type="button" className="o" onClick={() => navigate("home")}>Temples</button>
        </div>
      </div>
    );
  }

  function renderBookings() {
    if (bookingsError && bookings.length === 0) return <><h1>My Bookings</h1><p className="catalog-alert" role="alert">{bookingsError}</p></>;
    const groups = [
      ["Upcoming", bookings.filter((item) => ["PENDING", "CONFIRMED"].includes(item.status))],
      ["Cancelled", bookings.filter((item) => item.status === "CANCELLED")],
      ["Other", bookings.filter((item) => !["PENDING", "CONFIRMED", "CANCELLED"].includes(item.status))],
    ];
    return (
      <>
        <h1>My Bookings</h1>
        {bookingsError && <p className="catalog-alert" role="alert">{bookingsError}</p>}
        {bookings.length === 0 ? <p className="empty-state">No bookings yet. Choose a temple to plan your DarshanEase experience.</p> : groups.map(([label, items]) => (
          items.length > 0 && (
            <section key={label}>
              <h2>{label}</h2>
              {items.map((item) => (
                <article className="booking-history-card" key={item.reference}>
                  <div>
                    <span className={`status-chip status-${item.status.toLowerCase()}`}>{item.status}</span>
                    <h2>{item.templeName}</h2>
                    <h3>{item.itemName}</h3>
                    <p>{item.date} · {item.startTime}–{item.endTime}</p>
                    <p>{item.quantity} devotee(s)</p>
                    <p>Reference: {item.reference}</p>
                  </div>
                  <div className="catalog-actions">
                    <button type="button" className="o" onClick={() => void showBooking(item.reference)}>View Confirmation</button>
                    {!item.legacy && ["PENDING", "CONFIRMED"].includes(item.status) && (
                      <button type="button" className="o" onClick={() => void cancelBooking(item.reference)}>Cancel</button>
                    )}
                  </div>
                </article>
              ))}
            </section>
          )
        ))}
      </>
    );
  }

  function renderContent() {
    if (AUTH_PAGES.has(page)) {
      return (
        <AuthScreen
          page={page}
          auth={auth}
          authError={authError}
          authNotice={authNotice}
          busy={authBusy}
          onLogin={login}
          onRegister={register}
          onReset={resetPassword}
          onNavigate={navigate}
          onLogout={logout}
        />
      );
    }
    let content;
    if (page === "home" || page === "explore") content = renderHome();
    else if (page === "details") content = renderDetails();
    else if (page === "book") content = renderBook();
    else if (page === "booking-summary") content = renderSummary();
    else if (page === "booking-payment") content = renderPayment();
    else if (page === "digital-ticket") content = renderTicket();
    else if (page === "mine") content = renderBookings();
    else if (page === "profile") {
      content = (
        <section className="data-panel booking-layout">
          <h1>Profile</h1>
          <p><b>Name:</b> {auth.user?.displayName || "—"}</p>
          <p><b>Account email:</b> {auth.user?.email || "—"}</p>
        </section>
      );
    } else content = renderHome();
    return (
      <div className="catalog-shell">
        <Header page={page} onNavigate={navigate} onLogout={() => void logout()} user={auth.user} />
        <main className="app-shell">
          {authWarning && <p className="catalog-alert" role="status"><strong>Signed in, but account sync needs attention.</strong><br />{authWarning} Check MongoDB availability and Firebase Admin credentials on the server.</p>}
          {content}
        </main>
      </div>
    );
  }

  return (
    <>
      {renderContent()}
      {introVisible && <Intro onDone={introDone} />}
    </>
  );
}

createRoot(document.getElementById("root")).render(<App />);
