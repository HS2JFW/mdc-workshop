from sqlalchemy.ext.asyncio import create_async_engine, AsyncSession
from sqlalchemy.orm import sessionmaker
from sqlalchemy import text
from app.config import settings
from app.db.models import Base

# Handle sqlite vs postgresql connection string
db_url = settings.DATABASE_URL
if db_url.startswith("postgres://"):
    db_url = db_url.replace("postgres://", "postgresql+asyncpg://", 1)
elif db_url.startswith("postgresql://"):
    db_url = db_url.replace("postgresql://", "postgresql+asyncpg://", 1)

IS_SQLITE = db_url.startswith("sqlite")

engine = create_async_engine(
    db_url,
    echo=settings.DEBUG,
    future=True
)

AsyncSessionLocal = sessionmaker(
    engine, class_=AsyncSession, expire_on_commit=False
)

MIGRATION_COLUMNS = [
    ("contents", "content_type", "VARCHAR(32) DEFAULT 'news'"),
    ("contents", "source_category", "VARCHAR(64) DEFAULT 'news_media'"),
    ("evaluations", "original_ai_scores", "JSON"),
    ("evaluations", "news_summary", "TEXT"),
    ("evaluations", "overall_virtues", "JSON"),
    ("evaluations", "entity_evaluations", "JSON"),
    ("evaluations", "provinces", "JSON"),
    ("evaluations", "sentiment", "VARCHAR(16)"),
    ("evaluations", "sentiment_score", "FLOAT"),
    ("evaluations", "satisfaction_index", "FLOAT"),
    ("evaluations", "severity_level", "VARCHAR(16)"),
    ("evaluations", "nlp_keywords", "JSON"),
    ("evaluations", "analysis_engine", "VARCHAR(32)"),
    ("data_sources", "content_type", "VARCHAR(32) DEFAULT 'news'"),
]


async def _migrate_sqlite(conn):
    table_cols = {}
    for table_name, col_name, col_def in MIGRATION_COLUMNS:
        if table_name not in table_cols:
            res = await conn.execute(text(f"PRAGMA table_info({table_name})"))
            table_cols[table_name] = {row[1] for row in res.fetchall()}
        if col_name not in table_cols[table_name]:
            try:
                await conn.execute(text(f"ALTER TABLE {table_name} ADD COLUMN {col_name} {col_def}"))
                table_cols[table_name].add(col_name)
            except Exception as e:
                print(f"[SocialEye] SQLite migration notice ({table_name}.{col_name}): {e}")


async def _migrate_postgres(conn):
    for table_name, col_name, col_def in MIGRATION_COLUMNS:
        try:
            await conn.execute(text(f"ALTER TABLE {table_name} ADD COLUMN IF NOT EXISTS {col_name} {col_def};"))
        except Exception as e:
            print(f"[SocialEye] Postgres migration notice ({table_name}.{col_name}): {e}")


async def init_db():
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
        if IS_SQLITE:
            await _migrate_sqlite(conn)
        else:
            await _migrate_postgres(conn)


async def get_db():
    async with AsyncSessionLocal() as session:
        try:
            yield session
        finally:
            await session.close()
