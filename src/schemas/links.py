from datetime import datetime
from pydantic import AnyUrl, BaseModel
from fastapi import UploadFile

class LinkCreate(BaseModel):
    original_url: AnyUrl


class LinkOut(BaseModel):
    code: str
    original_url: str
    short_url: str
    created_at: datetime
    clicks: int
    qr_data_uri: str

