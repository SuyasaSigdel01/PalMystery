import math
import statistics

import cv2
import mediapipe as mp
import numpy as np

mp_hands = mp.solutions.hands

_hands = mp_hands.Hands(
    static_image_mode=True,
    max_num_hands=1,
    min_detection_confidence=0.5,
)

MIN_FILL = 0.15
MAX_OFFSET = 0.2
MIN_SHARPNESS = 60.0

WRIST = 0
INDEX_MCP = 5
MIDDLE_MCP = 9
PINKY_MCP = 17
INDEX_TIP = 8
PINKY_TIP = 20

FINGERS = {
    "thumb": [1, 2, 3, 4],
    "index": [5, 6, 7, 8],
    "middle": [9, 10, 11, 12],
    "ring": [13, 14, 15, 16],
    "pinky": [17, 18, 19, 20],
}

NUMERIC = [
    "palm_ratio",
    "finger_ratio",
    "thumb_ratio",
    "index_ratio",
    "ring_ratio",
    "pinky_ratio",
    "index_to_ring",
    "spread",
]


def _distance(a, b):
    return math.hypot(a.x - b.x, a.y - b.y)


def _chain_length(landmarks, indices):
    total = 0.0
    for first, second in zip(indices, indices[1:]):
        total = total + _distance(landmarks[first], landmarks[second])
    return total


def _shape_from(palm_ratio, finger_ratio):
    square_palm = palm_ratio >= 0.95
    long_fingers = finger_ratio >= 1.0

    if square_palm and not long_fingers:
        return "earth"
    if square_palm and long_fingers:
        return "air"
    if not square_palm and not long_fingers:
        return "fire"
    return "water"


def _landmarks(image_bytes):
    array = np.frombuffer(image_bytes, dtype=np.uint8)
    image = cv2.imdecode(array, cv2.IMREAD_COLOR)

    if image is None:
        return None, None

    rgb = cv2.cvtColor(image, cv2.COLOR_BGR2RGB)
    result = _hands.process(rgb)

    if not result.multi_hand_landmarks:
        return image, None

    return image, result.multi_hand_landmarks[0].landmark


def analyse(image_bytes):
    image, landmarks = _landmarks(image_bytes)

    if image is None:
        return {"ok": False, "reason": "unreadable image"}

    if landmarks is None:
        return {"ok": False, "reason": "no hand found"}

    height, width = image.shape[:2]

    xs = [lm.x for lm in landmarks]
    ys = [lm.y for lm in landmarks]

    fill = (max(xs) - min(xs)) * (max(ys) - min(ys))
    centre_x = (max(xs) + min(xs)) / 2.0
    centre_y = (max(ys) + min(ys)) / 2.0

    grey = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
    sharpness = float(cv2.Laplacian(grey, cv2.CV_64F).var())

    problems = []
    if fill < MIN_FILL:
        problems.append("hand too far away")
    if abs(centre_x - 0.5) > MAX_OFFSET or abs(centre_y - 0.5) > MAX_OFFSET:
        problems.append("hand not centred")
    if sharpness < MIN_SHARPNESS:
        problems.append("image blurry")

    return {
        "ok": len(problems) == 0,
        "reason": ", ".join(problems) if problems else "good",
        "fill": round(fill, 3),
        "centre": [round(centre_x, 3), round(centre_y, 3)],
        "sharpness": round(sharpness, 1),
        "size": [width, height],
    }


def measure(image_bytes):
    image, landmarks = _landmarks(image_bytes)

    if image is None:
        return {"ok": False, "reason": "unreadable image"}

    if landmarks is None:
        return {"ok": False, "reason": "no hand found"}

    palm_width = _distance(landmarks[INDEX_MCP], landmarks[PINKY_MCP])
    palm_length = _distance(landmarks[WRIST], landmarks[MIDDLE_MCP])

    if palm_length == 0 or palm_width == 0:
        return {"ok": False, "reason": "degenerate landmarks"}

    lengths = {}
    for name, indices in FINGERS.items():
        lengths[name] = _chain_length(landmarks, indices) / palm_length

    palm_ratio = palm_width / palm_length
    finger_ratio = lengths["middle"]
    index_to_ring = lengths["index"] / lengths["ring"] if lengths["ring"] else 0
    spread = _distance(landmarks[INDEX_TIP], landmarks[PINKY_TIP]) / palm_width

    return {
        "ok": True,
        "shape": _shape_from(palm_ratio, finger_ratio),
        "palm_ratio": round(palm_ratio, 3),
        "finger_ratio": round(finger_ratio, 3),
        "thumb_ratio": round(lengths["thumb"], 3),
        "index_ratio": round(lengths["index"], 3),
        "ring_ratio": round(lengths["ring"], 3),
        "pinky_ratio": round(lengths["pinky"], 3),
        "index_to_ring": round(index_to_ring, 3),
        "spread": round(spread, 3),
    }


def measure_many(images):
    if not images:
        return {"ok": False, "reason": "no images"}

    results = [measure(image) for image in images]
    good = [r for r in results if r.get("ok")]

    if not good:
        return results[0]

    merged = {"ok": True, "frames_used": len(good), "frames_sent": len(results)}

    for key in NUMERIC:
        values = [r[key] for r in good]
        merged[key] = round(statistics.median(values), 3)
        merged[key + "_spread"] = round(max(values) - min(values), 3)

    merged["shape"] = _shape_from(merged["palm_ratio"], merged["finger_ratio"])

    return merged
