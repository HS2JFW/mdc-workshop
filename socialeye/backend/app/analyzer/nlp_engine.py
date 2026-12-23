"""Hybrid Thai NLP engine powered by PyThaiNLP.

Provides tokenization, keyword extraction, rule-based sentiment/satisfaction scoring,
content type classification (news | official_gov | complaint | suggestion),
severity grading (low | medium | high | critical), extractive summarization,
and fallback 5-virtue heuristic scoring when the LLM gateway is unavailable.
"""
from collections import Counter
import re
from typing import Any, Dict, List, Optional, Tuple
from urllib.parse import urlparse

from app.analyzer.provinces import extract_provinces

try:
    from pythainlp.tokenize import word_tokenize as _pythai_tokenize
    from pythainlp.corpus.common import thai_stopwords as _pythai_stopwords
    PYTHAINLP_AVAILABLE = True
    THAI_STOPWORDS = set(_pythai_stopwords())
except Exception:
    PYTHAINLP_AVAILABLE = False
    THAI_STOPWORDS = {
        "และ", "หรือ", "ที่", "ซึ่ง", "ใน", "ของ", "กับ", "ให้", "ได้", "เป็น",
        "มี", "ไม่", "จาก", "โดย", "เพื่อ", "การ", "ความ", "นี้", "นั้น", "อยู่",
        "จะ", "แล้ว", "ก็", "แต่", "ว่า", "ทั้ง", "ยัง", "เมื่อ", "ต่อ", "ถึง",
    }

EXTRA_STOPWORDS = {
    "ข่าว", "วันนี้", "ล่าสุด", "รายงาน", "ระบุ", "เปิดเผย", "กล่าว", "พบ",
    "เกิด", "เรื่อง", "ผ่าน", "ด้าน", "ทาง", "แห่ง", "ราย", "คน", "ปี", "เดือน",
    "วัน", "บาท", "ครั้ง", "ภาพ", "คลิป", "แชร์", "โซเชียล", "ออนไลน์", "http",
    "https", "www", "com", "th", "co", "or", "go", "net", "amp", "quot", "nbsp",
}
STOPWORDS = THAI_STOPWORDS | EXTRA_STOPWORDS

VALID_CONTENT_TYPES = ("news", "official_gov", "complaint", "suggestion")
VALID_SENTIMENTS = ("positive", "neutral", "negative")
VALID_SEVERITIES = ("low", "medium", "high", "critical")

CONTENT_TYPE_TO_SOURCE_CATEGORY = {
    "news": "news_media",
    "official_gov": "official_gov",
    "complaint": "complaint",
    "suggestion": "suggestion",
}

CONTENT_TYPE_LABELS_TH = {
    "news": "ข่าวสารที่น่าเชื่อถือ",
    "official_gov": "เว็บไซต์ทางการราชการ",
    "complaint": "ข้อร้องเรียน",
    "suggestion": "ข้อเสนอแนะ",
}

POSITIVE_LEXICON = {
    "ชื่นชม", "ขอบคุณ", "ยอดเยี่ยม", "ดีมาก", "พอใจ", "ประทับใจ", "ช่วยเหลือ",
    "จิตอาสา", "ซื่อสัตย์", "โปร่งใส", "สุจริต", "พอเพียง", "สำเร็จ", "ต้นแบบ",
    "กตัญญู", "บริจาค", "ปลอดภัย", "พัฒนา", "ส่งเสริม", "แก้ไขเรียบร้อย", "รวดเร็ว",
    "เป็นธรรม", "น่าเชื่อถือ", "เสียสละ", "ร่วมมือ", "ยกย่อง", "รางวัล", "ดีขึ้น",
    "ภูมิใจ", "สนับสนุน", "สร้างสรรค์", "ยั่งยืน", "คุ้มค่า", "ปลดหนี้", "ออมเงิน",
    "รักษา", "กู้ภัย", "รณรงค์", "ดูแล", "ตอบแทน", "เกื้อกูล", "มีน้ำใจ",
}

