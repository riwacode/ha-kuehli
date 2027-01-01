"""python -m unittest discover tests"""
from datetime import date
import importlib.util
from pathlib import Path
import unittest

spec = importlib.util.spec_from_file_location("pantry", Path(__file__).parents[1] / "custom_components/kuehli/pantry.py")
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)


class PantryTest(unittest.TestCase):
    def setUp(self):
        self.p = m.Pantry()
        self.add()

    def add(self, name="Milch", amount=3, date="2027-01-09", **kw):
        return self.p.add(name=name, amount=amount, date=date, **{"location_id": 1, "size": "1 l", **kw})

    def stock(self):
        return sorted((e["amount"], e["open"], e["size"]) for e in self.p.data["stock"])

    def test_add_merges_and_undo_keeps_older_packs(self):
        r = self.add(amount=2)
        self.assertEqual(self.stock(), [(5, False, "1 l")])
        self.p.undo(r["tx"])
        self.assertEqual(self.stock(), [(3, False, "1 l")])
        with self.assertRaises(m.PantryError):
            self.p.undo(r["tx"])

    def test_different_date_size_or_place_stays_separate(self):
        self.add(date=None); self.add(size="500 ml"); self.add(location_id=2)
        self.assertEqual(len(self.p.data["stock"]), 4)
        self.assertEqual(len(self.p.data["products"]), 1)

    def test_new_place_barcode_and_leading_zero(self):
        self.add("Seife", location_id=None, location="Bad", code="0012345678905", house=True)
        self.add("Seife", location_id=None, location=" bad ", code="012345678905", size="300 ml")
        self.assertEqual([x["name"] for x in self.p.data["locations"]][-1], "Bad")
        self.assertEqual(len(self.p.data["locations"]), 4)
        self.assertEqual([(b["code"], b["size"]) for b in self.p.data["barcodes"]], [("0012345678905", "300 ml")])

    def test_consume_open_and_undo(self):
        e = self.p.data["stock"][0]["id"]
        o = self.p.book([{"op": "open", "entry": e}])
        self.assertEqual(self.stock(), [(1, True, "1 l"), (2, False, "1 l")])
        r = self.p.book([{"op": "consume", "entry": e}])
        self.assertEqual(r["products"][0]["left"], 2)
        with self.assertRaises(m.PantryError):
            self.p.undo(o["tx"])
        self.p.undo(r["tx"]); self.p.undo(o["tx"])
        self.assertEqual(self.stock(), [(3, False, "1 l")])

    def test_booking_is_all_or_nothing(self):
        e, before = self.p.data["stock"][0]["id"], self.stock()
        with self.assertRaises(m.PantryError):
            self.p.book([{"op": "consume", "entry": e, "amount": 1}, {"op": "consume", "entry": 999}])
        with self.assertRaises(m.PantryError):
            self.p.book([{"op": "consume", "entry": e, "amount": 4}])
        self.assertEqual(self.stock(), before)
        n = len(self.p.data["locations"])
        with self.assertRaises(m.PantryError):
            self.add(product_id=999, location_id=None, location="Keller")
        self.assertEqual(len(self.p.data["locations"]), n)

    def test_measure_splits_and_sets_rest(self):
        e = self.p.data["stock"][0]["id"]
        r = self.p.measure(e, size="500 ml", count=1, rest=0.4)
        self.assertEqual(self.stock(), [(0.4, True, "500 ml"), (2, False, "1 l")])
        self.p.undo(r["tx"])
        r = self.p.measure(e, size="1 l", rest=0.5)
        self.assertEqual(self.stock(), [(0.5, True, "1 l"), (2, False, "1 l")])
        self.p.undo(r["tx"])
        r = self.p.measure(e, size="1 l", count=1, date="2027-02-01", location_id=2)
        self.assertEqual(sorted((x["amount"], x["date"], x["location_id"]) for x in self.p.data["stock"]), [(1, "2027-02-01", 2), (2, "2027-01-09", 1)])
        self.p.undo(r["tx"])
        self.assertFalse(self.p.measure(e, size="1 l", rest=1)["changed"])

    def test_open_packs_never_merge(self):
        for _ in range(2):
            e = next(x for x in self.p.data["stock"] if not x["open"])
            self.p.measure(e["id"], size="1 l", rest=0.5)
        self.assertEqual(self.stock(), [(0.5, True, "1 l"), (0.5, True, "1 l"), (1, False, "1 l")])
        self.assertEqual(self.p.count(self.p.data["products"][0]["id"]), 3)

    def test_due(self):
        self.add("Reis", date=None); self.add("Hack", date="2027-01-01")
        self.assertEqual([(x["name"], x["days"]) for x in self.p.due(date(2027, 1, 2), 7)], [("Hack", -1), ("Milch", 7)])

    def test_rename_and_delete(self):
        self.add("Reis", location_id=3, code="4000000000013")
        milk, rice = self.p.data["products"]
        for bad in ("reis ", " "):
            with self.assertRaises(m.PantryError):
                self.p.update_product(milk["id"], name=bad)
        with self.assertRaises(m.PantryError):
            self.p.delete_location(3)
        r = self.p.book([{"op": "consume", "entry": self.p.data["stock"][1]["id"], "amount": 3}])
        self.p.delete_location(3)
        self.assertEqual(rice["location_id"], 1)
        with self.assertRaises(m.PantryError):
            self.p.undo(r["tx"])
        self.p.delete_product(rice["id"])
        self.assertEqual(self.p.data["barcodes"], [])

    def test_first_places_follow_language(self):
        names = lambda *x: [l["name"] for l in m.Pantry(None, *x).data["locations"]]
        self.assertEqual(names("en-GB"), ["Fridge", "Freezer", "Pantry"])
        self.assertEqual(names("de"), names())

    def test_load_only_into_empty_and_checked(self):
        data = self.p.snapshot()
        with self.assertRaises(m.PantryError):
            self.p.load(data)
        q = m.Pantry(); q.load(data)
        q.add(name="Neu", amount=1, date=None, location_id=1)
        self.assertEqual(len({x["id"] for x in q.data["products"]}), 2)
        bad = {**data, "stock": [{**data["stock"][0], "product_id": 77}]}
        r = m.Pantry()
        with self.assertRaises(m.PantryError):
            r.load(bad)
        self.assertEqual(r.data["products"], [])


if __name__ == "__main__":
    unittest.main()
