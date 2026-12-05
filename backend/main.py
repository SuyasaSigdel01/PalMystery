import base64
from datetime import datetime, timedelta, timezone

import bcrypt
import jwt
from fastapi import Depends, FastAPI, File, Header, HTTPException, UploadFile
from pydantic import BaseModel
from sqlalchemy.orm import Session

from db import Base, Reading, User, engine, get_db
from hands import analyse, measure, measure_many
from jyotish import moon_rashi
from palm import read_palm
from rashifal import get_for_date

SECRET_KEY = "dev-secret-change-me"
ALGORITHM = "HS256"
TOKEN_HOURS = 24
NEPAL_TZ = timezone(timedelta(hours=5, minutes=45))

Base.metadata.create_all(bind=engine)

app = FastAPI()


class Credentials(BaseModel):
    email: str
    password: str


class BirthDetails(BaseModel):
    birth_date: str
    birth_time: str
    birth_place: str = None
    latitude: float = None
    longitude: float = None


class ImagePayload(BaseModel):
    image: str = None
    images: list = None
    token: str = None


def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode(), bcrypt.gensalt()).decode()


def check_password(password: str, password_hash: str) -> bool:
    return bcrypt.checkpw(password.encode(), password_hash.encode())


def make_token(user_id: int) -> str:
    payload = {
        "sub": str(user_id),
        "exp": datetime.now(timezone.utc) + timedelta(hours=TOKEN_HOURS),
    }
    return jwt.encode(payload, SECRET_KEY, algorithm=ALGORITHM)


def nepal_today() -> str:
    return datetime.now(NEPAL_TZ).strftime("%Y-%m-%d")


def parse_birth_time(value):
    if not value:
        return None

    text = value.strip().lower().replace(".", ":")

    suffix = None
    for marker in ("am", "pm"):
        if text.endswith(marker):
            suffix = marker
            text = text[: -len(marker)].strip()

    if ":" in text:
        parts = text.split(":")
    elif len(text) == 4 and text.isdigit():
        parts = [text[:2], text[2:]]
    else:
        return None

    if len(parts) != 2:
        return None

    try:
        hour = int(parts[0])
        minute = int(parts[1])
    except ValueError:
        return None

    if suffix == "pm" and hour < 12:
        hour = hour + 12
    if suffix == "am" and hour == 12:
        hour = 0

    if hour < 0 or hour > 23 or minute < 0 or minute > 59:
        return None

    return hour, minute


def parse_birth_date(value):
    if not value:
        return None

    try:
        parts = [int(p) for p in value.strip().split("-")]
    except ValueError:
        return None

    if len(parts) != 3:
        return None

    return parts[0], parts[1], parts[2]


def user_from_token(token: str, db: Session) -> User:
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
    except jwt.PyJWTError:
        raise HTTPException(status_code=401, detail="Invalid token")

    user = db.query(User).filter(User.id == int(payload["sub"])).first()
    if not user:
        raise HTTPException(status_code=401, detail="User not found")

    return user


def get_current_user(
    authorization: str = Header(None), db: Session = Depends(get_db)
) -> User:
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Missing token")

    return user_from_token(authorization.split(" ", 1)[1], db)


def rashi_for(user: User):
    date_parts = parse_birth_date(user.birth_date)
    time_parts = parse_birth_time(user.birth_time)

    if not date_parts or not time_parts:
        return None

    year, month, day = date_parts
    hour, minute = time_parts

    return moon_rashi(year, month, day, hour, minute)


@app.get("/health")
def health():
    return {"status": "ok"}


@app.post("/signup")
def signup(creds: Credentials, db: Session = Depends(get_db)):
    existing = db.query(User).filter(User.email == creds.email).first()
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")

    user = User(email=creds.email, password_hash=hash_password(creds.password))
    db.add(user)
    db.commit()
    db.refresh(user)
    return {"token": make_token(user.id)}


@app.post("/login")
def login(creds: Credentials, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == creds.email).first()
    if not user or not check_password(creds.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Wrong email or password")

    return {"token": make_token(user.id)}


@app.get("/profile")
def read_profile(user: User = Depends(get_current_user)):
    return {
        "email": user.email,
        "birth_date": user.birth_date,
        "birth_time": user.birth_time,
        "birth_place": user.birth_place,
        "rashi": rashi_for(user),
    }


@app.put("/profile")
def update_profile(
    details: BirthDetails,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if not parse_birth_date(details.birth_date):
        raise HTTPException(
            status_code=400, detail="Birth date must look like 2005-09-25"
        )

    if not parse_birth_time(details.birth_time):
        raise HTTPException(
            status_code=400, detail="Birth time must look like 04:30 or 4:30 am"
        )

    user.birth_date = details.birth_date
    user.birth_time = details.birth_time
    user.birth_place = details.birth_place
    user.latitude = details.latitude
    user.longitude = details.longitude

    db.commit()
    db.refresh(user)

    return {"ok": True, "rashi": rashi_for(user)}


@app.get("/rashifal")
def rashifal(date: str = None, db: Session = Depends(get_db)):
    day = date or nepal_today()

    try:
        rows = get_for_date(db, day)
    except Exception:
        return {"date": day, "readings": [], "error": "Rashifal not ready yet"}

    return {
        "date": day,
        "readings": [
            {"rashi": r.rashi, "ne": r.text_ne, "en": r.text_en} for r in rows
        ],
    }


@app.post("/detect-hand")
def detect_hand(payload: ImagePayload):
    return analyse(base64.b64decode(payload.image))


@app.post("/measure-hand")
async def measure_hand(file: UploadFile = File(...)):
    content = await file.read()
    return measure(content)


@app.post("/read-palm")
def read_palm_endpoint(payload: ImagePayload, db: Session = Depends(get_db)):
    if not payload.token:
        raise HTTPException(status_code=401, detail="Missing token")

    user = user_from_token(payload.token, db)

    raw = payload.images or ([payload.image] if payload.image else [])
    if not raw:
        raise HTTPException(status_code=400, detail="No image supplied")

    frames = [base64.b64decode(item) for item in raw]

    measurement = measure_many(frames)
    if not measurement["ok"]:
        raise HTTPException(status_code=400, detail=measurement["reason"])

    reading = read_palm(measurement)

    row = Reading(
        user_id=user.id,
        created_at=datetime.now(NEPAL_TZ).strftime("%Y-%m-%d %H:%M"),
        shape=measurement["shape"],
        palm_ratio=measurement["palm_ratio"],
        finger_ratio=measurement["finger_ratio"],
        text_ne=reading["ne"],
        text_en=reading["en"],
    )
    db.add(row)
    db.commit()

    return {"measurement": measurement, "reading": reading}


@app.get("/readings")
def list_readings(
    user: User = Depends(get_current_user), db: Session = Depends(get_db)
):
    rows = (
        db.query(Reading)
        .filter(Reading.user_id == user.id)
        .order_by(Reading.id.desc())
        .all()
    )

    return {
        "readings": [
            {
                "id": r.id,
                "created_at": r.created_at,
                "shape": r.shape,
                "palm_ratio": r.palm_ratio,
                "finger_ratio": r.finger_ratio,
                "ne": r.text_ne,
                "en": r.text_en,
            }
            for r in rows
        ]
    }