NEGATIVE_LEXICON = {
    "ทุจริต", "คอร์รัปชัน", "โกง", "สินบน", "ฮั้ว", "ยักยอก", "ฉ้อโกง", "หลอกลวง",
    "แชร์ลูกโซ่", "ร้องเรียน", "เดือดร้อน", "ล่าช้า", "ไม่พอใจ", "ผิดหวัง", "แย่มาก",
    "เสียหาย", "อันตราย", "รุนแรง", "เมาแล้วขับ", "ชนแล้วหนี", "อุบัติเหตุ", "เสียชีวิต",
    "บาดเจ็บ", "ทำร้าย", "ทอดทิ้ง", "เนรคุณ", "ขโมย", "ลักทรัพย์", "ค้ายา", "ยาเสพติด",
    "ฝ่าฝืน", "ละเมิด", "ละเลย", "เพิกเฉย", "เห็นแก่ตัว", "ฟุ่มเฟือย", "กักตุน",
    "โก่งราคา", "มิจฉาชีพ", "คอลเซ็นเตอร์", "ข่าวปลอม", "บิดเบือน", "เอาเปรียบ",
    "ไม่โปร่งใส", "เลือกปฏิบัติ", "ข่มขู่", "คุกคาม", "ขัดขวาง", "บกพร่อง", "สกปรก",
    "น้ำท่วมขัง", "ชำรุด", "ไฟดับ", "ไม่มีประสิทธิภาพ", "เมินเฉย", "ตกหล่น",
}

CRITICAL_CUES = {
    "เสียชีวิต", "ฆาตกรรม", "พยายามฆ่า", "อาคารถล่ม", "ทุจริตเชิงโครงสร้าง", "สินบน",
    "คอร์รัปชัน", "ฮั้วประมูล", "พันล้าน", "ร้อยล้าน", "แชร์ลูกโซ่", "คอลเซ็นเตอร์",
    "ทำร้ายร่างกายพ่อ", "ทำร้ายพ่อ", "ทำร้ายแม่", "ทอดทิ้งคุณยาย", "ทารุณ", "สารพิษ",
    "ฉ้อโกงประชาชน", "ขวางรถพยาบาล", "เมาแล้วขับชน", "จับกุมเครือข่าย", "วิกฤต",
}

HIGH_CUES = {
    "ยักยอก", "ฉ้อโกง", "บาดเจ็บสาหัส", "ฝ่าฝืน", "จับกุม", "ดำเนินคดี", "ป.ป.ช.",
    "ป.ป.ท.", "ดีเอสไอ", "ร้องเรียนเร่งด่วน", "อันตราย", "เดือดร้อนหนัก", "น้ำท่วม",
    "ไฟไหม้", "หลอกลวง", "ไม่โปร่งใส", "ฮั้ว", "กักตุน", "โก่งราคา", "ภัยคุกคาม",
}

MEDIUM_CUES = {
    "ล่าช้า", "ร้องเรียน", "ไม่พอใจ", "ปัญหา", "ชำรุด", "บกพร่อง", "ควรแก้ไข",
    "ปรับปรุง", "ตรวจสอบ", "ตักเตือน", "ละเลย", "ประมาท", "ฝ่าไฟแดง", "ทิ้งขยะ",
}

COMPLAINT_CUES = (
    "ร้องเรียน", "ขอความช่วยเหลือ", "เดือดร้อน", "แจ้งปัญหา", "ไม่ได้รับความเป็นธรรม",
    "เจ้าหน้าที่ไม่สนใจ", "ล่าช้ามาก", "ชำรุด", "ขอให้ตรวจสอบ", "ร้องทุกข์",
    "แจ้งเบาะแส", "ได้รับผลกระทบ", "บริการแย่", "เก็บเงินเกิน", "เลือกปฏิบัติ",
)

SUGGESTION_CUES = (
    "ข้อเสนอแนะ", "เสนอให้", "ควรเพิ่ม", "ควรปรับปรุง", "ขอเสนอ", "อยากให้",
    "แนวทางพัฒนา", "แนะนำให้", "ควรเปิด", "ควรจัด", "ความคิดเห็นเสนอ",
    "เสียงสะท้อน", "ข้อคิดเห็น", "เสนอแนะเชิงนโยบาย",
)

OFFICIAL_GOV_CUES = (
    "ราชกิจจานุเบกษา", "แถลงการณ์", "ประกาศกระทรวง", "กรมประชาสัมพันธ์",
    "สำนักงาน ป.ป.ช.", "ศูนย์คุณธรรม", "คณะรัฐมนตรี", "ครม.", "มติ ครม.",
    "คำสั่งกระทรวง", "ระเบียบสำนักนายกรัฐมนตรี", "รายงานประจำปี", "ประชาสัมพันธ์โครงการ",
)

OFFICIAL_GOV_DOMAINS = (".go.th", "moralcenter.or.th", "nacc.go.th", "pacc.go.th", "prd.go.th", "opdc.go.th")

