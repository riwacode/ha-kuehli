"""Der Vorrat: Artikel, Plätze, Barcodes und Packungen. Ohne Home Assistant, damit alles einzeln testbar ist.

Eine Packung zählt 1, Angebrochenes als Bruchteil: 1,4 = eine volle und eine mit 40 %.
Jede Buchung ist ganz oder gar nicht und lässt sich über ihre Nummer zurücknehmen.
"""
from __future__ import annotations

from contextlib import contextmanager
from copy import deepcopy
from datetime import date
import math
from typing import Any

LOG_MAX = 200
SIZES_MAX = 5
EPS = 0.001


class PantryError(Exception):
    """Fehler mit einem Text, den man so anzeigen kann."""


def packs(amount: float) -> int:
    return math.ceil(amount - EPS)


def last(amount: float) -> float:
    """Inhalt der letzten, vielleicht angebrochenen Packung."""
    return amount - (packs(amount) - 1)


def _code(code: str) -> str:
    """UPC und EAN mit führender Null sind derselbe Artikel."""
    return str(code).lstrip("0")


def _same(a: str, b: str) -> bool:
    return a.strip().casefold() == b.strip().casefold()


def empty(language: str = "de") -> dict[str, Any]:
    names = ("Kühlschrank", "Gefrierschrank", "Vorratsschrank") if language.startswith("de") else ("Fridge", "Freezer", "Pantry")
    return {
        "next": len(names) + 1,
        "products": [],
        "locations": [{"id": i, "name": n} for i, n in enumerate(names, 1)],
        "barcodes": [],
        "stock": [],
        "log": [],
        "todo": [],
    }


