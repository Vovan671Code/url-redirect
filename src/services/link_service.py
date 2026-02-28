from fastapi import HTTPException
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from core.config import settings
from repositories import link_repo
from services.gencode import generate_code

MAX_RETRIES = 10


async def create_short_link(
    session: AsyncSession,
    *,
    original_url: str,
):
    for _ in range(MAX_RETRIES):
        code = generate_code()
        short_url = f'{settings.BASE_URL.rstrip("/")}/{code}'
        try:
            return await link_repo.create_link(
                session,
                code=code,
                original_url=original_url,
                short_url=short_url,
            )
        except IntegrityError as e:
            await session.rollback()
            print(e)
            continue
    return None

async def resolve_code(session: AsyncSession, code: str):
    link = await link_repo.get_by_code(session, code)
    if not link:
        raise HTTPException(status_code=404, detail='not found')
    return link
