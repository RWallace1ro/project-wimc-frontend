import React from "react";
import { useNavigate } from "react-router-dom";
import "./UpgradeModal.css";

/**
 * UpgradeModal — shown when a Free (or Pro) user taps a higher-tier feature.
 * Rendered once by TierProvider; opened via the tier gate helpers.
 */
export default function UpgradeModal({ open, feature, onClose }) {
  const navigate = useNavigate();
  if (!open) return null;

  // One-time unlock model: every locked feature is opened by the same single
  // purchase, so the tier a gate asks for no longer matters to the wording.

  return (
    <div
      className="upgrade-overlay"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="upgrade-modal" role="dialog" aria-label="Upgrade required">
        <button className="upgrade-modal__close" onClick={onClose} aria-label="Close">×</button>
        <div className="upgrade-modal__icon">✨</div>
        <h2 className="upgrade-modal__title">
          {feature ? `${feature} is included with Unlock Everything` : "Unlock everything"}
        </h2>
        <p className="upgrade-modal__text">
          Unlock WIMC once to get this and every other feature — one
          purchase, no subscription.
        </p>
        <div className="upgrade-modal__actions">
          <button
            className="upgrade-modal__btn upgrade-modal__btn--primary"
            onClick={() => { onClose(); navigate("/pricing"); }}
          >
            Unlock Everything
          </button>
          <button className="upgrade-modal__btn" onClick={onClose}>
            Maybe Later
          </button>
        </div>
      </div>
    </div>
  );
}
