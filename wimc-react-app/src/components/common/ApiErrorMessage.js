import React from "react";
import { Link } from "react-router-dom";

// The server sends this exact phrase inside the daily-limit message when the
// user isn't on the top AI tier yet. Turn it into a clickable link to
// Pricing wherever it appears, instead of showing plain unclickable text.
const UPGRADE_PHRASE = "Upgrade your plan for more daily AI requests";
// Credit-pool message for free accounts (see functions/index.js anthropicProxy).
const UNLOCK_PHRASE = "Unlock everything for a bigger monthly AI allowance";

export default function ApiErrorMessage({ message, className }) {
  if (!message) return null;
  const phrase = [UPGRADE_PHRASE, UNLOCK_PHRASE].find((p) => message.includes(p));
  if (!phrase) return <p className={className}>{message}</p>;
  const idx = message.indexOf(phrase);
  const before = message.slice(0, idx);
  const after = message.slice(idx + phrase.length);
  return (
    <p className={className}>
      {before}
      <Link to="/pricing">{phrase}</Link>
      {after}
    </p>
  );
}
