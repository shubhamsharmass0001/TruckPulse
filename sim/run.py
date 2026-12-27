"""Two independent input paths, sharing only vehicle ID and UTC second."""

import base64
import json
import math
import os
import time
from urllib.request import Request, urlopen
from urllib.parse import urlencode
from concurrent.futures import ThreadPoolExecutor

API = "http://" + os.getenv("API_HOST", "127.0.0.1") + ":18081"
TRACK = "http://" + os.getenv("TRACK_HOST", "127.0.0.1")
# Bengaluru corridor endpoints
ROUTES = [
    (13.035, 77.598, 13.061, 77.593),
    (12.975, 77.71, 12.991, 77.724),
    (12.916, 77.623, 12.917, 77.646),
    (13.023, 77.553, 13.009, 77.565),
    (12.978, 77.641, 12.96, 77.641),
    (12.856, 77.667, 12.881, 77.649),
    (12.913, 77.483, 12.928, 77.509),
    (12.956, 77.701, 12.938, 77.695),
    (13.048, 77.51, 13.034, 77.531),
    (12.93, 77.585, 12.909, 77.586),
    (13.025, 77.627, 13.052, 77.642),
    (13.001, 77.678, 13.01, 77.699),
]


def request(url, body=None, headers=None):
    with urlopen(
        Request(
            url,
            None if body is None else json.dumps(body).encode(),
            {"Content-Type": "application/json", **(headers or {})},
        ),
        timeout=3,
    ) as r:
        return r.read()


def provision(fleet):
    user = "dispatcher@truckpulse.local"
    password = os.environ["TRACK_PASS"]
    auth = {
        "Authorization": "Basic "
        + base64.b64encode(f"{user}:{password}".encode()).decode()
    }
    root = TRACK + ":18082/api/"
    if json.loads(request(root + "server")).get("newServer"):
        request(root + "users", dict(name="Dispatcher", email=user, password=password))
    devices = {
        d["uniqueId"] for d in json.loads(request(root + "devices", headers=auth))
    }
    for item in fleet:
        if item["id"] not in devices:
            request(root + "devices", dict(name=item["id"], uniqueId=item["id"]), auth)


def signals(item, t):
    i = int(item["id"][3:]) - 101
    a, b, c, d = ROUTES[i]
    f = item["scenario"]
    age = t - item["changed"]
    phase = (age + item.get("seed", 731)) / 4 + i
    # A scheduled stop at each end of the route. Scenario replay changes
    # the engine waveform without jumping the vehicle to another road.
    leg, elapsed = divmod(t + i * 47, 264)
    progress = min(1, elapsed / 240)
    u = progress if leg % 2 else 1 - progress
    moving = elapsed < 240
    speed = math.hypot((a - c) * 111, (b - d) * 108) * 15 if moving else 0
    engine = dict(
        id=item["id"],
        ts=t,
        rpm=round(
            (1450 if moving else 650) + (210 if moving else 25) * math.cos(phase)
        ),
        fuel=round(
            2.1 + (speed * (0.245 + 0.009 * (i % 4))) + 0.1 * math.cos(phase), 2
        ),
        coolant=round(
            (112 if f == "Overheating" or f == "Spike" and age < 3 else 86 + i % 5)
            + 2 * math.sin(phase),
            1,
        ),
        oil=round((1 if f == "Oil pressure" else 3.6) + 0.2 * math.cos(phase), 2),
        battery=round(
            27.2
            + 0.3 * math.sin(phase)
            - (min(5.5, max(0, age) * 0.8) if f == "Battery" else 0),
            1,
        ),
    )
    if f == "Frozen coolant":
        engine["coolant"] = 87.3
    gps = dict(
        id=item["id"],
        timestamp=t,
        lat=a + (c - a) * u,
        lon=b + (d - b) * u,
        speed=speed / 1.852,
    )
    return engine, None if f == "GPS loss" and (
        item["changed"] or item.get("has_fix")
    ) else gps


def send(item, t):
    if item["paused"]:
        return
    engine, gps = signals(item, t)
    request(API + "/internal/engine", engine, {"X-Token": os.environ["TOKEN"]})
    if gps:
        request(TRACK + ":15055/?" + urlencode(gps))


if __name__ == "__main__":
    ready = False
    with ThreadPoolExecutor(12) as pool:
        while True:
            tick = time.time()
            try:
                fleet = json.loads(request(API + "/api/config"))
                if not ready:
                    try:
                        provision(fleet)
                        ready = True
                    except Exception as error:
                        print("Provisioning:", error, flush=True)
                jobs = [pool.submit(send, item, int(tick)) for item in fleet]
                for j in jobs:
                    j.result()
            except Exception as error:
                print("Retry:", error, flush=True)
                ready = False
            time.sleep(max(0.3, 2 + tick - time.time()))
