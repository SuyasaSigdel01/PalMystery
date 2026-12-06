"""Palm reading: measurements in, cited rules out.

No model is called here. The reading is whatever the rule table says about
the features that were measured, printed as written.
"""

from rules import match


def read_palm(measurement):
    matched = match(measurement)

    return {
        "items": matched,
        "en": " ".join(item["en"] for item in matched),
        "ne": " ".join(item["ne"] for item in matched if item["ne"]),
        "unsourced": len([i for i in matched if i["source"] == "unsourced"]),
    }
