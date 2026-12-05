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

PROMPT = """You are writing a palm reading for a Nepali palmistry app.

What was actually measured from the photograph:
- hand shape: {shape}
- palm width divided by palm length: {palm_ratio}
- middle finger length divided by palm length: {finger_ratio}

Traditional palmistry meaning of this hand shape: {note}

Write a reading of 4 or 5 sentences based only on the hand shape above.
Name the shape. Keep it warm and general.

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
    shape = measurement["shape"]

    prompt = PROMPT.format(
        shape=shape,
        palm_ratio=measurement["palm_ratio"],
        finger_ratio=measurement["finger_ratio"],
        note=SHAPE_NOTES[shape],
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
