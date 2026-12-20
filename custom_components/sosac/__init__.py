"""Sosáč — integrace pro Home Assistant."""
from __future__ import annotations

import hashlib
import logging
import os

from homeassistant.config_entries import ConfigEntry
from homeassistant.const import EVENT_HOMEASSISTANT_STARTED, Platform
from homeassistant.core import HomeAssistant
from homeassistant.helpers.aiohttp_client import async_get_clientsession

from .api import SosacApi
from .const import CONF_LOCATION, CONF_PASSWORD, CONF_USERNAME, DOMAIN
from . import http_view, websocket_api
from .history_store import SosacHistory

_LOGGER = logging.getLogger(__name__)

PLATFORMS: list[Platform] = []

CARD_URL = "/sosac/sosac-card.js"


async def async_setup(hass: HomeAssistant, config: dict) -> bool:
    """Websocket příkazy registrujeme hned, nezávisle na config entry."""
    websocket_api.async_register(hass)
    return True


async def async_setup_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    session = async_get_clientsession(hass)
    api = SosacApi(
        session,
        username=entry.data.get(CONF_USERNAME, ""),
        password=entry.data.get(CONF_PASSWORD, ""),
        location=entry.data.get(CONF_LOCATION, ""),
        lang=hass.config.language,
    )
    hass.data.setdefault(DOMAIN, {}).setdefault("api", {})[entry.entry_id] = api

    if "history" not in hass.data[DOMAIN]:
        history = SosacHistory(hass)
        await history.async_load()
        hass.data[DOMAIN]["history"] = history

    if "http_view" not in hass.data[DOMAIN]:
        http_view.async_register(hass)
        hass.data[DOMAIN]["http_view"] = True

    await _register_card_static_path(hass)
    _schedule_resource_sync(hass)
    return True


def _file_hash(path: str) -> str:
    with open(path, "rb") as fh:
        return hashlib.md5(fh.read()).hexdigest()[:8]


def _schedule_resource_sync(hass: HomeAssistant) -> None:
    """Lovelace resource se synchronizuje, až když je HA nastartované
    (Lovelace se načítá nezávisle na pořadí integrací)."""
    if hass.data[DOMAIN].get("resource_sync_scheduled"):
        return
    hass.data[DOMAIN]["resource_sync_scheduled"] = True

    async def _run(*_args) -> None:
        try:
            await _async_sync_lovelace_resource(hass)
        except Exception:  # noqa: BLE001 — nikdy nesmí shodit setup integrace
            _LOGGER.warning("Nepodařilo se aktualizovat Lovelace resource",
                            exc_info=True)

    if hass.is_running:
        hass.async_create_task(_run())
    else:
        hass.bus.async_listen_once(EVENT_HOMEASSISTANT_STARTED, _run)


async def _async_sync_lovelace_resource(hass: HomeAssistant) -> None:
    """Zajisti resource `/sosac/sosac-card.js?v=<hash souboru>`.

    Verze v URL donutí prohlížeč i aplikaci načíst novou kartu po každé
    změně souboru (jinak zůstane ve cache a nové funkce se neprojeví).
    Existující resource se jen přepíše na URL s novou verzí, nová se vytvoří
    jen když žádná není. YAML režim dashboardů nelze měnit — tam se nic nedělá.
    """
    card_path = os.path.join(os.path.dirname(__file__), "www", "sosac-card.js")
    version = await hass.async_add_executor_job(_file_hash, card_path)
    url = f"{CARD_URL}?v={version}"

    lovelace = hass.data.get("lovelace")
    resources = (lovelace.get("resources") if isinstance(lovelace, dict)
                 else getattr(lovelace, "resources", None))
    if resources is None or not hasattr(resources, "async_create_item"):
        _LOGGER.debug("Lovelace resources nejsou v režimu úložiště, přeskakuji")
        return
    if not getattr(resources, "loaded", True):
        await resources.async_load()
        resources.loaded = True

    for item in resources.async_items():
        if str(item.get("url", "")).split("?")[0] == CARD_URL:
            if item["url"] != url:
                await resources.async_update_item(item["id"], {"url": url})
                _LOGGER.info("Lovelace resource Sosáč → %s", url)
            return
    await resources.async_create_item({"res_type": "module", "url": url})
    _LOGGER.info("Lovelace resource Sosáč přidán: %s", url)


async def _register_card_static_path(hass: HomeAssistant) -> None:
    card_path = os.path.join(os.path.dirname(__file__), "www", "sosac-card.js")
    try:
        try:
            from homeassistant.components.http import StaticPathConfig
            await hass.http.async_register_static_paths(
                [StaticPathConfig(CARD_URL, card_path, cache_headers=False)]
            )
        except (ImportError, AttributeError, TypeError):
            # starší HA očekává dict
            await hass.http.async_register_static_paths(
                [{"url_path": CARD_URL, "path": card_path,
                  "cache_headers": False}]
            )
    except RuntimeError as err:  # cesta už registrovaná (reload integrace)
        _LOGGER.debug("Static path už existuje: %s", err)


async def async_unload_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    hass.data.get(DOMAIN, {}).get("api", {}).pop(entry.entry_id, None)
    return True


def get_api(hass: HomeAssistant) -> SosacApi | None:
    apis = (hass.data.get(DOMAIN) or {}).get("api") or {}
    return next(iter(apis.values()), None)


def get_history(hass: HomeAssistant) -> SosacHistory | None:
    return (hass.data.get(DOMAIN) or {}).get("history")
