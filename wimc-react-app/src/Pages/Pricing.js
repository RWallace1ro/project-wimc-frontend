import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Capacitor } from "@capacitor/core";
import { startCheckout } from "../utils/billing";
import { getOfferingPackages, purchasePackage, restorePurchases, isUnlockProductId, IAP_STORE, iapDiagnostic } from "../utils/iap";
import { useTier } from "../context/TierContext";
import useCloseStandalonePage from "../utils/useCloseStandalonePage";
import "./Pricing.css";

// WIMC is free to download. One one-time purchase — "Unlock Everything" —
// turns on every feature. There are no subscriptions to start any more
// (people who already hold one keep it until they cancel it).
//
//  • Web:    one-time Stripe Checkout (functions/index.js createCheckoutSession,
//            mode "payment") using REACT_APP_PRICE_UNLOCK.
//  • iPhone / Android: a non-consumable in-app purchase through RevenueCat; the
//            store's own localized price string is shown.
const PAYMENTS_ENABLED = process.env.REACT_APP_PAYMENTS_ENABLED === "true";
const NATIVE_PLATFORM = Capacitor.isNativePlatform();
const UNLOCK_PRICE_ID = process.env.REACT_APP_PRICE_UNLOCK;

// Shown on the web, and on native until the store's price loads.
const UNLOCK_PRICE_FALLBACK = "$4.99";

const FREE_FEATURES = [
  { text: "Closet organization (all 8 sections)", check: true },
  { text: "50 photo uploads", check: true },
  { text: "Basic outfit preview", check: true },
  { text: "Weather-based outfit suggestions", check: true },
  { text: "Shopping List & Wish List", check: true },
  { text: "AI Stylist — 3 AI credits / month", check: true },
  { text: "Kids' Closet & Pet Closet", check: false },
  { text: "Travel Pack Planner", check: false },
  { text: "Video Bin & Donate Bin", check: false },
  { text: "Try-On Studio", check: false },
  { text: "🎞️ Carousel (ambient closet slideshow)", check: false },
  { text: "Receipts tracker & backup", check: false },
  { text: "Unlimited uploads", check: false },
];

const UNLOCK_FEATURES = [
  { text: "Everything in Free", check: true },
  { text: "Unlimited photo uploads", check: true },
  { text: "Kids' Closet & 🐾 Pet Closet", check: true },
  { text: "Travel Pack Planner", check: true },
  { text: "Video Bin & Donate Bin", check: true },
  { text: "Try-On Studio + AI Style Feedback", check: true },
  { text: "🎞️ Carousel (ambient closet slideshow)", check: true },
  { text: "Outfit of the Day planner", check: true },
  { text: "Receipts tracker, backup & restore", check: true },
  { text: "Full AI suite — 15 AI credits every month", check: true },
  { text: "AI Stylist, Packing Assistant, Donation Advisor & Closet Search", check: true },
];

/* ── Feature row ── */
function Feature({ text, check }) {
  return (
    <li className="pricing-card__feature">
      <span
        className={`pricing-card__feature-icon ${
          check
            ? "pricing-card__feature-icon--check"
            : "pricing-card__feature-icon--x"
        }`}
      >
        {check ? "✓" : "✕"}
      </span>
      <span style={check ? {} : { color: "#94a3b8" }}>{text}</span>
    </li>
  );
}

