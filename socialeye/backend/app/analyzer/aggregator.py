from collections import Counter, defaultdict
from datetime import datetime, date, timedelta
from typing import Dict, Any, List, Optional
from sqlalchemy import select, and_
from sqlalchemy.ext.asyncio import AsyncSession
from app.db.models import Content, Evaluation, DailyIndex

DIMENSIONS = [
    ("sufficiency", "พอเพียง"),
    ("discipline", "วินัย"),
    ("integrity", "สุจริต"),
    ("public_mind", "จิตอาสา"),
    ("gratitude", "กตัญญู")
]

DEFAULT_SOURCE_WEIGHTS: Dict[str, float] = {
    "official_gov": 1.35,
    "complaint": 1.25,
    "suggestion": 1.10,
    "news": 1.00,
}

CONTENT_TYPE_LABELS: Dict[str, str] = {
    "news": "ข่าวสารที่น่าเชื่อถือ",
    "official_gov": "เว็บไซต์ทางการราชการ",
    "complaint": "ข้อร้องเรียน",
    "suggestion": "ข้อเสนอแนะ",
}


def score_to_5_scale(mean_score_minus2_to_plus2: float) -> float:
    """Formula: ((mean + 2) / 4) * 5.0 -> 0.00 to 5.00"""
    if mean_score_minus2_to_plus2 is None:
        return 2.50
    s = ((mean_score_minus2_to_plus2 + 2.0) / 4.0) * 5.0
    return max(0.0, min(5.0, round(s, 2)))


def extract_eval_dimension_scores(eval_obj: Evaluation, dim_key: str) -> List[float]:
    """
    Extracts scores for a dimension from an Evaluation row.
    Prioritizes human-reviewed overrides (is_reviewed=True); otherwise uses
    Entity-Level scores (ignoring 0) when available, falling back to scalar columns.
    """
    if getattr(eval_obj, "is_reviewed", False):
        val = getattr(eval_obj, f"{dim_key}_score", None)
        return [float(val)] if val is not None and val != 0 else []

    entities = getattr(eval_obj, "entity_evaluations", None) or []
    if entities:
        vals: List[float] = []
        for ent in entities:
            sc_obj = (ent.get("scores") or {}).get(dim_key) or {}
            ent_val = sc_obj.get("score")
            if isinstance(ent_val, (int, float)) and ent_val != 0:
                vals.append(float(ent_val))
        return vals

    val = getattr(eval_obj, f"{dim_key}_score", None)
    return [float(val)] if val is not None and val != 0 else []


async def get_configured_source_weights(session: AsyncSession) -> Dict[str, float]:
    from app.settings_service import get_setting_value
    raw = await get_setting_value(session, "source_weights", DEFAULT_SOURCE_WEIGHTS)
    weights = dict(DEFAULT_SOURCE_WEIGHTS)
    if isinstance(raw, dict):
        for k in weights.keys():
            val = raw.get(k)
            if isinstance(val, (int, float)) and val > 0:
                weights[k] = float(val)
    return weights


def compute_item_weight(content: Content, eval_obj: Evaluation, source_weights: Dict[str, float]) -> float:
    ctype = getattr(content, "content_type", None) or "news"
    sw = float(source_weights.get(ctype, 1.0))
    w = float(content.reach or 1000) * float(eval_obj.confidence or 1.0) * sw
    if eval_obj.flags and "unverified" in eval_obj.flags:
        w *= 0.5
    return w


