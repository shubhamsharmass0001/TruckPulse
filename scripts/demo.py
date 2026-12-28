"""Rehearse with a normal DT-101. Leaves the ticket audit available."""

import json
import os
import time
from urllib.request import urlopen, Request
from urllib.error import HTTPError

root = os.getenv("URL", "http://127.0.0.1:5173") + "/api/"


def call(path, body=None):
    with urlopen(
        Request(
            root + path,
            None if body is None else json.dumps(body).encode(),
            {"Content-Type": "application/json"},
        ),
        timeout=6,
    ) as r:
        return json.loads(r.read() or "null")


def select():
    return [
        t
        for t in call("state")["tickets"]
        if t["id"] == "DT-101"
        and t["fault"] == "Overheating"
        and t["status"] != "Closed"
    ]


def wait(condition):
    for _ in range(30):
        if condition():
            return
        time.sleep(1)
    raise AssertionError("Timed out")


def control(name):
    call("control/DT-101/" + name, {})


if __name__ == "__main__":
    assert not select(), "Resolve existing DT-101 incident first"
    control("Spike")
    time.sleep(7)
    assert not select()
    print("Brief spike filtered")
    control("Overheating")
    wait(select)
    time.sleep(3)
    (ticket,) = select()
    assert ticket["active"]
    print(ticket)

    def step(status):
        call(
            "ticket/" + str(ticket["num"]),
            dict(status=status, actor="Dispatcher", owner="Asha Rao", note=""),
        )

    for state in ["Acknowledged", "Assigned", "In progress"]:
        step(state)
    try:
        step("Resolved")
    except HTTPError as error:
        assert error.code == 400
    else:
        raise AssertionError("unexplained override")
    control("Normal")
    wait(lambda: not select()[0]["active"])
    step("Resolved")
    step("Closed")
    assert not select()
    events = [e["action"] for e in call("state")["events"] if e["num"] == ticket["num"]]
    assert events == [
        "Closed",
        "Resolved",
        "Recovered",
        "In progress",
        "Assigned",
        "Acknowledged",
        "Overheating",
    ], events
    print("PASS", events[::-1])
