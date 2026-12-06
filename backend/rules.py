"""Palmistry rules.

Each rule maps one measured feature to what a traditional source says about
it. Nothing here is generated: if a rule fires, its text is printed as
written, with its source.

Fill in `ne` and `source` as you work through your texts. A rule with an
empty source is marked unsourced in the output, so nothing slips through
uncited.
"""

RULES = [
    {
        "id": "shape-earth",
        "feature": "shape",
        "when": lambda m: m["shape"] == "earth",
        "shown": lambda m: m["shape"],
        "en": "Square palm with shorter fingers, called an earth hand. Traditionally read as practical, steady and grounded.",
        "ne": "",
        "source": "",
    },
    {
        "id": "shape-air",
        "feature": "shape",
        "when": lambda m: m["shape"] == "air",
        "shown": lambda m: m["shape"],
        "en": "Square palm with longer fingers, called an air hand. Traditionally read as curious, communicative and analytical.",
        "ne": "",
        "source": "",
    },
    {
        "id": "shape-fire",
        "feature": "shape",
        "when": lambda m: m["shape"] == "fire",
        "shown": lambda m: m["shape"],
        "en": "Longer palm with shorter fingers, called a fire hand. Traditionally read as energetic and spontaneous.",
        "ne": "",
        "source": "",
    },
    {
        "id": "shape-water",
        "feature": "shape",
        "when": lambda m: m["shape"] == "water",
        "shown": lambda m: m["shape"],
        "en": "Longer palm with longer fingers, called a water hand. Traditionally read as sensitive and imaginative.",
        "ne": "",
        "source": "",
    },
    {
        "id": "index-shorter-than-ring",
        "feature": "index_to_ring",
        "when": lambda m: m["index_to_ring"] < 0.97,
        "shown": lambda m: m["index_to_ring"],
        "en": "The index finger measures shorter than the ring finger. Traditionally read as drive and competitiveness.",
        "ne": "",
        "source": "",
    },
    {
        "id": "index-longer-than-ring",
        "feature": "index_to_ring",
        "when": lambda m: m["index_to_ring"] > 1.03,
        "shown": lambda m: m["index_to_ring"],
        "en": "The index finger measures longer than the ring finger. Traditionally read as leadership and self-assurance.",
        "ne": "",
        "source": "",
    },
    {
        "id": "index-equals-ring",
        "feature": "index_to_ring",
        "when": lambda m: 0.97 <= m["index_to_ring"] <= 1.03,
        "shown": lambda m: m["index_to_ring"],
        "en": "The index and ring fingers measure almost equal. Traditionally read as a balance between ambition and patience.",
        "ne": "",
        "source": "",
    },
    {
        "id": "thumb-long",
        "feature": "thumb_ratio",
        "when": lambda m: m["thumb_ratio"] > 0.85,
        "shown": lambda m: m["thumb_ratio"],
        "en": "The thumb measures long against the palm. Traditionally read as willpower and determination.",
        "ne": "",
        "source": "",
    },
    {
        "id": "thumb-short",
        "feature": "thumb_ratio",
        "when": lambda m: m["thumb_ratio"] < 0.65,
        "shown": lambda m: m["thumb_ratio"],
        "en": "The thumb measures short against the palm. Traditionally read as acting on feeling rather than planning.",
        "ne": "",
        "source": "",
    },
    {
        "id": "fingers-wide",
        "feature": "spread",
        "when": lambda m: m["spread"] > 1.6,
        "shown": lambda m: m["spread"],
        "en": "The fingers are held wide apart. Traditionally read as openness and independence.",
        "ne": "",
        "source": "",
    },
    {
        "id": "fingers-close",
        "feature": "spread",
        "when": lambda m: m["spread"] < 1.2,
        "shown": lambda m: m["spread"],
        "en": "The fingers are held close together. Traditionally read as caution and privacy.",
        "ne": "",
        "source": "",
    },
    {
        "id": "pinky-long",
        "feature": "pinky_ratio",
        "when": lambda m: m["pinky_ratio"] > 0.80,
        "shown": lambda m: m["pinky_ratio"],
        "en": "The little finger measures long against the palm. Traditionally read as ease with words.",
        "ne": "",
        "source": "",
    },
]


def match(measurement):
    matched = []

    for rule in RULES:
        try:
            fired = rule["when"](measurement)
        except KeyError:
            continue

        if not fired:
            continue

        matched.append(
            {
                "id": rule["id"],
                "feature": rule["feature"],
                "value": rule["shown"](measurement),
                "en": rule["en"],
                "ne": rule["ne"],
                "source": rule["source"] or "unsourced",
            }
        )

    return matched


def coverage():
    total = len(RULES)
    sourced = len([r for r in RULES if r["source"]])
    translated = len([r for r in RULES if r["ne"]])
    return {"rules": total, "sourced": sourced, "translated": translated}