class Pantry:
    def __init__(self, data: dict[str, Any] | None = None, language: str = "de") -> None:
        self.data = data or empty(language)

    # --- Nachsehen ---
    def _find(self, table: str, item_id: int, text: str) -> dict[str, Any]:
        for x in self.data[table]:
            if x["id"] == item_id:
                return x
        raise PantryError(text)

    def product(self, product_id: int) -> dict[str, Any]:
        return self._find("products", product_id, "Den Artikel gibt es nicht mehr.")

    def location(self, location_id: int) -> dict[str, Any]:
        return self._find("locations", location_id, "Den Platz gibt es nicht mehr.")

    def entry(self, entry_id: int) -> dict[str, Any]:
        return self._find("stock", entry_id, "Der Posten hat sich gerade geändert. Öffne ihn bitte nochmal.")

    def count(self, product_id: int) -> int:
        return sum(packs(e["amount"]) for e in self.data["stock"] if e["product_id"] == product_id)

    def due(self, today: date, days: int) -> list[dict[str, Any]]:
        """Was in den nächsten Tagen abläuft oder schon drüber ist, Dringendes zuerst."""
        out = []
        for e in self.data["stock"]:
            if e["date"] and (left := (date.fromisoformat(e["date"]) - today).days) <= days:
                out.append({
                    "name": self.product(e["product_id"])["name"], "days": left, "date": e["date"],
                    "packs": packs(e["amount"]), "location": self.location(e["location_id"])["name"],
                })
        return sorted(out, key=lambda x: (x["days"], x["name"]))

    def snapshot(self) -> dict[str, Any]:
        return {k: self.data[k] for k in ("products", "locations", "barcodes", "stock")}

    # --- Werkzeug ---
    def _id(self) -> int:
        self.data["next"] += 1
        return self.data["next"] - 1

    @contextmanager
    def _change(self):
        """Bei einem Fehler bleibt alles, wie es war."""
        before = deepcopy(self.data)
        try:
            yield
        except BaseException:
            self.data = before
            raise

    @contextmanager
    def _booking(self, product_ids: set[int]):
        """Wie _change, merkt sich dazu die Posten vorher und nachher für das Zurücknehmen."""
        tx: dict[str, Any] = {}
        with self._change():
            old = {e["id"]: deepcopy(e) for e in self.data["stock"]}
            yield tx
            self._merge(product_ids)
            new = {e["id"]: deepcopy(e) for e in self.data["stock"]}
            tx["id"] = self._id()
            tx["changes"] = [[old.get(i), new.get(i)] for i in sorted({*old, *new}) if old.get(i) != new.get(i)]
            self.data["log"] = [*self.data["log"], tx][-LOG_MAX:]

    def _merge(self, product_ids: set[int]) -> None:
        """Gleiche volle Packungen zu einem Posten zusammenlegen. Angebrochenes bleibt immer für sich."""
        seen: dict[tuple, dict[str, Any]] = {}
        out = []
        for e in self.data["stock"]:
            if e["amount"] <= EPS:
                continue
            e["amount"] = round(e["amount"], 6)
            whole = not e["open"] and abs(e["amount"] - round(e["amount"])) < EPS
            if e["product_id"] in product_ids and whole:
                key = (e["product_id"], e["location_id"], e["date"], e["size"])
                if key in seen:
                    seen[key]["amount"] += e["amount"]
                    continue
                seen[key] = e
            out.append(e)
        self.data["stock"] = out

    def _remember_size(self, product_id: int, size: str | None) -> None:
        if size and size != "-":
            p = self.product(product_id)
            p["sizes"] = [size, *(s for s in p["sizes"] if s != size)][:SIZES_MAX]

    def _remember_code(self, product_id: int, code: str, size: str | None) -> None:
        for b in self.data["barcodes"]:
            if _code(b["code"]) == _code(code):
                b["product_id"] = product_id
                b["size"] = size or b["size"]
                return
        self.data["barcodes"].append({"code": code, "product_id": product_id, "size": size})

    # --- Buchen ---
    def add(
        self, *, amount: int, date: str | None, name: str, product_id: int | None = None,
        location_id: int | None = None, location: str | None = None, size: str | None = None,
        code: str | None = None, keep: bool = False, house: bool | None = None, strict: bool = False,
    ) -> dict[str, Any]:
        """Einräumen. Artikel, Platz und Barcode entstehen dabei, wenn es sie noch nicht gibt."""
        name = name.strip()
        location = (location or "").strip()
        if not name:
            raise PantryError("Wie heißt es denn?")
        ids: set[int] = set()
        with self._booking(ids) as tx:
            if location_id:
                place = self.location(location_id)
            elif location:
                place = next((x for x in self.data["locations"] if _same(x["name"], location)), None)
                if not place:
                    place = {"id": self._id(), "name": location}
                    self.data["locations"].append(place)
            else:
                raise PantryError("Wohin soll es?")
            p = self.product(product_id) if product_id else next(
                (x for x in self.data["products"] if _same(x["name"], name)), None)
            if not p:
                p = {"id": self._id(), "name": name, "min": int(keep), "house": house, "strict": strict,
                     "undated": date is None, "sizes": []}
                self.data["products"].append(p)
            p["location_id"] = place["id"]
            ids.add(p["id"])
            if code:
                self._remember_code(p["id"], code, size)
            self._remember_size(p["id"], size)
            self.data["stock"].append({"id": self._id(), "product_id": p["id"], "location_id": place["id"],
                                       "amount": amount, "date": date, "open": False, "size": size})
        return {"tx": tx["id"], "product": p["name"], "location": place["name"]}

    def _open(self, e: dict[str, Any], amount: float | None) -> None:
        """Der geöffnete Teil behält die Nummer, der Rest wird ein eigener Posten."""
        if e["open"]:
            raise PantryError("Das ist schon offen.")
        part = min(amount or last(e["amount"]), e["amount"])
        if e["amount"] - part > EPS:
            self.data["stock"].append({**e, "id": self._id(), "amount": e["amount"] - part})
        e.update(amount=part, open=True)

    def book(self, steps: list[dict[str, Any]]) -> dict[str, Any]:
        """Aufbrauchen („consume“) und Anbrechen („open“), auch mehrere Schritte als eine Buchung."""
        products: dict[int, None] = {}
        ids: set[int] = set()
        with self._booking(ids) as tx:
            for s in steps:
                e = self.entry(s["entry"])
                products[e["product_id"]] = None
                ids.add(e["product_id"])
                if s["op"] == "open":
                    self._open(e, s.get("amount"))
                    continue
                amount = s.get("amount") or last(e["amount"])
                if amount > e["amount"] + EPS:
                    raise PantryError("So viel ist nicht mehr da.")
                e["amount"] -= amount
                if e["amount"] <= EPS:
                    self.data["stock"].remove(e)
        return {"tx": tx["id"], "products": [
            {"id": i, "name": self.product(i)["name"], "left": self.count(i), "min": self.product(i)["min"]}
            for i in products]}

    def measure(
        self, entry_id: int, *, size: str | None, count: int | None = None, rest: float | None = None,
        code: str | None = None, **change: Any,
    ) -> dict[str, Any]:
        """Größe, Rest, Datum oder Platz eines Postens ändern. count: nur so viele Packungen davon."""
        ids: set[int] = set()
        with self._booking(ids) as tx:
            e = self.entry(entry_id)
            ids.add(e["product_id"])
            if "location_id" in change:
                self.location(change["location_id"])
            new = {"size": size, **change}
            if any(e[k] != v for k, v in new.items()) and not e["open"] and count and count < e["amount"] - EPS:
                self.data["stock"].append({**e, "id": self._id(), "amount": e["amount"] - count})
                e["amount"] = count
            e.update(new)
            if rest is not None and abs(rest - last(e["amount"])) > EPS:
                if not e["open"] and e["amount"] > 1 + EPS:
                    self._open(e, None)
                e.update(amount=packs(e["amount"]) - 1 + rest, open=True)
            self._remember_size(e["product_id"], size)
            if code:
                self._remember_code(e["product_id"], code, size)
        return {"tx": tx["id"], "changed": bool(tx["changes"])}

    def transaction(self, tx_id: int) -> dict[str, Any]:
        return self._find("log", tx_id, "Das lässt sich nicht mehr zurücknehmen.")

    def undo(self, tx_id: int) -> dict[str, Any]:
        tx = self.transaction(tx_id)
        now = {e["id"]: e for e in self.data["stock"]}
        places = {x["id"] for x in self.data["locations"]}
        products = {x["id"] for x in self.data["products"]}
        for old, new in tx["changes"]:
            if now.get((old or new)["id"]) != new:
                raise PantryError("Der Vorrat hat sich inzwischen geändert, das lässt sich nicht mehr zurücknehmen.")
            if old and (old["location_id"] not in places or old["product_id"] not in products):
                raise PantryError("Artikel oder Platz gibt es nicht mehr.")
        for old, new in tx["changes"]:
            if old:
                now[old["id"]] = deepcopy(old)
            else:
                del now[new["id"]]
        self.data["stock"] = list(now.values())
        self.data["log"] = [x for x in self.data["log"] if x["id"] != tx_id]
        return tx

    # --- Artikel und Plätze pflegen ---
    def update_product(self, product_id: int, **change: Any) -> None:
        p = self.product(product_id)
        if "name" in change:
            change["name"] = change["name"].strip()
            if not change["name"]:
                raise PantryError("Wie heißt es denn?")
            if any(x is not p and _same(x["name"], change["name"]) for x in self.data["products"]):
                raise PantryError(f"{change['name']} gibt es schon.")
        p.update(change)

    def delete_product(self, product_id: int) -> None:
        """Löscht auch Bestand und Barcodes des Artikels."""
        p = self.product(product_id)
        self.data["products"].remove(p)
        for table in ("stock", "barcodes"):
            self.data[table] = [x for x in self.data[table] if x["product_id"] != product_id]

    def rename_location(self, location_id: int, name: str) -> None:
        place, name = self.location(location_id), name.strip()
        if not name:
            raise PantryError("Wie heißt der Platz?")
        if any(x is not place and _same(x["name"], name) for x in self.data["locations"]):
            raise PantryError(f"{name} gibt es schon.")
        place["name"] = name

    def delete_location(self, location_id: int) -> None:
        place = self.location(location_id)
        if any(e["location_id"] == location_id for e in self.data["stock"]):
            raise PantryError("Hier liegt noch etwas. Räum den Platz zuerst leer.")
        if len(self.data["locations"]) == 1:
            raise PantryError("Einen Platz brauche ich mindestens.")
        self.data["locations"].remove(place)
        fallback = self.data["locations"][0]["id"]
        for p in self.data["products"]:
            if p["location_id"] == location_id:
                p["location_id"] = fallback

    def load(self, data: dict[str, Any]) -> None:
        """Vorrat übernehmen, nur solange noch keiner da ist."""
        if self.data["products"] or self.data["stock"]:
            raise PantryError("Hier ist schon ein Vorrat. Übernehmen geht nur in ein leeres Kühli.")
        with self._change():
            for k in ("products", "locations", "barcodes", "stock"):
                self.data[k] = deepcopy(data[k])
            used = [x["id"] for k in ("products", "locations", "stock") for x in self.data[k]]
            self.data["next"] = max([self.data["next"], *(i + 1 for i in used)])
            for k in ("products", "locations", "stock"):
                if len({x["id"] for x in self.data[k]}) != len(self.data[k]):
                    raise PantryError("Nummern sind doppelt vergeben.")
            if not self.data["locations"]:
                raise PantryError("Es fehlt mindestens ein Platz.")
            for p in self.data["products"]:
                self.location(p["location_id"])
            for e in self.data["stock"]:
                self.product(e["product_id"])
                self.location(e["location_id"])
            for b in self.data["barcodes"]:
                self.product(b["product_id"])
