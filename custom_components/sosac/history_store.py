"""Sdílená historie sledování a pozice přehrávání.

Ukládá se do .storage/sosac — karta v jakémkoli prohlížeči/zařízení
čte a zapisuje přes websocket příkazy.
"""
from __future__ import annotations

import time

from homeassistant.core import HomeAssistant
from homeassistant.helpers.storage import Store

STORAGE_KEY = "sosac"
STORAGE_VERSION = 1
HISTORY_MAX = 50
SEARCH_HISTORY_MAX = 20
WATCHED_MAX = 5000  # nejstarší záznamy se zahazují
POSITIONS_MAX = 500  # rozpracovaná videa; nejstarší se zahazují
POSITION_SAVE_DELAY = 10  # s — pozice se mění každých ~5 s, nezapisovat pořád

WATCHED_RATIO = 0.9  # zhlédnuto ≥ 90 % délky = označit jako zhlédnuté

MIN_POS_S = 30      # pozice se ukládá až od 30 s
TAIL_S = 60         # poslední minuta = dokoukané → pozice smažeme


class SosacHistory:
    def __init__(self, hass: HomeAssistant) -> None:
        self._store = Store(hass, STORAGE_VERSION, STORAGE_KEY)
        self._data: dict | None = None

    async def async_load(self) -> None:
        self._data = self._normalize(await self._store.async_load())

    @staticmethod
    def _normalize(data: dict | None) -> dict:
        """Doplň klíče, které starší verze úložiště neměla."""
        data = data or {}
        data.setdefault("history", [])
        data.setdefault("positions", {})
        data.setdefault("search_history", [])
        data.setdefault("watched", {})   # video_id -> timestamp (ms)
        return data

    def _ensure(self) -> dict:
        if self._data is None:
            self._data = self._normalize(None)
        return self._data

    def history(self) -> list[dict]:
        return self._ensure()["history"]

    async def async_push(self, item: dict) -> None:
        data = self._ensure()
        data["history"] = [
            e for e in data["history"] if e.get("id") != item.get("id")]
        data["history"].insert(0, {
            "id": item.get("id"),
            "title": item.get("title"),
            "img": item.get("img"),
            "ts": item.get("ts"),
            # epizoda: odkaz na seriál, aby šlo z historie pustit další díl
            "series_id": item.get("series_id"),
            "series_title": item.get("series_title"),
        })
        del data["history"][HISTORY_MAX:]
        await self._store.async_save(data)

    async def async_clear(self) -> None:
        self._ensure()["history"] = []
        await self._store.async_save(self._data)

    def position(self, video_id: str) -> int:
        return int(self._ensure()["positions"].get(video_id) or 0)

    async def async_set_position(self, video_id: str, pos: int,
                                 duration: float = 0) -> None:
        data = self._ensure()
        if duration and pos / duration >= WATCHED_RATIO:
            self._mark_watched(data, video_id, True)
        # dokoukané (poslední minuta) → pozici smažeme
        if pos <= MIN_POS_S or (duration and duration - pos <= TAIL_S):
            data["positions"].pop(video_id, None)
        else:
            data["positions"].pop(video_id, None)   # znovu na konec (nejnovější)
            data["positions"][video_id] = int(pos)
            while len(data["positions"]) > POSITIONS_MAX:
                data["positions"].pop(next(iter(data["positions"])))
        # průběžné pozice zapisujeme se zpožděním (sloučí se do jednoho zápisu)
        self._store.async_delay_save(lambda: self._data, POSITION_SAVE_DELAY)

    # --- historie hledání ---------------------------------------------------

    def search_history(self) -> list[str]:
        return self._ensure()["search_history"]

    async def async_push_search(self, query: str) -> None:
        data = self._ensure()
        key = query.casefold()
        data["search_history"] = [
            q for q in data["search_history"] if q.casefold() != key]
        data["search_history"].insert(0, query)
        del data["search_history"][SEARCH_HISTORY_MAX:]
        await self._store.async_save(data)

    async def async_delete_search(self, query: str) -> None:
        data = self._ensure()
        key = query.casefold()
        data["search_history"] = [
            q for q in data["search_history"] if q.casefold() != key]
        await self._store.async_save(data)

    async def async_clear_search(self) -> None:
        self._ensure()["search_history"] = []
        await self._store.async_save(self._data)

    # --- zhlédnuté ----------------------------------------------------------

    def watched(self) -> list[str]:
        return list(self._ensure()["watched"])

    @staticmethod
    def _mark_watched(data: dict, video_id: str, watched: bool) -> None:
        if not video_id:
            return
        if watched:
            data["watched"].pop(video_id, None)   # znovu na konec (nejnovější)
            data["watched"][video_id] = int(time.time() * 1000)
            while len(data["watched"]) > WATCHED_MAX:
                data["watched"].pop(next(iter(data["watched"])))
        else:
            data["watched"].pop(video_id, None)

    async def async_set_watched(self, video_id: str, watched: bool) -> None:
        data = self._ensure()
        self._mark_watched(data, video_id, watched)
        if watched:
            data["positions"].pop(video_id, None)   # už není co obnovovat
        await self._store.async_save(data)
