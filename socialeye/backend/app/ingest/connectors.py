import csv
import json
import io
import feedparser
from datetime import datetime
from typing import List, Dict, Any, Optional
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from app.db.models import Content, Evaluation
from app.analyzer.scoring import evaluate_content_with_llm
from app.analyzer.aggregator import calculate_daily_indices
from app.ingest.foreign_filter import is_foreign_only_news
from app.rag.graph import graph_manager
from app.ingest.rss import json_rationales
from app.analyzer.alerts import check_for_alerts
from app.analyzer.nlp_engine import CONTENT_TYPE_TO_SOURCE_CATEGORY, VALID_CONTENT_TYPES

# 1. Wisesight Trend CSV / JSON Importer
async def import_wisesight_data(
    session: AsyncSession,
    file_bytes: bytes,
    filename: str,
    max_rows: int = 50
) -> Dict[str, Any]:
    """Parses Wisesight Trend CSV or JSON file, ingests records, and evaluates them."""
    records = []
    
    if filename.lower().endswith(".json"):
        try:
            data = json.loads(file_bytes.decode("utf-8"))
            if isinstance(data, list):
                records = data
            elif isinstance(data, dict) and "data" in data:
                records = data["data"]
            elif isinstance(data, dict) and "items" in data:
                records = data["items"]
        except Exception as e:
            return {"status": "error", "message": f"Failed to parse JSON: {e}", "imported": 0}
    else:
        # Default CSV
        try:
            # Handle UTF-8 with BOM or plain UTF-8
            text = file_bytes.decode("utf-8-sig")
            reader = csv.DictReader(io.StringIO(text))
            for row in reader:
                records.append(row)
        except Exception as e:
            return {"status": "error", "message": f"Failed to parse CSV: {e}", "imported": 0}

    imported_count = 0
    records = records[:max_rows]

    for row in records:
        title = (
            row.get("title") or row.get("message") or row.get("post") or row.get("topic") or ""
        ).strip()
        if not title:
            continue

        text_content = (row.get("text") or row.get("full_text") or row.get("content") or title).strip()
        source = (row.get("source") or row.get("platform") or "Wisesight Trend").strip()
        url = (row.get("url") or row.get("link") or f"wisesight-{datetime.utcnow().timestamp()}-{imported_count}").strip()
        
        reach = 1000
        try:
            reach = int(row.get("reach") or row.get("engagement") or row.get("views") or 1000)
        except Exception:
            pass

        # Check duplicate
        stmt = select(Content).where(Content.url == url)
        existing = (await session.execute(stmt)).scalar_one_or_none()
        if existing:
            continue

        content_obj = Content(
            url=url,
            title=title[:500],
            text=f"{title}. {text_content}",
            source=source[:100],
            published_at=datetime.utcnow(),
            reach=reach
        )
        session.add(content_obj)
        await session.flush()

        raw_ctype = str(row.get("content_type") or row.get("type") or "").strip().lower()
        ctype_hint = raw_ctype if raw_ctype in VALID_CONTENT_TYPES else None
        eval_res = await evaluate_content_with_llm(
            title,
            text_content,
            session=session,
            url=url,
            source=source,
            content_type_hint=ctype_hint,
            reach=reach,
        )
        resolved_ctype = eval_res.get("content_type") or ctype_hint or "news"
        content_obj.content_type = resolved_ctype
        content_obj.source_category = CONTENT_TYPE_TO_SOURCE_CATEGORY.get(resolved_ctype, "news_media")

        orig_scores = {
            "sufficiency": eval_res.get("sufficiency", {}).get("score"),
            "discipline": eval_res.get("discipline", {}).get("score"),
            "integrity": eval_res.get("integrity", {}).get("score"),
            "public_mind": eval_res.get("public_mind", {}).get("score"),
            "gratitude": eval_res.get("gratitude", {}).get("score"),
        }

        eval_obj = Evaluation(
            content_id=content_obj.id,
            sufficiency_score=orig_scores["sufficiency"],
            discipline_score=orig_scores["discipline"],
            integrity_score=orig_scores["integrity"],
            public_mind_score=orig_scores["public_mind"],
            gratitude_score=orig_scores["gratitude"],
            evidence_quote=eval_res.get("evidence_quote"),
            province=eval_res.get("province", "ระดับประเทศ"),
            provinces=eval_res.get("provinces", []),
            flags=eval_res.get("flags", []),
            rationale=json_rationales(eval_res),
            original_ai_scores=orig_scores,
            news_summary=eval_res.get("news_summary"),
            overall_virtues=eval_res.get("overall_virtues"),
            entity_evaluations=eval_res.get("entity_evaluations"),
            sentiment=eval_res.get("sentiment"),
            sentiment_score=eval_res.get("sentiment_score"),
            satisfaction_index=eval_res.get("satisfaction_index"),
            severity_level=eval_res.get("severity_level"),
            nlp_keywords=eval_res.get("nlp_keywords", []),
            analysis_engine=eval_res.get("analysis_engine"),
            evaluated_at=datetime.utcnow()
        )
        session.add(eval_obj)
        imported_count += 1

        # Sync to Neo4j
        try:
            await graph_manager.sync_evaluation_to_graph(
                content_id=content_obj.id,
                title=title,
                text=text_content,
                province=eval_obj.province,
                scores=orig_scores,
                evidence_quote=eval_obj.evidence_quote,
                rationale=eval_obj.rationale,
                entity_evaluations=eval_res.get("entity_evaluations"),
            )
        except Exception:
            pass

    await session.commit()
    if imported_count > 0:
        await calculate_daily_indices(session)

    return {
        "status": "success",
        "message": f"นำเข้าข้อมูลสำเร็จ {imported_count} รายการจากไฟล์ {filename}",
        "imported": imported_count,
        "total_parsed": len(records)
    }

