from __future__ import annotations

import base64
from pathlib import Path

from fastapi import Depends, FastAPI, HTTPException
from fastapi.responses import FileResponse, HTMLResponse, RedirectResponse
from fastapi.staticfiles import StaticFiles
from sqlalchemy.ext.asyncio import AsyncSession

from core.config import settings
from core.db import get_session
from repositories.link_repo import get_by_link, increment_clicks
from schemas.links import LinkCreate, LinkOut
from services.gen_qr import make_qr_svg_data_uri
from services.link_service import create_short_link, resolve_code

BASE_DIR = Path(__file__).resolve().parent.parent
RESERVED = {'static', 'favicon.ico', 'robots.txt', 'sitemap.xml', 'healthz', 'version'}


def create_app() -> FastAPI:
    app = FastAPI(debug=False, docs_url=None, redoc_url=None, openapi_url=None)

    app.mount('/static', StaticFiles(directory=BASE_DIR / 'static'), name='static')

    @app.get('/favicon.ico', include_in_schema=False)
    async def favicon():
        return FileResponse(BASE_DIR / 'static' / 'favicon.ico')

    @app.get('/healthz', include_in_schema=False)
    async def healthcheck():
        return {'status': 'ok'}

    @app.get('/version', include_in_schema=False)
    async def get_version():
        return {'version': settings.APP_VERSION}

    @app.post('/', response_model=LinkOut, status_code=201)
    async def create_link(payload: LinkCreate, session: AsyncSession = Depends(get_session)):
        link_by_code = await get_by_link(session, str(payload.original_url))
        if not link_by_code is None:
            return LinkOut(
                code=link_by_code.code,
                original_url=link_by_code.original_url,
                short_url=f'{settings.BASE_URL.rstrip("/")}/{link_by_code.code}',
                created_at=link_by_code.created_at,
                clicks=link_by_code.clicks,
                qr_data_uri=make_qr_svg_data_uri(link_by_code.original_url),
            )
        link = await create_short_link(
            session,
            original_url=str(payload.original_url),
        )
        if link is None:
            raise HTTPException(500, 'create_short_link returned None')

        return LinkOut(
            code=link.code,
            original_url=link.original_url,
            short_url=f'https://{settings.BASE_URL.rstrip("/")}/{link.code}',
            created_at=link.created_at,
            clicks=link.clicks,
            qr_data_uri=make_qr_svg_data_uri(link.original_url),
        )

    @app.get('/', response_class=HTMLResponse, include_in_schema=False)
    async def home():
        return FileResponse(BASE_DIR / 'static' / 'index.html')

    @app.get('/{code}', include_in_schema=False)
    async def redirect(
        code: str,
        session: AsyncSession = Depends(get_session),
    ):
        if code in RESERVED:
            return HTTPException(status_code=404)

        link = await resolve_code(session, code)

        await increment_clicks(session, code)

        return RedirectResponse(
            url=link.original_url,
            status_code=302,
        )

    return app


app = create_app()
