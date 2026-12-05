import sys
import time
from datetime import datetime, timedelta, timezone

import rashifal
from db import DailyRashifal, SessionLocal

NEPAL_TZ = timezone(timedelta(hours=5, minutes=45))

MODELS = [
    "gemini-3.7-flash",
    "gemini-3.5-flash",
    "gemini-3.6-flash",
    "gemini-2.5-flash",
]


def warm(date_str):
    db = SessionLocal()

    existing = (
        db.query(DailyRashifal).filter(DailyRashifal.date_ad == date_str).count()
    )
    if existing:
        print("already cached:", existing, "rows for", date_str)
        return

    for model in MODELS:
        rashifal.MODEL = model
        print("trying", model, "...")
        try:
            rows = rashifal.get_for_date(db, date_str)
            print("done:", len(rows), "rows from", model)
            return
        except Exception as exc:
            print("  failed:", type(exc).__name__)
            time.sleep(2)

    print("every model failed, try again later")


if __name__ == "__main__":
    if len(sys.argv) > 1:
        warm(sys.argv[1])
    else:
        warm(datetime.now(NEPAL_TZ).strftime("%Y-%m-%d"))