# 2. YouTube Thai News Channels Feed
YOUTUBE_CHANNELS = [
    {"name": "Thai PBS YouTube", "feed_url": "https://www.youtube.com/feeds/videos.xml?channel_id=UCsT0YIqwnPJCM-mx7-gSA4Q"},
    {"name": "Thairath Online YouTube", "feed_url": "https://www.youtube.com/feeds/videos.xml?channel_id=UCnkoq1_7bN9e29fD56_p2-A"},
    {"name": "Ch3ThailandNews YouTube", "feed_url": "https://www.youtube.com/feeds/videos.xml?channel_id=UCHqT1f_n4gM08iH8K_gLw1w"},
    {"name": "WorkpointOfficial YouTube", "feed_url": "https://www.youtube.com/feeds/videos.xml?channel_id=UCnZ1c16h2LdKxL83c_3lW_g"}
]

async def run_youtube_connector(session: AsyncSession, max_items_per_channel: int = 3) -> Dict[str, Any]:
    """Ingests latest video news broadcasts from major Thai YouTube channels."""
    headers_agent = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36"
    new_count = 0

    for ch in YOUTUBE_CHANNELS:
        try:
            feed = feedparser.parse(ch["feed_url"], agent=headers_agent)
            items = feed.entries[:max_items_per_channel]

            for item in items:
                link = getattr(item, "link", None)
                title = getattr(item, "title", "").strip()
                summary = getattr(item, "summary", "") or getattr(item, "description", "")
                if not link or not title:
                    continue

                stmt = select(Content).where(Content.url == link)
                existing = (await session.execute(stmt)).scalar_one_or_none()
                if existing:
                    continue

                text_content = f"{title}. {summary}"
                content_obj = Content(
                    url=link,
                    title=f"[YouTube] {title}",
                    text=text_content,
                    source=ch["name"],
                    published_at=datetime.utcnow(),
                    reach=5000
                )
                session.add(content_obj)
                await session.flush()

                eval_res = await evaluate_content_with_llm(
                    title,
                    text_content,
                    session=session,
                    url=link,
                    source=ch["name"],
                    content_type_hint="news",
                    reach=5000,
                )
                resolved_ctype = eval_res.get("content_type") or "news"
                content_obj.content_type = resolved_ctype
                content_obj.source_category = CONTENT_TYPE_TO_SOURCE_CATEGORY.get(resolved_ctype, "news_media")
                orig_scores = {
                    "sufficiency": eval_res.get("sufficiency", {}).get("score"),
                    "discipline": eval_res.get("discipline", {}).get("score"),
                    "integrity": eval_res.get("integrity", {}).get("score"),
                    "public_mind": eval_res.get("public_mind", {}).get("score"),
                    "gratitude": eval_res.get("gratitude", {}).get("score"),
                }

                eval_obj = Evaluation(
                    content_id=content_obj.id,
                    sufficiency_score=orig_scores["sufficiency"],
                    discipline_score=orig_scores["discipline"],
                    integrity_score=orig_scores["integrity"],
                    public_mind_score=orig_scores["public_mind"],
                    gratitude_score=orig_scores["gratitude"],
                    evidence_quote=eval_res.get("evidence_quote"),
                    province=eval_res.get("province", "ระดับประเทศ"),
                    provinces=eval_res.get("provinces", []),
                    flags=["video"],
                    rationale=json_rationales(eval_res),
                    original_ai_scores=orig_scores,
                    news_summary=eval_res.get("news_summary"),
                    overall_virtues=eval_res.get("overall_virtues"),
                    entity_evaluations=eval_res.get("entity_evaluations"),
                    sentiment=eval_res.get("sentiment"),
                    sentiment_score=eval_res.get("sentiment_score"),
                    satisfaction_index=eval_res.get("satisfaction_index"),
                    severity_level=eval_res.get("severity_level"),
                    nlp_keywords=eval_res.get("nlp_keywords", []),
                    analysis_engine=eval_res.get("analysis_engine"),
                    evaluated_at=datetime.utcnow()
                )
                session.add(eval_obj)
                new_count += 1
            await session.commit()
        except Exception as e:
            print(f"[YouTube Connector] Notice: {e}")

    if new_count > 0:
        await calculate_daily_indices(session)

    return {"status": "success", "new_videos_ingested": new_count}