VIRTUE_LEXICONS: Dict[str, Tuple[Tuple[str, ...], Tuple[str, ...]]] = {
    "sufficiency": (
        ("พอเพียง", "เศรษฐกิจพอเพียง", "ทฤษฎีใหม่", "เกษตรผสมผสาน", "ประหยัด", "ออมเงิน", "ปลดหนี้", "พึ่งพาตนเอง", "ยั่งยืน", "esg", "zero waste", "ลดรายจ่าย"),
        ("ฟุ่มเฟือย", "หนี้เกินตัว", "กักตุน", "โก่งราคา", "แชร์ลูกโซ่", "พนันออนไลน์", "โลภ"),
    ),
    "discipline": (
        ("มีวินัย", "วินัยจราจร", "สวมหมวกนิรภัย", "เคารพกฎหมาย", "คัดแยกขยะ", "ปฏิบัติตามกฎ", "จรรยาบรรณ", "มาตรฐานความปลอดภัย", "ตรงต่อเวลา", "รับผิดชอบ"),
        ("เมาแล้วขับ", "ฝ่าฝืน", "ละเมิดกฎ", "น้ำหนักเกิน", "ชนแล้วหนี", "ฝ่าไฟแดง", "ประมาท", "ทิ้งขยะ", "ละเลยหน้าที่", "ผิดกฎหมาย"),
    ),
    "integrity": (
        ("สุจริต", "ซื่อสัตย์", "โปร่งใส", "เป็นธรรม", "เปิดโปงทุจริต", "ปฏิเสธสินบน", "คืนเงิน", "คืนของ", "ตรวจสอบข้อเท็จจริง", "ตรวจสอบทุจริต", "whistleblower"),
        ("ทุจริต", "คอร์รัปชัน", "สินบน", "ฮั้ว", "ยักยอก", "ฉ้อโกง", "หลอกลวง", "คอลเซ็นเตอร์", "ข่าวปลอม", "ปลอมแปลง", "ลักทรัพย์", "โกง"),
    ),
    "public_mind": (
        ("จิตอาสา", "อาสาสมัคร", "กู้ภัย", "บริจาคเลือด", "บริจาค", "ช่วยเหลือผู้ประสบภัย", "แบ่งปัน", "สาธารณประโยชน์", "พลเมืองดี", "ปลูกป่า", "เก็บขยะ", "แจกอาหาร"),
        ("ขวางรถพยาบาล", "ซ้ำเติม", "แอบอ้างรับบริจาค", "นิ่งดูดาย", "เห็นแก่ตัว", "เบียดเบียนส่วนรวม"),
    ),
    "gratitude": (
        ("กตัญญู", "กตเวที", "ดูแลพ่อแม่", "ผู้สูงอายุ", "ไหว้ครู", "ศิษย์เก่า", "ตอบแทนคุณ", "บ้านเกิด", "ผู้มีพระคุณ", "รำลึก", "วันแม่", "วันพ่อ"),
        ("ทอดทิ้ง", "เนรคุณ", "ทำร้ายพ่อ", "ทำร้ายแม่", "ทำร้ายบุพการี", "ละเลยผู้สูงอายุ", "ทำลายโบราณสถาน"),
    ),
}


def tokenize_thai(text: str) -> List[str]:
    clean = re.sub(r"<[^>]+>", " ", text or "")
    clean = re.sub(r"https?://\S+", " ", clean)
    if PYTHAINLP_AVAILABLE:
        return [tok.strip() for tok in _pythai_tokenize(clean, engine="newmm", keep_whitespace=False) if tok.strip()]
    return re.findall(r"[\u0E00-\u0E7F]{2,}|[A-Za-z0-9]{2,}", clean)


def extract_keywords(text: str, top_k: int = 8) -> List[str]:
    tokens = tokenize_thai(text)
    filtered = []
    for tok in tokens:
        low = tok.lower()
        if low in STOPWORDS:
            continue
        if len(tok) < 2:
            continue
        if re.fullmatch(r"[\d\W_]+", tok):
            continue
        filtered.append(tok)
    counts = Counter(filtered)
    return [w for w, _ in counts.most_common(top_k)]


def summarize_text(title: str, text: str, max_chars: int = 220) -> str:
    body = re.sub(r"<[^>]+>", " ", text or "")
    body = re.sub(r"\s+", " ", body).strip()
    clean_title = re.sub(r"\s+", " ", (title or "")).strip()
    if not body or body == clean_title:
        return clean_title[:max_chars]
    # Remove duplicated leading title
    if clean_title and body.startswith(clean_title):
        body = body[len(clean_title):].lstrip(" .:-–—")
    candidate = f"{clean_title}: {body}" if clean_title and body else (clean_title or body)
    if len(candidate) <= max_chars:
        return candidate
    return candidate[: max_chars - 1].rstrip() + "…"