def derive_sentiment_fields(eval_obj: Evaluation) -> Dict[str, Any]:
    """Reads stored NLP sentiment/satisfaction/severity, with safe derivation for legacy rows."""
    sent = getattr(eval_obj, "sentiment", None)
    sent_score = getattr(eval_obj, "sentiment_score", None)
    sat = getattr(eval_obj, "satisfaction_index", None)
    sev = getattr(eval_obj, "severity_level", None)

    valid_scores = []
    for dim_key, _ in DIMENSIONS:
        valid_scores.extend(extract_eval_dimension_scores(eval_obj, dim_key))

    if sent_score is None:
        if valid_scores:
            sent_score = max(-1.0, min(1.0, round(sum(valid_scores) / (len(valid_scores) * 2.0), 3)))
        else:
            sent_score = 0.0

    if not sent:
        sent = "positive" if sent_score >= 0.15 else ("negative" if sent_score <= -0.15 else "neutral")

    if sat is None:
        sat = max(0.0, min(100.0, round(((sent_score + 1.0) / 2.0) * 100.0, 1)))

    if not sev:
        min_s = min(valid_scores) if valid_scores else 0.0
        if min_s <= -2.0:
            sev = "critical"
        elif min_s <= -1.0:
            sev = "high"
        elif sent == "negative":
            sev = "medium"
        else:
            sev = "low"

    return {
        "sentiment": sent,
        "sentiment_score": float(sent_score),
        "satisfaction_index": float(sat),
        "severity_level": sev,
    }


async def calculate_daily_indices(
    session: AsyncSession,
    target_date: Optional[str] = None,
    rebuild_all_dates: bool = True,
):
    """
    Aggregates evaluated items into TRUE daily 0.00-5.00 moral indices
    grouped by Content.published_at date (weighted by reach * confidence * source_weight).
    """
    source_weights = await get_configured_source_weights(session)

    stmt = (
        select(Content, Evaluation)
        .join(Evaluation, Content.id == Evaluation.content_id)
    )
    rows = (await session.execute(stmt)).all()

    by_date: Dict[str, list] = defaultdict(list)
    for content, eval_obj in rows:
        dt = content.published_at or eval_obj.evaluated_at or datetime.utcnow()
        d_str = dt.strftime("%Y-%m-%d")
        by_date[d_str].append((content, eval_obj))

    if target_date and not rebuild_all_dates:
        dates_to_process = [target_date]
    elif target_date:
        dates_to_process = sorted(set(by_date.keys()) | {target_date})
    else:
        today_str = date.today().isoformat()
        dates_to_process = sorted(set(by_date.keys()) | {today_str})

    for d_str in dates_to_process:
        day_rows = by_date.get(d_str, [])
        for dim_key, _ in DIMENSIONS:
            scores: List[float] = []
            weights: List[float] = []

            for content, eval_obj in day_rows:
                w = compute_item_weight(content, eval_obj, source_weights)
                for val in extract_eval_dimension_scores(eval_obj, dim_key):
                    scores.append(val)
                    weights.append(w)

            if scores and sum(weights) > 0:
                weighted_mean = sum(s * w for s, w in zip(scores, weights)) / sum(weights)
                final_score = score_to_5_scale(weighted_mean)
            else:
                final_score = 2.50

            q = select(DailyIndex).where(
                and_(
                    DailyIndex.date == d_str,
                    DailyIndex.dimension == dim_key,
                    DailyIndex.province == "ระดับประเทศ"
                )
            )
            existing = (await session.execute(q)).scalar_one_or_none()
            if existing:
                existing.score_0_to_5 = final_score
                existing.sample_count = len(scores)
                existing.calculated_at = datetime.utcnow()
            else:
                session.add(
                    DailyIndex(
                        date=d_str,
                        dimension=dim_key,
                        province="ระดับประเทศ",
                        score_0_to_5=final_score,
                        sample_count=len(scores),
                        calculated_at=datetime.utcnow()
                    )
                )

    await session.commit()