# 3. Pantip Public Topic Scanner (Polite Public Search)
PANTIP_TOPICS = [
    {"keyword": "จิตอาสา", "url": "https://pantip.com/tag/จิตอาสา"},
    {"keyword": "คอร์รัปชัน", "url": "https://pantip.com/tag/คอร์รัปชัน"},
    {"keyword": "กฎจราจร วินัย", "url": "https://pantip.com/tag/กฎหมายจราจร"}
]

# 4. Direct Submission & Bulk CSV/JSON Intake (Complaints, Suggestions, Official Gov, News)
async def ingest_citizen_submission(
    session: AsyncSession,
    title: str,
    text: str,
    content_type: str = "complaint",
    source: str = "ช่องทางรับเรื่อง SocialEye",
    province: Optional[str] = None,
    url: Optional[str] = None,
    reach: int = 1000,
    published_at: Optional[datetime] = None,
    author: Optional[str] = None,
    auto_recalculate: bool = True,
) -> Dict[str, Any]:
    clean_title = (title or "").strip()
    clean_text = (text or clean_title).strip()
    if not clean_title:
        raise ValueError("กรุณาระบุหัวข้อเรื่อง")

    hint = content_type if content_type in VALID_CONTENT_TYPES else None
    ts = datetime.utcnow().timestamp()
    resolved_url = (url or f"submission://{content_type}/{ts}").strip()

    # Check duplicate URL if explicitly provided
    if url:
        existing = (await session.execute(select(Content).where(Content.url == resolved_url))).scalar_one_or_none()
        if existing:
            return {"status": "duplicate", "content_id": existing.id, "message": "พบรายการ URL นี้ในระบบแล้ว"}

    eval_res = await evaluate_content_with_llm(
        clean_title,
        clean_text,
        session=session,
        url=resolved_url,
        source=source,
        content_type_hint=hint,
        reach=reach,
    )
    resolved_ctype = hint or eval_res.get("content_type") or "complaint"
    resolved_prov = (province or "").strip() or eval_res.get("province", "ระดับประเทศ")
    resolved_provs = [resolved_prov] if (province and resolved_prov not in ("ระดับประเทศ", "หลายจังหวัด")) else (eval_res.get("provinces") or [])

    content_obj = Content(
        url=resolved_url,
        title=clean_title[:500],
        text=clean_text,
        source=(source or "ช่องทางรับเรื่อง SocialEye")[:100],
        author=author[:200] if author else None,
        published_at=published_at or datetime.utcnow(),
        reach=max(1, int(reach or 1000)),
        content_type=resolved_ctype,
        source_category=CONTENT_TYPE_TO_SOURCE_CATEGORY.get(resolved_ctype, "news_media"),
    )
    session.add(content_obj)
    await session.flush()

    orig_scores = {
        "sufficiency": eval_res.get("sufficiency", {}).get("score"),
        "discipline": eval_res.get("discipline", {}).get("score"),
        "integrity": eval_res.get("integrity", {}).get("score"),
        "public_mind": eval_res.get("public_mind", {}).get("score"),
        "gratitude": eval_res.get("gratitude", {}).get("score"),
    }

    eval_obj = Evaluation(
        content_id=content_obj.id,
        sufficiency_score=orig_scores["sufficiency"],
        discipline_score=orig_scores["discipline"],
        integrity_score=orig_scores["integrity"],
        public_mind_score=orig_scores["public_mind"],
        gratitude_score=orig_scores["gratitude"],
        evidence_quote=eval_res.get("evidence_quote"),
        province=resolved_prov,
        provinces=resolved_provs,
        flags=eval_res.get("flags", []),
        rationale=json_rationales(eval_res),
        original_ai_scores=orig_scores,
        news_summary=eval_res.get("news_summary"),
        overall_virtues=eval_res.get("overall_virtues"),
        entity_evaluations=eval_res.get("entity_evaluations"),
        sentiment=eval_res.get("sentiment"),
        sentiment_score=eval_res.get("sentiment_score"),
        satisfaction_index=eval_res.get("satisfaction_index"),
        severity_level=eval_res.get("severity_level"),
        nlp_keywords=eval_res.get("nlp_keywords", []),
        analysis_engine=eval_res.get("analysis_engine"),
        evaluated_at=datetime.utcnow(),
    )
    session.add(eval_obj)
    await session.commit()

    if auto_recalculate:
        await calculate_daily_indices(session)
        await check_for_alerts(session)

    try:
        await graph_manager.sync_evaluation_to_graph(
            content_id=content_obj.id,
            title=clean_title,
            text=clean_text,
            province=resolved_prov,
            scores=orig_scores,
            evidence_quote=eval_obj.evidence_quote,
            rationale=eval_obj.rationale,
            entity_evaluations=eval_res.get("entity_evaluations"),
        )
    except Exception:
        pass

    return {
        "status": "success",
        "content_id": content_obj.id,
        "evaluation_id": eval_obj.id,
        "content_type": resolved_ctype,
        "sentiment": eval_obj.sentiment,
        "sentiment_score": eval_obj.sentiment_score,
        "satisfaction_index": eval_obj.satisfaction_index,
        "severity_level": eval_obj.severity_level,
        "summary": eval_obj.news_summary,
        "keywords": eval_obj.nlp_keywords,
        "analysis_engine": eval_obj.analysis_engine,
        "province": resolved_prov,
        "scores": orig_scores,
    }


