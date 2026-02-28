from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from models.link import Link


async def get_by_link(session: AsyncSession, original_url: str) -> Link | None:
    stmt = select(Link).where(Link.original_url == original_url)
    res = await session.execute(stmt)
    return res.scalar_one_or_none()


async def get_by_code(session: AsyncSession, code: str) -> Link | None:
    stmt = select(Link).where(Link.code == code)
    res = await session.execute(stmt)
    return res.scalar_one_or_none()


async def create_link(
    session: AsyncSession,
    *,
    code: str,
    original_url: str,
    short_url: str,
) -> Link:
    link = Link(code=code, original_url=original_url, short_url=short_url)
    session.add(link)

    try:
        await session.commit()
    except IntegrityError:
        await session.rollback()
        raise

    await session.refresh(link)
    return link


async def increment_clicks(session: AsyncSession, code: str) -> bool:

    link = await get_by_code(session, code)
    if not link:
        return False

    link.clicks = (link.clicks or 0) + 1

    await session.commit()
    return True