async def get_satisfaction_dashboard(
    session: AsyncSession,
    days: int = 30,
    content_type: str = "all",
    province: str = "all",
) -> Dict[str, Any]:
    """Computes Executive Satisfaction Trend, Sentiment/Severity Distributions, Source Breakdown, and Composite Social Signal Index."""
    days = max(1, min(365, int(days)))
    source_weights = await get_configured_source_weights(session)
    cutoff = datetime.utcnow() - timedelta(days=days)
    prev_cutoff = cutoff - timedelta(days=days)

    stmt = (
        select(Content, Evaluation)
        .join(Evaluation, Content.id == Evaluation.content_id)
        .where(Content.published_at >= prev_cutoff)
    )
    rows = (await session.execute(stmt)).all()

    curr_items = []
    prev_items = []
    for content, eval_obj in rows:
        ctype = getattr(content, "content_type", None) or "news"
        if content_type != "all" and ctype != content_type:
            continue
        if province != "all":
            provs = list(eval_obj.provinces or [])
            if eval_obj.province:
                provs.append(eval_obj.province)
            if province not in provs:
                continue
        dt = content.published_at or eval_obj.evaluated_at or datetime.utcnow()
        derived = derive_sentiment_fields(eval_obj)
        w = compute_item_weight(content, eval_obj, source_weights)
        rec = {
            "date": dt.strftime("%Y-%m-%d"),
            "content_type": ctype,
            "weight": w,
            "eval": eval_obj,
            **derived,
        }
        if dt >= cutoff:
            curr_items.append(rec)
        else:
            prev_items.append(rec)

    def _weighted_sat(items: List[Dict[str, Any]]) -> float:
        tw = sum(it["weight"] for it in items)
        if not items or tw <= 0:
            return 50.0
        return round(sum(it["satisfaction_index"] * it["weight"] for it in items) / tw, 1)

    overall_sat = _weighted_sat(curr_items)
    prev_sat = _weighted_sat(prev_items) if prev_items else overall_sat
    sat_delta = round(overall_sat - prev_sat, 1)

    # Distributions
    sent_counts = {"positive": 0, "neutral": 0, "negative": 0}
    sev_counts = {"low": 0, "medium": 0, "high": 0, "critical": 0}
    type_buckets: Dict[str, Dict[str, Any]] = {
        k: {"content_type": k, "label": CONTENT_TYPE_LABELS[k], "count": 0, "sat_sum": 0.0, "w_sum": 0.0, "neg_count": 0, "high_crit": 0, "weight": source_weights.get(k, 1.0)}
        for k in ("news", "official_gov", "complaint", "suggestion")
    }
    daily_buckets: Dict[str, Dict[str, Any]] = defaultdict(
        lambda: {"positive": 0, "neutral": 0, "negative": 0, "sat_w_sum": 0.0, "w_sum": 0.0, "moral_w_sum": 0.0, "moral_w": 0.0, "volume": 0}
    )
    kw_counter: Counter = Counter()

    total_moral_w_sum = 0.0
    total_moral_w = 0.0

    for it in curr_items:
        sent_counts[it["sentiment"]] = sent_counts.get(it["sentiment"], 0) + 1
        sev_counts[it["severity_level"]] = sev_counts.get(it["severity_level"], 0) + 1

        tb = type_buckets.get(it["content_type"])
        if tb:
            tb["count"] += 1
            tb["sat_sum"] += it["satisfaction_index"] * it["weight"]
            tb["w_sum"] += it["weight"]
            if it["sentiment"] == "negative":
                tb["neg_count"] += 1
            if it["severity_level"] in ("high", "critical"):
                tb["high_crit"] += 1

        db = daily_buckets[it["date"]]
        db[it["sentiment"]] += 1
        db["sat_w_sum"] += it["satisfaction_index"] * it["weight"]
        db["w_sum"] += it["weight"]
        db["volume"] += 1

        for dim_key, _ in DIMENSIONS:
            for val in extract_eval_dimension_scores(it["eval"], dim_key):
                db["moral_w_sum"] += val * it["weight"]
                db["moral_w"] += it["weight"]
                total_moral_w_sum += val * it["weight"]
                total_moral_w += it["weight"]

        for kw in (getattr(it["eval"], "nlp_keywords", None) or []):
            if kw:
                kw_counter[str(kw)] += 1

    total = len(curr_items)
    sent_pct = {
        k: round((v / total) * 100.0, 1) if total > 0 else 0.0
        for k, v in sent_counts.items()
    }
    sev_pct = {
        k: round((v / total) * 100.0, 1) if total > 0 else 0.0
        for k, v in sev_counts.items()
    }

    # Composite Social Signal Index (0-100):
    # 55% Weighted Moral Index (converted 0-5 -> 0-100) + 35% Satisfaction Index + 10% Stability (100 - high/critical%)
    moral_0_5 = score_to_5_scale(total_moral_w_sum / total_moral_w) if total_moral_w > 0 else 2.50
    moral_0_100 = (moral_0_5 / 5.0) * 100.0
    high_crit_count = sev_counts["high"] + sev_counts["critical"]
    high_crit_pct = (high_crit_count / total) * 100.0 if total > 0 else 0.0
    stability_score = max(0.0, 100.0 - high_crit_pct)
    social_signal_index = round(0.55 * moral_0_100 + 0.35 * overall_sat + 0.10 * stability_score, 1)

    source_breakdown = []
    for k in ("official_gov", "news", "complaint", "suggestion"):
        tb = type_buckets[k]
        avg_sat = round(tb["sat_sum"] / tb["w_sum"], 1) if tb["w_sum"] > 0 else 50.0
        neg_rate = round((tb["neg_count"] / tb["count"]) * 100.0, 1) if tb["count"] > 0 else 0.0
        source_breakdown.append({
            "content_type": k,
            "label": tb["label"],
            "count": tb["count"],
            "avg_satisfaction": avg_sat,
            "negative_rate": neg_rate,
            "high_critical_count": tb["high_crit"],
            "weight": tb["weight"],
        })

    # Build continuous timeseries for requested window (capped neatly to available dates or last min(days, 30) days)
    today = date.today()
    start_d = today - timedelta(days=min(days - 1, 89))
    timeseries = []
    d_cursor = start_d
    while d_cursor <= today:
        d_str = d_cursor.isoformat()
        db = daily_buckets.get(d_str)
        if db and db["volume"] > 0:
            sat_val = round(db["sat_w_sum"] / db["w_sum"], 1) if db["w_sum"] > 0 else 50.0
            m_val = score_to_5_scale(db["moral_w_sum"] / db["moral_w"]) if db["moral_w"] > 0 else 2.50
            timeseries.append({
                "date": d_str,
                "satisfaction_index": sat_val,
                "moral_index_5": m_val,
                "positive": db["positive"],
                "neutral": db["neutral"],
                "negative": db["negative"],
                "volume": db["volume"],
            })
        elif d_str in daily_buckets or days <= 30:
            timeseries.append({
                "date": d_str,
                "satisfaction_index": 50.0,
                "moral_index_5": 2.50,
                "positive": 0,
                "neutral": 0,
                "negative": 0,
                "volume": 0,
            })
        d_cursor += timedelta(days=1)

    return {
        "days": days,
        "content_type": content_type,
        "province": province,
        "total_items": total,
        "satisfaction_index": overall_sat,
        "satisfaction_delta": sat_delta,
        "social_signal_index": social_signal_index,
        "moral_index_5": moral_0_5,
        "formula_note": "Social Signal (0–100) = 0.55×(ดัชนีคุณธรรม×20) + 0.35×ความพึงพอใจ + 0.10×(100−%เคสระดับสูง/วิกฤต)",
        "source_weights": source_weights,
        "sentiment_counts": sent_counts,
        "sentiment_pct": sent_pct,
        "severity_counts": sev_counts,
        "severity_pct": sev_pct,
        "high_critical_count": high_crit_count,
        "source_breakdown": source_breakdown,
        "timeseries": timeseries,
        "top_keywords": [{"keyword": k, "count": c} for k, c in kw_counter.most_common(12)],
    }