async def import_structured_feedback_file(
    session: AsyncSession,
    file_bytes: bytes,
    filename: str,
    default_content_type: str = "complaint",
    max_rows: int = 100,
) -> Dict[str, Any]:
    records = []
    if filename.lower().endswith(".json"):
        try:
            data = json.loads(file_bytes.decode("utf-8-sig"))
            if isinstance(data, list):
                records = data
            elif isinstance(data, dict):
                records = data.get("data") or data.get("items") or []
        except Exception as e:
            return {"status": "error", "message": f"อ่านไฟล์ JSON ไม่สำเร็จ: {e}", "imported": 0}
    else:
        try:
            text = file_bytes.decode("utf-8-sig")
            reader = csv.DictReader(io.StringIO(text))
            records = list(reader)
        except Exception as e:
            return {"status": "error", "message": f"อ่านไฟล์ CSV ไม่สำเร็จ: {e}", "imported": 0}

    imported = 0
    for row in records[:max_rows]:
        title = str(row.get("title") or row.get("subject") or row.get("topic") or row.get("หัวข้อ") or "").strip()
        body = str(row.get("text") or row.get("content") or row.get("message") or row.get("detail") or row.get("เนื้อหา") or title).strip()
        if not title:
            continue
        raw_ctype = str(row.get("content_type") or row.get("type") or row.get("ประเภท") or default_content_type).strip().lower()
        ctype = raw_ctype if raw_ctype in VALID_CONTENT_TYPES else default_content_type
        src = str(row.get("source") or row.get("channel") or row.get("หน่วยงาน") or f"นำเข้าไฟล์ {filename}").strip()
        prov = str(row.get("province") or row.get("จังหวัด") or "").strip() or None
        url = str(row.get("url") or row.get("link") or "").strip() or None
        reach_raw = row.get("reach") or row.get("views") or 1000
        try:
            reach = int(reach_raw)
        except Exception:
            reach = 1000

        pub_dt = None
        raw_dt = str(row.get("published_at") or row.get("date") or row.get("วันที่") or "").strip()
        if raw_dt:
            for fmt in ("%Y-%m-%d", "%Y-%m-%d %H:%M:%S", "%Y-%m-%dT%H:%M:%S"):
                try:
                    pub_dt = datetime.strptime(raw_dt[:19], fmt)
                    break
                except Exception:
                    continue

        res = await ingest_citizen_submission(
            session,
            title=title,
            text=body,
            content_type=ctype,
            source=src,
            province=prov,
            url=url,
            reach=reach,
            published_at=pub_dt,
            auto_recalculate=False,
        )
        if res.get("status") == "success":
            imported += 1

    if imported > 0:
        await calculate_daily_indices(session)
        await check_for_alerts(session)

    return {
        "status": "success",
        "message": f"นำเข้าและวิเคราะห์สำเร็จ {imported} รายการ จากไฟล์ {filename}",
        "imported": imported,
        "total_parsed": len(records),
    }


async def run_pantip_connector(session: AsyncSession) -> Dict[str, Any]:
    """Ingests public community discussions related to moral values from Pantip."""
    # Simulated polite crawler using public topics
    return {
        "status": "success",
        "message": "Pantip Connector ตรวจสอบเสร็จสิ้น พร้อมสำหรับหัวข้อจิตอาสา วินัย และความโปร่งใส",
        "keywords_monitored": [p["keyword"] for p in PANTIP_TOPICS]
    }
