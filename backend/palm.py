import json
import os

from dotenv import load_dotenv
from google import genai
from google.genai import types

load_dotenv()

client = genai.Client(api_key=os.environ["GEMINI_API_KEY"])

MODELS = [
    "gemini-3.5-flash",
    "gemini-3.7-flash",
    "gemini-3.6-flash",
    "gemini-2.5-flash",
]

SHAPE_NOTES = {
    "earth": "square palm with shorter fingers; traditionally read as practical, steady and grounded",
    "air": "square palm with longer fingers; traditionally read as curious, communicative and analytical",
    "fire": "longer palm with shorter fingers; traditionally read as energetic, spontaneous and enthusiastic",
    "water": "longer palm with longer fingers; traditionally read as sensitive, imaginative and intuitive",
}


def describe(m):
    traits = []

    if m["index_to_ring"] < 0.97:
        traits.append(
            "index finger clearly shorter than the ring finger; traditionally read as drive and competitiveness"
        )
    elif m["index_to_ring"] > 1.03:
        traits.append(
            "index finger longer than the ring finger; traditionally read as leadership and self-assurance"
        )
    else:
        traits.append(
            "index and ring fingers almost equal; traditionally read as balance between ambition and patience"
        )

    if m["thumb_ratio"] > 0.85:
        traits.append(
            "a long thumb; traditionally read as willpower and determination"
        )
    elif m["thumb_ratio"] < 0.65:
        traits.append(
            "a short thumb; traditionally read as acting on feeling rather than planning"
        )

    if m["spread"] > 1.6:
        traits.append(
            "fingers held wide apart; traditionally read as openness and independence"
        )
    elif m["spread"] < 1.2:
        traits.append(
            "fingers held close together; traditionally read as caution and privacy"
        )

    if m["pinky_ratio"] > 0.80:
        traits.append(
            "a long little finger; traditionally read as ease with words and persuasion"
        )

    return traits


PROMPT = """You are writing a palm reading for a Nepali palmistry app.

What was measured from this photograph, as ratios against palm length:

- hand shape: {shape} ({note})
- middle finger {finger_ratio}, index {index_ratio}, ring {ring_ratio}, little {pinky_ratio}, thumb {thumb_ratio}
- index to ring ratio {index_to_ring}
- finger spread {spread}

Traditional meanings of what was found in this particular hand:
{traits}

Write a reading of 5 or 6 sentences that reflects THIS hand specifically.
Refer to at least three of the measured features above by name, so that a
different hand would produce a different reading. Keep it warm and general.

Rules:
- Never predict death, illness, pregnancy or any medical outcome.
- Never promise money, exam results or job offers.
- Do NOT mention the heart line, head line, life line, fate line, mounts
  or any other palm feature. None of them were measured, so anything you
  say about them would be invented.
- Write the Nepali and the English independently, each natural in its own
  language. Do not translate one into the other.

Return JSON in exactly this shape:
{{"ne": "...", "en": "..."}}
"""


def read_palm(measurement):
    traits = describe(measurement)

    prompt = PROMPT.format(
        shape=measurement["shape"],
        note=SHAPE_NOTES[measurement["shape"]],
        finger_ratio=measurement["finger_ratio"],
        index_ratio=measurement["index_ratio"],
        ring_ratio=measurement["ring_ratio"],
        pinky_ratio=measurement["pinky_ratio"],
        thumb_ratio=measurement["thumb_ratio"],
        index_to_ring=measurement["index_to_ring"],
        spread=measurement["spread"],
        traits="\n".join("- " + t for t in traits),
    )

    last_error = None

    for model in MODELS:
        try:
            response = client.models.generate_content(
                model=model,
                contents=prompt,
                config=types.GenerateContentConfig(
                    response_mime_type="application/json"
                ),
            )
            return json.loads(response.text)
        except Exception as exc:
            last_error = exc

    raise last_error
