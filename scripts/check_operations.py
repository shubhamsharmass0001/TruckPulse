"""Run only with scripts/check-operations on an isolated database schema."""

from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
import time
import os
import httpx

assert "currentSchema=ops_test_" in os.environ["SPRING_DATASOURCE_URL"]
client = httpx.Client(
    base_url="http://127.0.0.1:18091", headers={"X-Token": os.environ["TOKEN"]}
)


def get(path):
    return client.get("/api/" + path).raise_for_status().json()


def post(path, **data):
    return client.post(path, json=data).raise_for_status()


def sample(i, t, heat=110):
    return post(
        "/internal/engine",
        id=i,
        ts=t,
        oil=3.4,
        battery=27,
        rpm=1300,
        coolant=heat,
        fuel=12.2,
    )


def per(i):
    return [t for t in get("state")["tickets"] if t["id"] == i]


ts = int(time.time())
assert (
    client.post("/internal/engine", json={}, headers={"X-Token": ""}).status_code == 401
)
assert (
    client.post("/internal/engine", json={"id": "DT-101", "ts": ts}).status_code == 400
)
for i in ["DT-101", "DT-102", "DT-103"]:
    sample(i, ts - 6)
    sample(i, ts - 4)
    assert not per(i)
    with ThreadPoolExecutor(6) as pool:
        list(pool.map(lambda _: sample(i, ts - 2), range(12)))
    assert len(per(i)) == 1
sample("DT-101", ts - 5, 88)
quality = get("quality")[0]
assert quality["id"] == "DT-101"
assert quality["duplicates"] == 11 and quality["late"] == 1
assert get("state")["fleet"][0]["history"][-1]["coolant"] == 110
for t in [ts - 6, ts - 4, ts - 2]:
    post(
        "/internal/gps",
        device={"uniqueId": "TP-101"},
        position={
            "valid": True,
            "fixTime": datetime.fromtimestamp(t, timezone.utc).isoformat(),
            "latitude": 12,
            "longitude": 77,
            "speed": 20 if t < ts - 2 else 0,
        },
    )
path = f"timeline/DT-101?from={ts - 120}&to={ts + 120}"
review = get(path)
assert (
    review["samples"] == get(path)["samples"]
    and review["events"] == get(path)["events"]
)
assert len(review["samples"]) == 3
report = get(f"efficiency?from={ts - 120}&to={ts + 120}")[0]
assert report["id"] == "DT-101"
assert get(f"efficiency?from={ts - 120}&to={ts + 120}&id=DT-101") == [report]
assert report["km"] > 0 and report["litres"] > 0 and report["brakes"] == 1
print(
    "PASS auth, malformed data, 12 concurrent deliveries per vehicle, late isolation, timeline order, fuel and braking"
)


def visit(i):
    return client.post(
        "/api/visits",
        json=dict(
            id=i, bay=1, technician=i, starts=ts + 3600, tasks={per(i)[0]["num"]: 45}
        ),
    ).status_code


with ThreadPoolExecutor(2) as pool:
    assert sorted(pool.map(visit, ["DT-102", "DT-103"])) == [200, 409]
assert len(get("state")["visits"]) == 1
assert get("state")["visits"][0]["id"] in ("DT-102", "DT-103")
print("PASS competing workshop bookings")
n = per("DT-101")[0]["num"]


def advance(status):
    return client.post(
        "/api/ticket/" + str(n),
        json=dict(actor="Tester", owner="Test", status=status, note=""),
    )


for status in ("Acknowledged", "Assigned", "In progress"):
    advance(status).raise_for_status()
assert advance("Resolved").status_code == 400
for t in range(ts - 1, ts + 3):
    sample("DT-101", t, 95)
assert per("DT-101")[0]["active"]
sample("DT-101", ts + 3, 95)
assert not per("DT-101")[0]["active"]
for status in ("Resolved", "Closed"):
    advance(status).raise_for_status()
for t in range(ts + 4, ts + 7):
    while int(time.time()) + 5 < t:
        time.sleep(0.1)
    sample("DT-101", t)
assert per("DT-101")[0]["predecessor"] == n
post("/api/control/DT-101/Battery")
seed = get("state")["fleet"][0]["seed"]
post("/api/control/DT-101/Normal")
post("/api/control/DT-101/Replay")
assert get("state")["fleet"][0]["seed"] == seed
print("PASS five-sample recovery, ticket link and reproducible scenario")
