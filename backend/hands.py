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


def analyse(image_bytes):
    array = np.frombuffer(image_bytes, dtype=np.uint8)
    image = cv2.imdecode(array, cv2.IMREAD_COLOR)

    if image is None:
        return {"ok": False, "reason": "unreadable image"}

    height, width = image.shape[:2]
    rgb = cv2.cvtColor(image, cv2.COLOR_BGR2RGB)
    result = _hands.process(rgb)

    if not result.multi_hand_landmarks:
        return {"ok": False, "reason": "no hand found"}

    landmarks = result.multi_hand_landmarks[0].landmark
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