def classify_content_type(
    title: str,
    text: str,
    url: str = "",
    source: str = "",
    hint: Optional[str] = None,
) -> str:
    if hint and hint in VALID_CONTENT_TYPES:
        return hint

    low_url = (url or "").lower()
    low_src = (source or "").lower()
    combined = f"{title} {text}"

    # Check domain for official government websites
    try:
        host = urlparse(low_url).netloc
    except Exception:
        host = ""
    if any(dom in host or dom in low_url or dom in low_src for dom in OFFICIAL_GOV_DOMAINS):
        return "official_gov"
    if "site:" in low_url and "go.th" in low_url:
        return "official_gov"

    if any(cue in combined for cue in COMPLAINT_CUES):
        return "complaint"
    if any(cue in combined for cue in SUGGESTION_CUES):
        return "suggestion"
    if any(cue in combined for cue in OFFICIAL_GOV_CUES):
        return "official_gov"
    return "news"


def analyze_sentiment(text: str) -> Tuple[str, float, float]:
    """Returns (sentiment, sentiment_score[-1..1], satisfaction_index[0..100])."""
    combined = (text or "").lower()
    pos_hits = sum(1 for kw in POSITIVE_LEXICON if kw in combined)
    neg_hits = sum(1 for kw in NEGATIVE_LEXICON if kw in combined)

    total = pos_hits + neg_hits
    if total == 0:
        return "neutral", 0.0, 50.0

    raw_score = (pos_hits - neg_hits) / max(2, total)
    score = max(-1.0, min(1.0, round(raw_score, 3)))
    if score >= 0.15:
        label = "positive"
    elif score <= -0.15:
        label = "negative"
    else:
        label = "neutral"

    satisfaction = round(((score + 1.0) / 2.0) * 100.0, 1)
    return label, score, max(0.0, min(100.0, satisfaction))


def classify_severity(
    text: str,
    sentiment: str,
    moral_scores: Optional[Dict[str, Optional[float]]] = None,
    reach: int = 1000,
) -> str:
    combined = (text or "").lower()
    min_moral = 0.0
    if moral_scores:
        vals = [float(v) for v in moral_scores.values() if isinstance(v, (int, float))]
        if vals:
            min_moral = min(vals)

    is_negative_or_mixed = sentiment != "positive" or min_moral < 0
    if min_moral <= -2.0 or (is_negative_or_mixed and any(c in combined for c in CRITICAL_CUES)):
        return "critical"
    if (min_moral <= -1.0 and reach >= 5000) or (is_negative_or_mixed and any(c in combined for c in HIGH_CUES)):
        return "high"
    if min_moral <= -1.0 or sentiment == "negative" or (is_negative_or_mixed and any(c in combined for c in MEDIUM_CUES)):
        return "medium"
    return "low"


def _derive_moral_heuristics(title: str, text: str) -> Dict[str, Dict[str, Any]]:
    combined = f"{title} {text}".lower()
    out: Dict[str, Dict[str, Any]] = {}
    for dim_key, (pos_kws, neg_kws) in VIRTUE_LEXICONS.items():
        pos_matches = [kw for kw in pos_kws if kw in combined]
        neg_matches = [kw for kw in neg_kws if kw in combined]
        if neg_matches and len(neg_matches) >= len(pos_matches):
            sc = -2 if (any(c in combined for c in CRITICAL_CUES) or len(neg_matches) >= 2) else -1
            out[dim_key] = {
                "relevant": True,
                "score": sc,
                "rationale": f"PyThaiNLP lexicon ตรวจพบคำบ่งชี้เชิงลบ: {', '.join(neg_matches[:3])}",
            }
        elif pos_matches:
            sc = 2 if len(pos_matches) >= 2 else 1
            out[dim_key] = {
                "relevant": True,
                "score": sc,
                "rationale": f"PyThaiNLP lexicon ตรวจพบคำบ่งชี้เชิงบวก: {', '.join(pos_matches[:3])}",
            }
        else:
            out[dim_key] = {"relevant": False, "score": None, "rationale": ""}
    return out


