import qrcode
import qrcode.image.svg
from io import BytesIO
import base64


def make_qr_svg_bytes(data: str, *, box_size: int = 10, border: int = 4) -> bytes:

    qr = qrcode.QRCode(
        version=None,
        error_correction=qrcode.constants.ERROR_CORRECT_M,
        box_size=box_size,
        border=border,
    )
    qr.add_data(data)
    qr.make(fit=True)

    img = qr.make_image(image_factory=qrcode.image.svg.SvgImage)

    buf = BytesIO()
    img.save(buf)
    return buf.getvalue()


def make_qr_svg_data_uri(data: str, *, box_size: int = 10, border: int = 2) -> str:
    svg_bytes = make_qr_svg_bytes(data, box_size=box_size, border=border)
    b64 = base64.b64encode(svg_bytes).decode("ascii")
    return f"data:image/svg+xml;base64,{b64}"