"""Name und Packungsgröße zu einem Barcode bei Open Food Facts. Gesendet wird nur der Barcode."""
from __future__ import annotations

from aiohttp import ClientError, ClientTimeout

from homeassistant.core import HomeAssistant
from homeassistant.helpers.aiohttp_client import async_get_clientsession

URL = "https://world.openfoodfacts.org/api/v2/product/{}?fields=product_name_de,product_name,quantity"


async def async_lookup(hass: HomeAssistant, code: str) -> dict[str, str]:
    """Leere Werte, wenn der Barcode dort unbekannt oder der Dienst nicht erreichbar ist."""
    try:
        async with async_get_clientsession(hass).get(
            URL.format(code), timeout=ClientTimeout(total=6), headers={"User-Agent": "Kuehli/1.0 (Home Assistant)"}
        ) as r:
            p = (await r.json()).get("product") if r.status == 200 else None
    except (ClientError, TimeoutError, ValueError):
        p = None
    if not isinstance(p, dict):
        p = {}
    return {
        "name": str(p.get("product_name_de") or p.get("product_name") or "").strip()[:100],
        "size": str(p.get("quantity") or "").strip()[:20],
    }
