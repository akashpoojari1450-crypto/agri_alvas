import base64
import io
import os
import sys
import tempfile
import unittest

tmp = tempfile.mkdtemp()
os.environ.update(
    AGRI_DB=os.path.join(tmp, "iot_test.db"),
    UPLOAD_DIR=os.path.join(tmp, "uploads"),
    DEMO_MODE="1",
)
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "backend"))

import seed  # noqa: E402
seed.seed(reset=True)
import app as A  # noqa: E402

# Valid 1x1 PNG bytes
PNG_BYTES = base64.b64decode(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=="
)
PNG_DATA_URL = "data:image/png;base64," + base64.b64encode(PNG_BYTES).decode()


class IoTAndCropProofTests(unittest.TestCase):
    def setUp(self):
        self.c = A.app.test_client()
        # Farmer 1 (9000000001) & Farmer 2 (9000000002) & Buyer 1 (9100000001)
        self.f1 = self._farmer_token("9000000001")
        self.f2 = self._farmer_token("9000000002")
        self.b1 = self.c.post("/api/auth/login", json={"login": "9100000001", "password": "buyer123"}).get_json()["token"]

    def _farmer_token(self, mobile):
        o = self.c.post("/api/auth/farmer/otp", json={"mobile": mobile}).get_json()
        if "demo_otp" in o:
            r = self.c.post("/api/auth/farmer/verify", json={"mobile": mobile, "otp": o["demo_otp"]}).get_json()
            return r["token"]
        # Fallback if rate-limited within 30s in same process: issue JWT directly for test helper
        with A.app.app_context():
            u = A.row(A.get_db(), "SELECT * FROM users WHERE mobile=?", (mobile,))
            return A.make_token(u)

    def _h(self, tok):
        return {"Authorization": "Bearer " + tok}

    def test_01_esp32_sensor_ingest_calibration_and_listing_isolation(self):
        # Farmer 1 creates a 5 qtl (500 kg) Tomato listing
        r_list = self.c.post(
            "/api/listings",
            headers=self._h(self.f1),
            json={
                "crop": "Tomato",
                "quantity_qtl": 5,
                "quality": "A",
                "min_price": 2000,
                "description": "Fresh 500 kg tomatoes",
            },
        )
        self.assertEqual(r_list.status_code, 201)
        l1 = r_list.get_json()
        self.assertEqual(l1["quantity_kg"], 500.0)
        self.assertEqual(l1["sensor_mode"], "none")
        self.assertEqual(l1["sensor_status"], "disconnected")
        self.assertIsNone(l1["sensor"])

        # Farmer 2 creates a separate listing
        l2 = self.c.post(
            "/api/listings",
            headers=self._h(self.f2),
            json={"crop": "Onion", "quantity_qtl": 10, "quality": "B", "min_price": 1500},
        ).get_json()

        # Get Farmer 1 device config & link ESP32 to listing l1
        cfg_res = self.c.get("/api/sensor/config", headers=self._h(self.f1)).get_json()
        dev_key = cfg_res["config"]["device_key"]
        put_cfg = self.c.put(
            "/api/sensor/config",
            headers=self._h(self.f1),
            json={
                "active_listing_id": l1["id"],
                "soil_calibrated": True,
                "soil_dry_raw": 3200,
                "soil_wet_raw": 1500,
                "moisture_dry_threshold": 35,
                "moisture_wet_threshold": 55,
                "gas_calibrated": False,
                "gas_sensor_model": "MQ-135 (Uncalibrated)",
            },
        )
        self.assertEqual(put_cfg.status_code, 200)

        # Reject empty payload
        self.assertEqual(
            self.c.post("/api/sensor/ingest", headers={"X-Device-Key": dev_key}, json={}).status_code,
            400,
        )

        # ESP32 sends soil_raw=2350 (50% calibrated between 3200 & 1500) + gas_raw=410 + NO ph
        ing = self.c.post(
            "/api/sensor/ingest",
            headers={"X-Device-Key": dev_key},
            json={"soil_raw": 2350, "gas_raw": 410, "probe_inserted": True},
        )
        self.assertEqual(ing.status_code, 200, ing.get_json())
        self.assertEqual(ing.get_json()["listing_id"], l1["id"])

        # Farmer 1 monitoring shows Connected + REAL SENSOR DATA + Moderate (50%) + Uncalibrated Gas Raw
        mon = self.c.get(f"/api/sensor/monitoring?listing_id={l1['id']}", headers=self._h(self.f1)).get_json()
        self.assertEqual(mon["connection_status"], "connected")
        self.assertEqual(mon["data_mode"], "real")
        self.assertEqual(mon["data_mode_label"], "REAL SENSOR DATA")
        self.assertEqual(mon["latest"]["moisture_calibrated"], 50.0)
        self.assertEqual(mon["latest"]["moisture_status"], "Moderate")
        self.assertEqual(mon["latest"]["gas_display"], 410)
        self.assertEqual(mon["latest"]["gas_unit"], "raw ADC")
        self.assertFalse(mon["latest"]["gas_calibrated"])
        self.assertIn("Uncalibrated", mon["latest"]["gas_disclaimer"])

        # Buyer viewing Listing 1 sees the exact same REAL SENSOR DATA
        d1 = self.c.get(f"/api/listings/{l1['id']}", headers=self._h(self.b1)).get_json()
        self.assertEqual(d1["sensor_monitoring"]["connection_status"], "connected")
        self.assertEqual(d1["sensor_monitoring"]["data_mode"], "real")
        self.assertEqual(d1["sensor_monitoring"]["latest"]["moisture_calibrated"], 50.0)
        self.assertEqual(d1["sensor_monitoring"]["latest"]["gas_display"], 410)
        self.assertNotIn("device_key", d1["sensor_monitoring"]["config"])

        # Strict isolation: Buyer viewing Farmer 2's Listing 2 sees NO sensor data (never Farmer 1's)
        d2 = self.c.get(f"/api/listings/{l2['id']}", headers=self._h(self.b1)).get_json()
        self.assertEqual(d2["sensor_monitoring"]["connection_status"], "disconnected")
        self.assertEqual(d2["sensor_monitoring"]["data_mode"], "none")
        self.assertIsNone(d2["sensor_monitoring"]["latest"])

        # Buyer calling /api/soil/readings without listing_id does NOT leak any farmer data
        leak_check = self.c.get("/api/soil/readings", headers=self._h(self.b1)).get_json()
        self.assertIsNone(leak_check["latest"])
        self.assertEqual(leak_check["history"], [])

        # Uncalibrated soil check: if soil_calibrated=False, % is NOT reported
        self.c.put("/api/sensor/config", headers=self._h(self.f1), json={"soil_calibrated": False})
        self.c.post("/api/sensor/ingest", headers={"X-Device-Key": dev_key}, json={"soil_raw": 2800, "moisture": 23.5, "gas_raw": 425})
        mon_uncal = self.c.get(f"/api/sensor/monitoring?listing_id={l1['id']}", headers=self._h(self.f1)).get_json()
        self.assertIsNone(mon_uncal["latest"]["moisture_calibrated"])
        self.assertEqual(mon_uncal["latest"]["soil_raw"], 2800)

    def test_02_demo_mode_is_clearly_labelled_and_disconnected(self):
        l = self.c.post(
            "/api/listings",
            headers=self._h(self.f2),
            json={"crop": "Rice", "quantity_qtl": 8, "quality": "A", "min_price": 2300},
        ).get_json()

        demo_res = self.c.post("/api/sensor/demo", headers=self._h(self.f2), json={"listing_id": l["id"]})
        self.assertEqual(demo_res.status_code, 200)
        body = demo_res.get_json()
        self.assertTrue(body["is_demo"])
        self.assertEqual(body["monitoring"]["data_mode"], "demo")
        self.assertEqual(body["monitoring"]["data_mode_label"], "DEMO DATA (Simulated)")
        # Real hardware connection status must remain disconnected in demo mode
        self.assertEqual(body["monitoring"]["connection_status"], "disconnected")

        # Clear demo readings
        self.assertEqual(self.c.delete(f"/api/sensor/demo?listing_id={l['id']}", headers=self._h(self.f2)).status_code, 200)
        after = self.c.get(f"/api/listings/{l['id']}", headers=self._h(self.b1)).get_json()
        self.assertEqual(after["sensor_monitoring"]["data_mode"], "none")

    def test_03_multi_photo_upload_validation_replace_delete_and_enquiry(self):
        l = self.c.post(
            "/api/listings",
            headers=self._h(self.f1),
            json={
                "crop": "Tomato",
                "quantity_qtl": 5,
                "quality": "A",
                "min_price": 2100,
                "images": [
                    {"image": PNG_DATA_URL, "growth_stage": "growing", "description": "Early vegetative stage"}
                ],
            },
        ).get_json()
        self.assertEqual(l["image_count"], 1)
        self.assertEqual(l["images"][0]["growth_stage"], "growing")
        self.assertIn("Farmer-uploaded photograph", l["images"][0]["attribution"])

        # Multipart upload of 2 additional stage photos
        up = self.c.post(
            f"/api/listings/{l['id']}/images",
            headers=self._h(self.f1),
            data={
                "files": [
                    (io.BytesIO(PNG_BYTES), "leaves.png"),
                    (io.BytesIO(PNG_BYTES), "harvested.png"),
                ],
                "growth_stages": ["leaves", "harvested"],
                "descriptions": ["Healthy green leaves", "Harvested crates"],
            },
            content_type="multipart/form-data",
        )
        self.assertEqual(up.status_code, 201, up.get_json())
        self.assertEqual(len(up.get_json()["images"]), 3)

        # Reject bad file signature
        bad = self.c.post(
            f"/api/listings/{l['id']}/images",
            headers=self._h(self.f1),
            data={"files": [(io.BytesIO(b"not an image"), "fake.png")]},
            content_type="multipart/form-data",
        )
        self.assertEqual(bad.status_code, 400)

        # Update/replace description on image #2
        img2_id = up.get_json()["images"][1]["id"]
        upd = self.c.put(
            f"/api/listings/{l['id']}/images/{img2_id}",
            headers=self._h(self.f1),
            json={"growth_stage": "fruiting", "description": "Updated fruiting stage"},
        )
        self.assertEqual(upd.status_code, 200)
        self.assertEqual(upd.get_json()["images"][1]["growth_stage"], "fruiting")
        self.assertEqual(upd.get_json()["images"][1]["description"], "Updated fruiting stage")

        # Delete image #2
        dlt = self.c.delete(f"/api/listings/{l['id']}/images/{img2_id}", headers=self._h(self.f1))
        self.assertEqual(dlt.status_code, 200)
        self.assertEqual(len(dlt.get_json()["images"]), 2)

        # Buyer enquiry & farmer reply
        enq = self.c.post(
            f"/api/listings/{l['id']}/enquiries",
            headers=self._h(self.b1),
            json={"message": "Can you pack in 25 kg crates?"},
        )
        self.assertEqual(enq.status_code, 201)
        eid = enq.get_json()["enquiry"]["id"]

        rep = self.c.post(
            f"/api/enquiries/{eid}/reply",
            headers=self._h(self.f1),
            json={"reply": "Yes, crates are available for pickup tomorrow."},
        )
        self.assertEqual(rep.status_code, 200)

        det = self.c.get(f"/api/listings/{l['id']}", headers=self._h(self.b1)).get_json()
        self.assertEqual(len(det["enquiries"]), 1)
        self.assertEqual(det["enquiries"][0]["reply"], "Yes, crates are available for pickup tomorrow.")


if __name__ == "__main__":
    unittest.main(verbosity=2)
