"""Native-only isolated test on seeded DT-111. Leaves a recovered ticket."""

import concurrent.futures
import os
import time
from demo import call, wait
import httpx

vehicle = "DT-111"


def scenario(value):
    call("control/" + vehicle + "/" + value, {})


def oil():
    return [
        t
        for t in call("state")["tickets"]
        if t["id"] == vehicle
        and t["fault"] == "Oil pressure"
        and t["status"] != "Closed"
    ]


assert not oil()
scenario("Pause")
try:
    time.sleep(6)
    now = int(time.time())
    with httpx.Client(headers={"X-Token": os.environ["TOKEN"]}) as client:

        def post(t):
            r = client.post(
                "http://127.0.0.1:18081/internal/engine",
                json=dict(ts=t, id=vehicle, oil=1.5, coolant=85, rpm=1400, battery=27),
            )
            r.raise_for_status()

        post(now - 4)
        post(now - 2)
        with concurrent.futures.ThreadPoolExecutor(12) as pool:
            list(pool.map(post, [now] * 24))
    (item,) = oil()
    assert item["active"]
    print("PASS 24 parallel deliveries", item)
finally:
    scenario("Resume")
wait(lambda: not oil()[0]["active"])
print("PASS recovered")
