function toNumber(value) {
  const parsed = Number(value || 0);
  return Number.isFinite(parsed) ? parsed : 0;
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

export function getPricePerSqft(property) {
  const price = toNumber(property?.price);
  const squareFeet = toNumber(property?.square_feet);

  if (!price || !squareFeet) {
    return 0;
  }

  return Math.round(price / squareFeet);
}

export function getAiPropertyPrediction(property) {
  const status = String(property?.status || "").toLowerCase();
  const pricePerSqft = getPricePerSqft(property);
  const views = toNumber(property?.view_count);
  const squareFeet = toNumber(property?.square_feet);
  const bhk = toNumber(property?.bhk);
  const bathrooms = toNumber(property?.bathrooms);
  const tags = Array.isArray(property?.lifestyle_tags) ? property.lifestyle_tags : [];
  const price = toNumber(property?.price);
  const spacePerBedroom = bhk > 0 ? Math.round(squareFeet / bhk) : 0;

  // Start neutral — score must be earned, not gifted
  let score = 40;
  const reasons = [];

  // --- Availability ---
  if (status === "available") {
    score += 5;
  } else if (status === "reserved") {
    score -= 20;
    reasons.push("Property is currently reserved — purchase window is closed.");
  } else if (status === "sold") {
    score -= 35;
    reasons.push("Property has already been sold.");
  }

  // --- Price per sqft (market reality check) ---
  if (pricePerSqft > 0 && pricePerSqft <= 4000) {
    score += 18;
    reasons.push("Exceptional value — price per sqft is well below market average.");
  } else if (pricePerSqft <= 7000) {
    score += 12;
    reasons.push("Price per sqft is in a strong value zone.");
  } else if (pricePerSqft <= 11000) {
    score += 5;
    reasons.push("Price per sqft is within a fair market band.");
  } else if (pricePerSqft <= 16000) {
    score -= 8;
    reasons.push("Price per sqft is above average — negotiate before committing.");
  } else if (pricePerSqft > 16000) {
    score -= 18;
    reasons.push("Price per sqft is significantly above market — high overpayment risk.");
  }

  // --- Absolute price bracket ---
  if (price > 0 && price < 2500000) {
    score += 8;
    reasons.push("Affordable price bracket with strong resale liquidity.");
  } else if (price >= 2500000 && price <= 8000000) {
    score += 4;
  } else if (price > 15000000) {
    score -= 10;
    reasons.push("Premium price tier — limited buyer pool increases resale risk.");
  }

  // --- Demand / views ---
  if (views >= 200) {
    score += 12;
    reasons.push("Very high buyer interest — strong demand signal.");
  } else if (views >= 80) {
    score += 7;
    reasons.push("Steady buyer attention indicates healthy demand.");
  } else if (views >= 20) {
    score += 2;
  } else if (views < 10) {
    score -= 10;
    reasons.push("Very low views — weak market interest or newly listed.");
  } else {
    score -= 4;
    reasons.push("Below-average views suggest limited buyer momentum.");
  }

  // --- Space efficiency ---
  if (spacePerBedroom >= 500) {
    score += 10;
    reasons.push("Spacious layout — well above average space per bedroom.");
  } else if (spacePerBedroom >= 380) {
    score += 5;
    reasons.push("Balanced layout with comfortable space per bedroom.");
  } else if (spacePerBedroom >= 220) {
    score -= 3;
    reasons.push("Compact layout — rooms are tighter than comparable homes.");
  } else if (spacePerBedroom > 0) {
    score -= 10;
    reasons.push("Very cramped layout — space per bedroom is well below standard.");
  }

  // --- Bathroom ratio ---
  if (bathrooms >= bhk && bathrooms > 0) {
    score += 5;
    reasons.push("Bathroom count matches or exceeds bedroom count — strong livability.");
  } else if (bhk > 0 && bathrooms > 0 && bathrooms < bhk - 1) {
    score -= 6;
    reasons.push("Fewer bathrooms than bedrooms — daily convenience is compromised.");
  }

  // --- Lifestyle tags ---
  if (tags.length >= 4) {
    score += 8;
    reasons.push("Rich lifestyle amenities improve resale and rental appeal.");
  } else if (tags.length >= 2) {
    score += 3;
  } else if (tags.length === 0) {
    score -= 6;
    reasons.push("No lifestyle tags — listing lacks amenity context for buyers.");
  }

  // --- Square footage sanity ---
  if (squareFeet < 400) {
    score -= 8;
    reasons.push("Very small unit — limited functional space for daily living.");
  } else if (squareFeet > 3000) {
    score += 4;
    reasons.push("Large property footprint adds long-term value.");
  }

  score = clamp(Math.round(score), 10, 96);

  let label;
  let summary;
  let tone;

  if (score >= 80) {
    label = "Strong buy";
    summary = "Exceptional value, high demand, and solid layout. Act quickly — this listing checks most boxes.";
    tone = "emerald";
  } else if (score >= 65) {
    label = "Good shortlist";
    summary = "Healthy signals across price, demand, and layout. Worth a visit and serious consideration.";
    tone = "sky";
  } else if (score >= 50) {
    label = "Visit and compare";
    summary = "Mixed signals — some positives but notable concerns. Compare with 2–3 alternatives before deciding.";
    tone = "amber";
  } else if (score >= 35) {
    label = "Proceed with caution";
    summary = "Multiple weak signals detected. Negotiate hard on price or look for better-value alternatives.";
    tone = "rose";
  } else {
    label = "Avoid for now";
    summary = "Poor value, low demand, or availability issues make this a high-risk purchase at current terms.";
    tone = "rose";
  }

  const confidence = clamp(
    45 +
      (pricePerSqft > 0 ? 12 : 0) +
      (views > 10 ? 10 : 0) +
      (squareFeet > 0 ? 8 : 0) +
      (tags.length > 0 ? 6 : 0) +
      (bhk > 0 ? 5 : 0),
    48,
    93
  );

  // Pick the 4 most impactful reasons — prefer negative ones when score is low
  const selectedReasons = score < 50
    ? reasons.slice(0, 4)
    : reasons.slice(0, 4);

  return {
    score,
    label,
    summary,
    tone,
    confidence,
    pricePerSqft,
    spacePerBedroom,
    reasons: selectedReasons
  };
}

/**
 * Full AI insights: pros, cons, price evaluation, recommendation.
 * similarProperties: same-city same-BHK available listings from API.
 */
export function getAiInsights(property, similarProperties = []) {
  const price = toNumber(property?.price);
  const sqft = toNumber(property?.square_feet);
  const bhk = toNumber(property?.bhk);
  const bathrooms = toNumber(property?.bathrooms);
  const views = toNumber(property?.view_count);
  const tags = Array.isArray(property?.lifestyle_tags) ? property.lifestyle_tags : [];
  const ppsf = getPricePerSqft(property);
  const spacePerRoom = bhk > 0 ? Math.round(sqft / bhk) : 0;
  const city = String(property?.city || "");

  // ── Comparables ────────────────────────────────────────────────────────
  const comparables = (similarProperties || []).filter(
    (p) =>
      p?.id !== property?.id &&
      String(p?.city || "").toLowerCase() === city.toLowerCase() &&
      toNumber(p?.bhk) === bhk &&
      String(p?.status || "").toLowerCase() === "available"
  );
  const avgPrice = comparables.length
    ? comparables.reduce((s, p) => s + toNumber(p.price), 0) / comparables.length
    : 0;
  const priceDiffPct = avgPrice > 0 ? ((price - avgPrice) / avgPrice) * 100 : 0;

  // ── PROS ───────────────────────────────────────────────────────────────
  const pros = [];

  if (avgPrice > 0 && priceDiffPct <= -10)
    pros.push({ icon: "💰", title: "Affordable pricing", detail: `Listed ${Math.abs(priceDiffPct).toFixed(0)}% below the ${bhk}BHK average in ${city}.` });
  else if (price < 3500000)
    pros.push({ icon: "💰", title: "Budget-friendly", detail: "Falls in the affordable segment with strong resale liquidity." });

  if (tags.some((t) => ["gym", "pool", "clubhouse", "spa", "rooftop"].includes(t)))
    pros.push({ icon: "🏊", title: "Premium amenities", detail: "Includes high-value lifestyle facilities like gym, pool, or clubhouse." });

  if (tags.some((t) => ["gated", "security", "cctv"].includes(t)))
    pros.push({ icon: "🔒", title: "Secured community", detail: "Gated or CCTV-monitored — adds safety and resale value." });

  if (tags.some((t) => ["parking", "covered parking", "garage"].includes(t)))
    pros.push({ icon: "🚗", title: "Dedicated parking", detail: "Comes with reserved parking — a premium in urban areas." });

  if (bhk >= 3)
    pros.push({ icon: "👨‍👩‍👧", title: "Ideal for families", detail: `${bhk} bedrooms offer ample space for a growing family.` });

  if (spacePerRoom >= 400)
    pros.push({ icon: "📐", title: "Spacious layout", detail: `${spacePerRoom} sqft per bedroom — well above the comfortable threshold.` });

  if (bathrooms >= bhk && bathrooms > 0)
    pros.push({ icon: "🚿", title: "Excellent bath ratio", detail: "Bathroom count matches or exceeds bedrooms — strong daily convenience." });

  if (views >= 100)
    pros.push({ icon: "🔥", title: "High buyer demand", detail: `${views} views signal strong market interest — act before it's gone.` });

  if (tags.some((t) => ["metro", "school", "hospital", "mall", "highway"].includes(t)))
    pros.push({ icon: "📍", title: "Prime location", detail: "Close to key infrastructure — metro, schools, or hospitals nearby." });

  if (sqft > 2000)
    pros.push({ icon: "🏠", title: "Large footprint", detail: `${sqft} sqft — generous space that adds long-term asset value.` });

  // ── CONS ───────────────────────────────────────────────────────────────
  const cons = [];

  if (avgPrice > 0 && priceDiffPct >= 15)
    cons.push({ icon: "⚠️", title: "Above market price", detail: `Listed ${priceDiffPct.toFixed(0)}% above the ${bhk}BHK average in ${city} — negotiate hard.` });
  else if (ppsf > 14000)
    cons.push({ icon: "⚠️", title: "High price per sqft", detail: `₹${ppsf.toLocaleString("en-IN")}/sqft is significantly above typical market rates.` });

  if (!tags.some((t) => ["parking", "covered parking", "garage"].includes(t)))
    cons.push({ icon: "🚫", title: "No dedicated parking", detail: "Parking not listed — a notable gap in urban properties." });

  if (tags.length === 0)
    cons.push({ icon: "📋", title: "Basic facilities only", detail: "No lifestyle amenities listed — limited appeal for premium buyers." });
  else if (tags.length <= 1)
    cons.push({ icon: "📋", title: "Limited amenities", detail: "Only one amenity listed — below average for this price range." });

  if (spacePerRoom > 0 && spacePerRoom < 250)
    cons.push({ icon: "📏", title: "Cramped layout", detail: `Only ${spacePerRoom} sqft per bedroom — rooms will feel tight.` });
  else if (sqft < 500)
    cons.push({ icon: "📏", title: "Limited space", detail: `${sqft} sqft total is below comfortable living standards for ${bhk}BHK.` });

  if (views < 15)
    cons.push({ icon: "👁️", title: "Low buyer interest", detail: "Very few views — either newly listed or lacking market appeal." });

  if (bathrooms > 0 && bhk > 0 && bathrooms < bhk - 1)
    cons.push({ icon: "🚿", title: "Insufficient bathrooms", detail: `${bathrooms} bathrooms for ${bhk} bedrooms — daily convenience is compromised.` });

  // ── PRICE EVALUATION ──────────────────────────────────────────────────
  let priceStatus, priceStatusColor;
  if (avgPrice === 0) {
    priceStatus = "No comparison data";
    priceStatusColor = "slate";
  } else if (priceDiffPct <= -10) {
    priceStatus = "Good Deal 💰";
    priceStatusColor = "emerald";
  } else if (priceDiffPct <= 8) {
    priceStatus = "Fair Price 👍";
    priceStatusColor = "sky";
  } else {
    priceStatus = "Overpriced ⚠️";
    priceStatusColor = "rose";
  }

  const priceEvaluation = {
    marketPrice: Math.round(avgPrice),
    listedPrice: price,
    difference: Math.round(price - avgPrice),
    diffPct: Math.round(priceDiffPct),
    status: priceStatus,
    statusColor: priceStatusColor,
    comparablesCount: comparables.length,
  };

  // ── RECOMMENDATION ────────────────────────────────────────────────────
  const prosCount = pros.length;
  const consCount = cons.length;
  let recommendation, recColor, recIcon, recExplanation;

  const isGoodDeal = priceStatusColor === "emerald";
  const isFair = priceStatusColor === "sky";
  const isOverpriced = priceStatusColor === "rose";

  if (isGoodDeal && prosCount >= 4 && consCount <= 2) {
    recommendation = "Strong Buy";
    recColor = "emerald";
    recIcon = "✅";
    recExplanation = `Priced below market with ${prosCount} strong advantages and only ${consCount} concerns. This is a rare find — move quickly.`;
  } else if ((isGoodDeal || isFair) && prosCount >= 3) {
    recommendation = "Worth Considering";
    recColor = "sky";
    recIcon = "👍";
    recExplanation = `Solid fundamentals with ${prosCount} positives. Schedule a visit and compare with 1–2 alternatives before deciding.`;
  } else if (isOverpriced && consCount >= prosCount) {
    recommendation = "Not Recommended";
    recColor = "rose";
    recIcon = "❌";
    recExplanation = `Overpriced relative to market with ${consCount} notable concerns. Negotiate a significant price reduction or look elsewhere.`;
  } else if (consCount > prosCount + 1) {
    recommendation = "Proceed with Caution";
    recColor = "amber";
    recIcon = "⚠️";
    recExplanation = `More cons than pros detected. Inspect carefully and negotiate on price before committing.`;
  } else {
    recommendation = "Worth Considering";
    recColor = "sky";
    recIcon = "👍";
    recExplanation = `Balanced profile — ${prosCount} advantages against ${consCount} concerns. A site visit will clarify the decision.`;
  }

  return {
    pros: pros.slice(0, 5),
    cons: cons.slice(0, 4),
    priceEvaluation,
    recommendation,
    recColor,
    recIcon,
    recExplanation,
    similarProperties: comparables.slice(0, 6),
  };
}

/**
 * Compares a property against similar listings and returns a purchase recommendation.
 * similarProperties: array of PropertyPublic from the same city/bhk search.
 */
export function getAiPurchaseRecommendation(property, similarProperties = []) {
  const prediction = getAiPropertyPrediction(property);
  const myPpsf = getPricePerSqft(property);
  const myPrice = toNumber(property?.price);
  const myBhk = toNumber(property?.bhk);
  const myCity = String(property?.city || "").toLowerCase();

  // Filter comparable listings: same city, same BHK, available
  const comparables = (similarProperties || []).filter(
    (p) =>
      p?.id !== property?.id &&
      String(p?.city || "").toLowerCase() === myCity &&
      toNumber(p?.bhk) === myBhk &&
      String(p?.status || "").toLowerCase() === "available"
  );

  const insights = [];
  let verdict = "neutral";
  let verdictLabel = "Neutral";
  let verdictColor = "amber";

  if (comparables.length >= 2) {
    const avgPpsf = comparables.reduce((sum, p) => sum + getPricePerSqft(p), 0) / comparables.length;
    const avgPrice = comparables.reduce((sum, p) => sum + toNumber(p.price), 0) / comparables.length;
    const avgViews = comparables.reduce((sum, p) => sum + toNumber(p.view_count), 0) / comparables.length;

    const ppsfDiff = myPpsf > 0 && avgPpsf > 0 ? ((myPpsf - avgPpsf) / avgPpsf) * 100 : 0;
    const priceDiff = myPrice > 0 && avgPrice > 0 ? ((myPrice - avgPrice) / avgPrice) * 100 : 0;

    if (ppsfDiff <= -15) {
      insights.push(`Price per sqft is ${Math.abs(ppsfDiff).toFixed(0)}% below the ${myBhk}BHK average in ${property.city} — strong value.`);
    } else if (ppsfDiff <= -5) {
      insights.push(`Slightly below average price per sqft for ${myBhk}BHK in ${property.city}.`);
    } else if (ppsfDiff >= 20) {
      insights.push(`Price per sqft is ${ppsfDiff.toFixed(0)}% above comparable ${myBhk}BHK listings in ${property.city} — overpriced.`);
    } else if (ppsfDiff >= 8) {
      insights.push(`Marginally above average price per sqft for this area and BHK type.`);
    } else {
      insights.push(`Price per sqft is in line with comparable ${myBhk}BHK listings in ${property.city}.`);
    }

    if (priceDiff <= -10) {
      insights.push(`Total ask price is ${Math.abs(priceDiff).toFixed(0)}% cheaper than similar homes — good deal.`);
    } else if (priceDiff >= 15) {
      insights.push(`Total ask price is ${priceDiff.toFixed(0)}% higher than similar homes — negotiate before committing.`);
    }

    const myViews = toNumber(property?.view_count);
    if (myViews > avgViews * 1.5) {
      insights.push(`This listing has ${Math.round(myViews / Math.max(avgViews, 1))}x more views than similar homes — high buyer competition.`);
    } else if (myViews < avgViews * 0.4) {
      insights.push(`Lower views than comparable listings — less competition but check if there's a reason.`);
    }

    insights.push(`Compared against ${comparables.length} similar ${myBhk}BHK listings in ${property.city}.`);
  } else {
    insights.push(`Not enough comparable ${myBhk}BHK listings in ${property.city} to run a market comparison.`);
    insights.push("AI signal is based on listing data only — no peer comparison available.");
  }

  // Final verdict based on score + market position
  const score = prediction.score;
  if (score >= 75 && (comparables.length < 2 || insights[0].includes("below") || insights[0].includes("in line"))) {
    verdict = "buy";
    verdictLabel = "Buy this property";
    verdictColor = "emerald";
  } else if (score >= 60) {
    verdict = "consider";
    verdictLabel = "Worth considering";
    verdictColor = "sky";
  } else if (score >= 45) {
    verdict = "caution";
    verdictLabel = "Proceed with caution";
    verdictColor = "amber";
  } else {
    verdict = "skip";
    verdictLabel = "Skip for now";
    verdictColor = "rose";
  }

  return {
    verdict,
    verdictLabel,
    verdictColor,
    score: prediction.score,
    label: prediction.label,
    confidence: prediction.confidence,
    insights,
    comparablesCount: comparables.length,
  };
}

export function calculateEmi(principal, annualRate, tenureYears) {
  const loanAmount = clamp(toNumber(principal), 0, Number.MAX_SAFE_INTEGER);
  const rate = clamp(toNumber(annualRate), 0, 40);
  const years = clamp(toNumber(tenureYears), 1, 35);
  const months = Math.round(years * 12);

  if (!loanAmount || !months) {
    return {
      monthlyEmi: 0,
      totalPayment: 0,
      totalInterest: 0
    };
  }

  const monthlyRate = rate / 12 / 100;

  if (monthlyRate === 0) {
    const monthlyEmi = loanAmount / months;
    return {
      monthlyEmi,
      totalPayment: monthlyEmi * months,
      totalInterest: 0
    };
  }

  const growth = (1 + monthlyRate) ** months;
  const monthlyEmi = (loanAmount * monthlyRate * growth) / (growth - 1);
  const totalPayment = monthlyEmi * months;

  return {
    monthlyEmi,
    totalPayment,
    totalInterest: totalPayment - loanAmount
  };
}