def analyze_with_pythainlp_fallback(
    title: str,
    text: str,
    url: str = "",
    source: str = "",
    content_type_hint: Optional[str] = None,
    reach: int = 1000,
    error_reason: Optional[str] = None,
) -> Dict[str, Any]:
    combined = f"{title} {text}"
    provs = extract_provinces(combined)
    prov = provs[0] if len(provs) == 1 else ("หลายจังหวัด" if len(provs) > 1 else "ระดับประเทศ")
    virtues = _derive_moral_heuristics(title, text)
    moral_scalars = {k: v["score"] for k, v in virtues.items()}
    ctype = classify_content_type(title, text, url=url, source=source, hint=content_type_hint)
    sent_label, sent_score, sat_idx = analyze_sentiment(combined)
    severity = classify_severity(combined, sent_label, moral_scalars, reach=reach)
    keywords = extract_keywords(combined, top_k=8)
    summary = summarize_text(title, text)

    flags: List[str] = []
    if error_reason:
        flags.append("nlp_fallback")
    if not any(v["relevant"] for v in virtues.values()):
        flags.append("general_signal")

    return {
        "is_thai_domestic": True,
        "news_summary": summary,
        "content_type": ctype,
        "sentiment": sent_label,
        "sentiment_score": sent_score,
        "satisfaction_index": sat_idx,
        "severity_level": severity,
        "nlp_keywords": keywords,
        "analysis_engine": "pythainlp_fallback",
        "evidence_quote": summary[:160],
        "province": prov,
        "provinces": provs,
        "flags": flags,
        **virtues,
    }


def enrich_evaluation(
    parsed: Dict[str, Any],
    title: str,
    text: str,
    url: str = "",
    source: str = "",
    content_type_hint: Optional[str] = None,
    reach: int = 1000,
) -> Dict[str, Any]:
    """Normalizes LLM output and enriches it with PyThaiNLP keywords, sentiment, satisfaction, severity, and content_type."""
    combined = f"{title} {text}"
    keywords = extract_keywords(combined, top_k=8)
    moral_scalars = {
        k: (parsed.get(k) or {}).get("score")
        for k in ("sufficiency", "discipline", "integrity", "public_mind", "gratitude")
    }

    # Content type (explicit hint wins; else LLM if valid; else PyThaiNLP classifier)
    llm_ctype = str(parsed.get("content_type") or "").strip().lower()
    if content_type_hint in VALID_CONTENT_TYPES:
        ctype = content_type_hint
    elif llm_ctype in VALID_CONTENT_TYPES:
        ctype = llm_ctype
    else:
        ctype = classify_content_type(title, text, url=url, source=source)

    # Sentiment & score
    nlp_sent, nlp_score, nlp_sat = analyze_sentiment(combined)
    llm_sent = str(parsed.get("sentiment") or "").strip().lower()
    raw_sent_score = parsed.get("sentiment_score")
    if isinstance(raw_sent_score, (int, float)):
        sent_score = max(-1.0, min(1.0, round(float(raw_sent_score), 3)))
    else:
        # Blend moral scalar average with lexicon score when LLM omitted sentiment_score
        valid_m = [float(v) for v in moral_scalars.values() if isinstance(v, (int, float))]
        if valid_m:
            m_norm = sum(valid_m) / (len(valid_m) * 2.0)
            sent_score = max(-1.0, min(1.0, round(0.65 * m_norm + 0.35 * nlp_score, 3)))
        else:
            sent_score = nlp_score

    if llm_sent in VALID_SENTIMENTS:
        sentiment = llm_sent
    else:
        sentiment = "positive" if sent_score >= 0.15 else ("negative" if sent_score <= -0.15 else "neutral")

    raw_sat = parsed.get("satisfaction_index")
    if isinstance(raw_sat, (int, float)):
        sat_idx = max(0.0, min(100.0, round(float(raw_sat), 1)))
    else:
        sat_idx = max(0.0, min(100.0, round(((sent_score + 1.0) / 2.0) * 100.0, 1)))

    # Severity level
    llm_sev = str(parsed.get("severity_level") or "").strip().lower()
    computed_sev = classify_severity(combined, sentiment, moral_scalars, reach=reach)
    if llm_sev in VALID_SEVERITIES:
        order = {"low": 0, "medium": 1, "high": 2, "critical": 3}
        severity = llm_sev if order[llm_sev] >= order[computed_sev] else computed_sev
    else:
        severity = computed_sev

    parsed["content_type"] = ctype
    parsed["sentiment"] = sentiment
    parsed["sentiment_score"] = sent_score
    parsed["satisfaction_index"] = sat_idx
    parsed["severity_level"] = severity
    parsed["nlp_keywords"] = keywords
    parsed["analysis_engine"] = "hybrid" if PYTHAINLP_AVAILABLE else "llm"
    if not parsed.get("news_summary"):
        parsed["news_summary"] = summarize_text(title, text)
    return parsed
