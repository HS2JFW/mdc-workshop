import json
import re
import httpx
from typing import Dict, Any, Optional
from sqlalchemy.ext.asyncio import AsyncSession
from app.config import settings
from app.analyzer.provinces import extract_province, extract_provinces, normalize_provinces
from app.analyzer.few_shot import get_dynamic_few_shot_prompt
from app.analyzer.nlp_engine import enrich_evaluation, analyze_with_pythainlp_fallback

SCORING_JSON_SCHEMA = """# Output JSON Schema
ประเมินเฉพาะข่าว/เหตุการณ์ที่เกิดขึ้นในประเทศไทยหรือเกี่ยวข้องกับสังคมไทยโดยตรง (หากเป็นข่าวต่างประเทศล้วนที่ไม่เกี่ยวกับไทย ให้กำหนด "is_thai_domestic": false และใส่คะแนนเป็น 0 ทั้งหมด)
ตอบกลับเป็น JSON ที่ถูกต้องตาม Schema ด้านล่างเท่านั้น ห้ามมีข้อความอธิบายอื่นนอกเหนือจาก JSON:
{
  "is_thai_domestic": true,
  "content_type": "news | official_gov | complaint | suggestion",
  "sentiment": "positive | neutral | negative",
  "sentiment_score": 0.0,
  "satisfaction_index": 50.0,
  "severity_level": "low | medium | high | critical",
  "news_summary": "สรุปใจความสำคัญของข่าวหรือเรื่องสั้นๆ 1-2 ประโยค",
  "provinces": ["รายชื่อจังหวัดในประเทศไทยทั้งหมดที่เกี่ยวข้องในข่าว เช่น ['เชียงใหม่', 'ลำพูน'] ถ้าไม่ระบุจังหวัดเฉพาะให้ตอบ []"],
  "province": "ชื่อจังหวัดหลักที่เกิดเหตุ (ถ้ามีหลายจังหวัดให้ระบุจังหวัดแรก หรือถ้าไม่ระบุให้ตอบ 'ระดับประเทศ')",
  "flags": ["satire", "unverified", "opinion"],
  "overall_virtues": {
    "sufficiency": { "has_positive": false, "has_negative": false, "max_positive": 0, "min_negative": 0 },
    "discipline": { "has_positive": false, "has_negative": false, "max_positive": 0, "min_negative": 0 },
    "integrity": { "has_positive": false, "has_negative": false, "max_positive": 0, "min_negative": 0 },
    "public_mind": { "has_positive": false, "has_negative": false, "max_positive": 0, "min_negative": 0 },
    "gratitude": { "has_positive": false, "has_negative": false, "max_positive": 0, "min_negative": 0 }
  },
  "entity_evaluations": [
    {
      "entity_name": "ชื่อบุคคล กลุ่มคน หรือองค์กรที่กระทำการในข่าว",
      "role_in_news": "บทบาทในข่าว เช่น ผู้ต้องหา, พลเมืองดี, เจ้าหน้าที่รัฐ, บริษัทเอกชน",
      "scores": {
        "sufficiency": { "score": 0, "evidence": null, "reasoning": null },
        "discipline": { "score": 0, "evidence": null, "reasoning": null },
        "integrity": { "score": 0, "evidence": null, "reasoning": null },
        "public_mind": { "score": 0, "evidence": null, "reasoning": null },
        "gratitude": { "score": 0, "evidence": null, "reasoning": null }
      }
    }
  ]
}"""

DIMENSIONS_KEYS = ("sufficiency", "discipline", "integrity", "public_mind", "gratitude")


def _normalize_entity_scoring(parsed: Dict[str, Any], title: str, text: str) -> Dict[str, Any]:
    """Ensures backward-compatible scalar summary fields alongside Entity-Level outputs."""
    if parsed.get("is_thai_domestic") is False:
        for dim in DIMENSIONS_KEYS:
            parsed[dim] = {"relevant": False, "score": None, "rationale": "ข่าวต่างประเทศ"}
        parsed["entity_evaluations"] = []
        parsed["flags"] = parsed.get("flags") if isinstance(parsed.get("flags"), list) else []
        parsed["province"] = "ระดับประเทศ"
        parsed["provinces"] = []
        return parsed

    entities = parsed.get("entity_evaluations") or []
    overall = parsed.get("overall_virtues") or {}
    first_evidence = None

    for dim in DIMENSIONS_KEYS:
        entity_scores = []
        entity_reasons = []
        for ent in entities:
            sc_obj = (ent.get("scores") or {}).get(dim) or {}
            val = sc_obj.get("score")
            if isinstance(val, (int, float)) and val != 0:
                entity_scores.append(int(val))
                ev = sc_obj.get("evidence")
                rs = sc_obj.get("reasoning")
                if ev and not first_evidence:
                    first_evidence = ev
                if rs:
                    entity_reasons.append(f"{ent.get('entity_name', 'ผู้เกี่ยวข้อง')}: {rs}")

        ov_dim = overall.get(dim) or {}
        if not entity_scores:
            # Fallback to overall_virtues if entity list omitted a dimension
            pos = ov_dim.get("max_positive") or 0
            neg = ov_dim.get("min_negative") or 0
            if neg < 0:
                entity_scores.append(int(neg))
            if pos > 0:
                entity_scores.append(int(pos))

        if entity_scores:
            # Summary scalar on Evaluation row: average non-zero entity scores rounded, preserving negative signal
            avg_val = round(sum(entity_scores) / len(entity_scores))
            if avg_val == 0 and any(v < 0 for v in entity_scores):
                avg_val = min(entity_scores)
            parsed[dim] = {
                "relevant": True,
                "score": avg_val,
                "rationale": " | ".join(entity_reasons[:2]),
            }
        else:
            parsed[dim] = {"relevant": False, "score": None, "rationale": ""}

    if not parsed.get("evidence_quote"):
        parsed["evidence_quote"] = first_evidence or parsed.get("news_summary") or title[:120]

    raw_provs = parsed.get("provinces") if isinstance(parsed.get("provinces"), list) else []
    if parsed.get("province") and parsed.get("province") not in ("ระดับประเทศ", "หลายจังหวัด"):
        raw_provs = [parsed["province"]] + list(raw_provs)
    norm_provs = normalize_provinces(raw_provs, fallback_text=f"{title} {text}")
    parsed["provinces"] = norm_provs
    if len(norm_provs) == 1:
        parsed["province"] = norm_provs[0]
    elif len(norm_provs) > 1:
        parsed["province"] = "หลายจังหวัด"
    else:
        parsed["province"] = "ระดับประเทศ"

    if not isinstance(parsed.get("flags"), list):
        parsed["flags"] = []
    return parsed

