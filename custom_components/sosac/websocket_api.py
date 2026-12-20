"""Websocket API pro Lovelace kartu.

Příkazy:
  sosac/browse   {path?}    – procházení katalogu (path = sosac URL, prázdné = root)
  sosac/search   {query}    – hledání
  sosac/resolve  {video_id} – streamuj video ID → seznam stream URL
  sosac/search_history[_push|_delete|_clear] – historie hledání
  sosac/watched, sosac/watched_set {video_id, watched} – zhlédnuté
"""
from __future__ import annotations

import time

import voluptuous as vol

from homeassistant.components import websocket_api as ws
from homeassistant.core import HomeAssistant, callback

from .const import DOMAIN


_REGISTERED: set[str] = set()


def _msg_schema(cmd: str, extra: dict) -> vol.Schema:
    """Schéma pro celou ws zprávu včetně literálu `type` — stejný vzor
    jako interní příkazy HA (robustní vůči vol/probatio rozdílům verzí)."""
    return vol.Schema(
        {vol.Required("type"): cmd, **extra},
        extra=vol.ALLOW_EXTRA,
    )


@callback
def async_register(hass: HomeAssistant) -> None:
    for cmd, handler, extra in (
        ("sosac/browse", ws_browse, {vol.Optional("path", default=""): str}),
        ("sosac/search", ws_search, {vol.Required("query"): str}),
        ("sosac/resolve", ws_resolve, {vol.Required("video_id"): str}),
        ("sosac/history", ws_history, {}),
        ("sosac/history_push", ws_history_push,
         {vol.Required("item"): dict}),
        ("sosac/history_clear", ws_history_clear, {}),
        ("sosac/search_history", ws_search_history, {}),
        ("sosac/search_history_push", ws_search_history_push,
         {vol.Required("query"): vol.All(str, vol.Length(min=3, max=100))}),
        ("sosac/search_history_delete", ws_search_history_delete,
         {vol.Required("query"): str}),
        ("sosac/search_history_clear", ws_search_history_clear, {}),
        ("sosac/watched", ws_watched, {}),
        ("sosac/watched_set", ws_watched_set,
         {vol.Required("video_id"): vol.All(str, vol.Length(min=1, max=64)),
          vol.Required("watched"): bool}),
        ("sosac/position", ws_position, {vol.Required("video_id"): str}),
        ("sosac/position_set", ws_position_set,
         {vol.Required("video_id"): str, vol.Required("pos"): int,
          vol.Optional("duration", default=0): vol.Coerce(float)}),
    ):
        if cmd not in _REGISTERED:
            ws.async_register_command(hass, cmd, handler, _msg_schema(cmd, extra))
            _REGISTERED.add(cmd)


def _api(hass):
    from . import get_api
    return get_api(hass)


def _history(hass):
    from . import get_history
    return get_history(hass)


_NOT_LOADED = ("not_loaded", "Integrace Sosáč není načtená")


def with_api(handler):
    """Dekorátor: handler dostane `api`, nebo klient dostane chybu not_loaded."""
    @ws.async_response
    async def wrapper(hass: HomeAssistant, connection, msg) -> None:
        api = _api(hass)
        if api is None:
            connection.send_error(msg["id"], *_NOT_LOADED)
            return
        await handler(hass, connection, msg, api)
    return wrapper


def with_history(handler):
    """Dekorátor: handler dostane `history`, nebo klient dostane not_loaded."""
    @ws.async_response
    async def wrapper(hass: HomeAssistant, connection, msg) -> None:
        history = _history(hass)
        if history is None:
            connection.send_error(msg["id"], *_NOT_LOADED)
            return
        await handler(hass, connection, msg, history)
    return wrapper


@with_api
async def ws_browse(hass, connection, msg, api) -> None:
    try:
        items = await api.browse(msg.get("path") or "")
    except Exception as err:  # noqa: BLE001 — chyba jde klientovi
        connection.send_error(msg["id"], "browse_failed", str(err))
        return
    connection.send_result(msg["id"], {"items": items})


@with_api
async def ws_search(hass, connection, msg, api) -> None:
    try:
        items = await api.search(msg["query"].strip())
    except Exception as err:  # noqa: BLE001
        connection.send_error(msg["id"], "search_failed", str(err))
        return
    connection.send_result(msg["id"], {"items": items})


@with_api
async def ws_resolve(hass, connection, msg, api) -> None:
    try:
        streams = await api.resolve(msg["video_id"])
    except Exception as err:  # noqa: BLE001
        connection.send_error(msg["id"], "resolve_failed", str(err))
        return
    connection.send_result(msg["id"], {
        "streams": [{"url": s.url, "quality": s.quality, "lang": s.lang}
                    for s in streams]
    })


@with_history
async def ws_history(hass, connection, msg, h) -> None:
    connection.send_result(msg["id"], {"items": h.history()})


@with_history
async def ws_history_push(hass, connection, msg, h) -> None:
    raw = msg["item"]
    # jen známá pole, jen řetězce rozumné délky
    item = {k: str(raw[k])[:300] for k in
            ("id", "title", "img", "series_id", "series_title")
            if raw.get(k)}
    item["ts"] = int(time.time() * 1000)
    await h.async_push(item)
    connection.send_result(msg["id"], {"ok": True})


@with_history
async def ws_history_clear(hass, connection, msg, h) -> None:
    await h.async_clear()
    connection.send_result(msg["id"], {"ok": True})


@with_history
async def ws_search_history(hass, connection, msg, h) -> None:
    connection.send_result(msg["id"], {"items": h.search_history()})


@with_history
async def ws_search_history_push(hass, connection, msg, h) -> None:
    await h.async_push_search(msg["query"].strip())
    connection.send_result(msg["id"], {"ok": True})


@with_history
async def ws_search_history_delete(hass, connection, msg, h) -> None:
    await h.async_delete_search(msg["query"])
    connection.send_result(msg["id"], {"ok": True})


@with_history
async def ws_search_history_clear(hass, connection, msg, h) -> None:
    await h.async_clear_search()
    connection.send_result(msg["id"], {"ok": True})


@with_history
async def ws_watched(hass, connection, msg, h) -> None:
    connection.send_result(msg["id"], {"ids": h.watched()})


@with_history
async def ws_watched_set(hass, connection, msg, h) -> None:
    await h.async_set_watched(msg["video_id"], msg["watched"])
    connection.send_result(msg["id"], {"ok": True})


@with_history
async def ws_position(hass, connection, msg, h) -> None:
    connection.send_result(msg["id"], {"pos": h.position(msg["video_id"])})


@with_history
async def ws_position_set(hass, connection, msg, h) -> None:
    await h.async_set_position(msg["video_id"], msg["pos"], msg.get("duration") or 0)
    connection.send_result(msg["id"], {"ok": True})