/* ── Page ── */
export default function Pricing({ isLoggedIn }) {
  const navigate = useNavigate();
  const closePage = useCloseStandalonePage();
  const { tier, isUnlocked } = useTier();

  const [pkg, setPkg] = useState(null);          // the store's unlock package (native)
  const [pkgLoaded, setPkgLoaded] = useState(!NATIVE_PLATFORM);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [restoreMsg, setRestoreMsg] = useState("");
  const [thanks, setThanks] = useState(false);

  // Native: fetch the unlock product (and its localized price) from the store.
  useEffect(() => {
    if (!NATIVE_PLATFORM) return undefined;
    let cancelled = false;
    getOfferingPackages().then((pkgs) => {
      if (cancelled) return;
      const found = (pkgs || []).find((p) => isUnlockProductId(p?.product?.identifier));
      setPkg(found || null);
      setPkgLoaded(true);
    });
    return () => { cancelled = true; };
  }, []);

  const hasSubscription = isLoggedIn && !isUnlocked && (tier === "pro" || tier === "pro_ai");
  const priceString = (NATIVE_PLATFORM && pkg?.product?.priceString) || UNLOCK_PRICE_FALLBACK;

  let btnLabel = "Unlock Everything";
  let btnStyle = "primary";
  let btnDisabled = false;
  if (isLoggedIn && isUnlocked) {
    btnLabel = "Unlocked ✓";
    btnStyle = "current";
    btnDisabled = true;
  } else if (!PAYMENTS_ENABLED) {
    btnLabel = "Coming Soon";
    btnDisabled = true;
  } else if (NATIVE_PLATFORM && pkgLoaded && !pkg) {
    btnLabel = "Currently Unavailable";
    btnStyle = "outline";
    btnDisabled = true;
  } else if (!NATIVE_PLATFORM && !UNLOCK_PRICE_ID) {
    btnLabel = "Coming Soon";
    btnDisabled = true;
  }
  if (busy) btnLabel = NATIVE_PLATFORM ? "Processing…" : "Redirecting…";

  async function handleUnlock() {
    if (btnDisabled || busy) return;
    if (!isLoggedIn) { navigate("/"); return; }
    setErr("");
    setBusy(true);
    if (NATIVE_PLATFORM) {
      try {
        await purchasePackage(pkg);
        // revenuecatWebhook → syncEffectiveTier flips TierContext's live
        // listener within a few seconds; nothing to write locally.
        setThanks(true);
      } catch (e) {
        // A dismissed purchase sheet is not an error — stay silent.
        if (!e?.cancelled) setErr(e?.message || "Purchase could not be completed. Please try again.");
      } finally {
        setBusy(false);
      }
      return;
    }
    try {
      await startCheckout(UNLOCK_PRICE_ID); // redirects to Stripe on success
    } catch (e) {
      setErr(e?.message || "Could not start checkout.");
      setBusy(false);
    }
  }

  async function handleRestore() {
    setErr("");
    setRestoreMsg("Restoring…");
    try {
      const restoredTier = await restorePurchases();
      setRestoreMsg(
        restoredTier === "free"
          ? (IAP_STORE === "PLAY_STORE"
            ? "No previous purchases found on this Google account."
            : "No previous purchases found on this Apple ID.")
          : "Purchases restored!"
      );
    } catch (e) {
      setRestoreMsg("");
      setErr(e?.message || "Could not restore purchases.");
    }
  }

  const freeIsCurrent = isLoggedIn && tier === "free";

  return (
    <main className="pricing-page">
      {/* Hero */}
      <div className="pricing-hero">
        <button
          className="pricing-hero__back"
          onClick={closePage}
          aria-label="Go back"
        >
          ✕
        </button>
        <h1 className="pricing-hero__title">One Price. Everything Unlocked.</h1>
        <p className="pricing-hero__subtitle">
          Download free. Unlock every feature with a single one-time purchase —
          no subscription.
        </p>
      </div>

      {!PAYMENTS_ENABLED && (
        <div className="pricing-banner">
          Purchases are coming soon — the unlock will be available at launch.
        </div>
      )}

      <div className="pricing-body">
        {hasSubscription && (
          <p className="pricing-dup-note">
            You have an active <strong>{tier === "pro_ai" ? "Pro + AI" : "Pro"}</strong> subscription.
            It keeps working until you cancel it. If you'd rather pay once, you
            can unlock below — then cancel the subscription so you aren't
            charged again (Settings → Subscription).
          </p>
        )}

        {thanks && (
          <div className="pricing-banner">
            Thank you! Your unlock is being applied — it should appear within a few seconds.
          </div>
        )}

        <div className="pricing-grid">
          {/* Free */}
          <div className="pricing-card">
            <h3 className="pricing-card__name">Free</h3>
            <p className="pricing-card__tagline">Get started with the basics — no credit card required.</p>
            <div className="pricing-card__price">
              <span className="pricing-card__currency">$</span>
              <span className="pricing-card__amount">0</span>
            </div>
            <p className="pricing-card__note">&nbsp;</p>
            <hr className="pricing-card__divider" />
            <ul className="pricing-card__features">
              {FREE_FEATURES.map((f) => <Feature key={f.text} text={f.text} check={f.check} />)}
            </ul>
            <button
              className={`pricing-card__btn pricing-card__btn--${freeIsCurrent ? "current" : "outline"}`}
              disabled={freeIsCurrent || (isLoggedIn && isUnlocked)}
              onClick={() => navigate(isLoggedIn ? "/home" : "/")}
            >
              {freeIsCurrent ? "Current Plan" : "Get Started Free"}
            </button>
          </div>

          {/* Unlock Everything */}
          <div className="pricing-card pricing-card--popular">
            <span className="pricing-card__badge">One-time purchase</span>
            <h3 className="pricing-card__name">Unlock Everything</h3>
            <p className="pricing-card__tagline">Pay once, keep every feature — no subscription, no renewals.</p>
            <div className="pricing-card__price">
              <span className="pricing-card__amount">{priceString}</span>
              <span className="pricing-card__period">one time</span>
            </div>
            <p className="pricing-card__note">No subscription — yours to keep</p>
            <hr className="pricing-card__divider" />
            <ul className="pricing-card__features">
              {UNLOCK_FEATURES.map((f) => <Feature key={f.text} text={f.text} check={f.check} />)}
            </ul>
            <button
              className={`pricing-card__btn pricing-card__btn--${btnStyle}`}
              disabled={btnDisabled || busy}
              onClick={handleUnlock}
              aria-label={btnLabel}
            >
              {btnLabel}
            </button>
            {err && <p className="pricing-card__error">{err}</p>}
          </div>
        </div>

        {NATIVE_PLATFORM && pkgLoaded && !pkg && (
          <>
            <div className="pricing-banner">The unlock isn't available right now. Please try again shortly.</div>
            {IAP_STORE === "PLAY_STORE" && (
              <p className="pricing-dup-note" style={{ fontSize: 12, wordBreak: "break-word" }}>
                Details for support: {iapDiagnostic()}
              </p>
            )}
          </>
        )}

        <p className="pricing-dup-note">
          <strong>About AI credits.</strong> AI features run on a monthly pool of
          credits that refills on the 1st of every month. A simple question
          uses about 1 credit; photo-based features like Closet Search use a few.
          Free accounts get 3 credits a month; unlocked accounts get 15.
        </p>

        {NATIVE_PLATFORM ? (
          <div className="pricing-native-restore">
            <button type="button" className="pricing-native-restore__btn" onClick={handleRestore}>
              Restore Purchases
            </button>
            {restoreMsg && <p className="pricing-native-restore__msg">{restoreMsg}</p>}
            <p className="pricing-native-restore__hint">
              Already unlocked on another device with the same account? Tap
              Restore Purchases, or just sign in — your unlock follows your WIMC account.
            </p>
          </div>
        ) : (
          <p className="pricing-dup-note">
            <strong>Already unlocked in the WIMC iPhone or Android app?</strong> Your
            unlock carries over to this account automatically — there's no need
            to buy it again here.
          </p>
        )}
      </div>
    </main>
  );
}