async def evaluate_content_with_llm(
    title: str,
    text: str,
    session: Optional[AsyncSession] = None,
    url: str = "",
    source: str = "",
    content_type_hint: Optional[str] = None,
    reach: int = 1000,
) -> Dict[str, Any]:
    """Calls LiteLLM with dynamic few-shot in-context learning + PyThaiNLP hybrid enrichment/fallback."""
    few_shot_block = ""
    if session:
        try:
            few_shot_block = await get_dynamic_few_shot_prompt(session, f"{title} {text}")
        except Exception as e:
            print(f"[Scoring] Few-shot retrieval notice: {e}")

    from app.settings_service import get_llm_config, get_ai_prompts_and_rubric, format_rubric_text

    llm_cfg = await get_llm_config(session)
    if not llm_cfg.get("api_key"):
        return analyze_with_pythainlp_fallback(
            title,
            text,
            url=url,
            source=source,
            content_type_hint=content_type_hint,
            reach=reach,
            error_reason="no_api_key",
        )

    ai_cfg = await get_ai_prompts_and_rubric(session)
    system_prompt = (
        f"{ai_cfg['prompt_scoring']}\n\n"
        f"{format_rubric_text(ai_cfg['moral_rubric'])}\n\n"
        f"{SCORING_JSON_SCHEMA}"
    )
    prompt = f"{few_shot_block}\nหัวข้อที่จะประเมิน: {title}\n\nเนื้อหา:\n{text[:1500]}"
    
    headers = {
        "Authorization": f"Bearer {llm_cfg['api_key']}",
        "Content-Type": "application/json; charset=utf-8"
    }
    
    body = {
        "model": llm_cfg["model"],
        "messages": [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": prompt}
        ],
        "temperature": 0.1,
        "max_tokens": 900
    }

    endpoint_url = f"{llm_cfg['endpoint']}/chat/completions"

    async with httpx.AsyncClient(timeout=45.0) as client:
        try:
            response = await client.post(endpoint_url, headers=headers, json=body)
            response.raise_for_status()
            data = response.json()
            content = data["choices"][0]["message"]["content"]
            
            # Extract JSON block
            json_match = re.search(r'\{.*\}', content, re.DOTALL)
            if json_match:
                parsed = json.loads(json_match.group(0))
            else:
                parsed = json.loads(content)

            if "entity_evaluations" in parsed or "overall_virtues" in parsed:
                normalized = _normalize_entity_scoring(parsed, title, text)
                if normalized.get("is_thai_domestic") is False:
                    return normalized
                return enrich_evaluation(
                    normalized,
                    title,
                    text,
                    url=url,
                    source=source,
                    content_type_hint=content_type_hint,
                    reach=reach,
                )

            # Fallback province if needed
            raw_provs = parsed.get("provinces") if isinstance(parsed.get("provinces"), list) else []
            if parsed.get("province") and parsed.get("province") not in ("ระดับประเทศ", "หลายจังหวัด"):
                raw_provs = [parsed["province"]] + list(raw_provs)
            norm_provs = normalize_provinces(raw_provs, fallback_text=f"{title} {text}")
            parsed["provinces"] = norm_provs
            if len(norm_provs) == 1:
                parsed["province"] = norm_provs[0]
            elif len(norm_provs) > 1:
                parsed["province"] = "หลายจังหวัด"
            else:
                parsed["province"] = "ระดับประเทศ"

            return enrich_evaluation(
                parsed,
                title,
                text,
                url=url,
                source=source,
                content_type_hint=content_type_hint,
                reach=reach,
            )
        except Exception as e:
            return analyze_with_pythainlp_fallback(
                title,
                text,
                url=url,
                source=source,
                content_type_hint=content_type_hint,
                reach=reach,
                error_reason=str(e),
            )
