from pathlib import Path
from typing import Any, Dict
import numpy as np
import pandas as pd
import joblib
from fastapi import FastAPI, Query, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

ROOT = Path(__file__).resolve().parents[1]
CSV = ROOT / "data" / "housing.csv"
MODEL_PATH = ROOT / "models" / "model.joblib"

CITIES = {
    "San Francisco": (-122.4194, 37.7749),
    "Los Angeles": (-118.2437, 34.0522),
    "San Diego": (-117.1611, 32.7157),
    "Sacramento": (-121.4944, 38.5816),
    "San Jose": (-121.8863, 37.3382),
    "Fresno": (-119.7871, 36.7378),
}
OCEAN_CATEGORIES = ["INLAND", "NEAR BAY", "NEAR OCEAN", "<1H OCEAN"]

# FastAPI & CORS
app = FastAPI(title="California Housing API")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

df_raw = pd.read_csv(CSV)


def fe_for_training_space(df: pd.DataFrame) -> pd.DataFrame:
    df = df.copy()
    if "median_house_value" in df.columns:
        df = df[df["median_house_value"] < 500000]
    if "ocean_proximity" in df.columns:
        df = df[df["ocean_proximity"] != "ISLAND"]
    if "total_bedrooms" in df.columns:
        df["total_bedrooms"] = df["total_bedrooms"].fillna(
            df["total_bedrooms"].median()
        )

    df["rooms_per_household"] = df["total_rooms"] / df["households"]
    df["bedrooms_per_room"] = df["total_bedrooms"] / df["total_rooms"]
    df["population_per_household"] = df["population"] / df["households"]

    for city, (lon_c, lat_c) in CITIES.items():
        col = f"distance_to_{city.lower().replace(' ', '_')}"
        df[col] = np.sqrt(
            (df["longitude"] - lon_c) ** 2 + (df["latitude"] - lat_c) ** 2
        )

    if "ocean_proximity" in df.columns:
        df = pd.get_dummies(df, columns=["ocean_proximity"], prefix="ocean")
        if "ocean_<1H OCEAN" in df.columns:
            df = df.rename(columns={"ocean_<1H OCEAN": "ocean_LT_1H_OCEAN"})
    return df


_space_df = fe_for_training_space(df_raw)
TARGET_COL = "median_house_value" if "median_house_value" in _space_df.columns else None
EXPECTED_COLS = [c for c in _space_df.columns if c != TARGET_COL]
OCEAN_ONEHOT_COLS = [c for c in EXPECTED_COLS if c.startswith("ocean_")]


def _neighbor_base(df: pd.DataFrame) -> pd.DataFrame:
    df = df.copy()
    df = df[df["median_house_value"] < 500000]
    df = df[df["ocean_proximity"] != "ISLAND"]
    df["total_bedrooms"] = df["total_bedrooms"].fillna(df["total_bedrooms"].median())
    denom = df["households"].replace(0, np.nan)
    df["population_per_household"] = (df["population"] / denom).fillna(
        (df["population"] / df["households"].replace(0, 1)).median()
    )
    return df[
        [
            "longitude",
            "latitude",
            "households",
            "population_per_household",
            "median_income",
            "ocean_proximity",
        ]
    ].copy()


NEIGHBOR_BASE_DF = _neighbor_base(df_raw)

# Modeli yükle
model = joblib.load(MODEL_PATH)


def geo_dist(lon, lat, lon2, lat2) -> float:
    return float(np.sqrt((lon - lon2) ** 2 + (lat - lat2) ** 2))


def one_hot_ocean(ocean_proximity: str) -> Dict[str, int]:
    vals = {f"ocean_{k}": 0 for k in OCEAN_CATEGORIES}
    if ocean_proximity in OCEAN_CATEGORIES:
        vals[f"ocean_{ocean_proximity}"] = 1
    if "ocean_<1H OCEAN" in vals:
        vals["ocean_LT_1H_OCEAN"] = vals.pop("ocean_<1H OCEAN")
    return vals


def neighborhood_stats(lon: float, lat: float, k: int = 200) -> Dict[str, Any]:
    tmp = NEIGHBOR_BASE_DF.copy()
    tmp["__dist"] = np.sqrt(
        (tmp["longitude"] - lon) ** 2 + (tmp["latitude"] - lat) ** 2
    )
    nearest = tmp.nsmallest(min(k, len(tmp)), "__dist")
    H = float(nearest["households"].mean())
    pph = float(nearest["population_per_household"].mean())
    income = float(nearest["median_income"].mean())
    try:
        ocean = str(nearest["ocean_proximity"].mode().iloc[0])
    except Exception:
        ocean = "INLAND"
    return {"H": H, "pph": pph, "income": income, "ocean": ocean}


def prepare_features(payload: Dict[str, Any]) -> pd.DataFrame:
    """
    Frontend artık sadece şunları yollar:
      - longitude, latitude
      - rooms, bedrooms, housing_median_age

    household_size, median_income, ocean_proximity
    komşuluk istatistikleri ile otomatik doldurulur.
    """
    try:
        lon = float(payload["longitude"])
        lat = float(payload["latitude"])
        rooms = float(payload["rooms"])
        bedrooms = float(payload["bedrooms"])
        housing_median_age = float(payload["housing_median_age"])
    except KeyError as e:
        raise HTTPException(status_code=422, detail=f"Missing field: {e.args[0]}")
    except ValueError as e:
        raise HTTPException(status_code=422, detail=f"Invalid numeric value: {str(e)}")

    if rooms < 1:
        raise HTTPException(status_code=422, detail="Oda sayısı en az 1 olmalıdır.")
    if bedrooms < 0 or bedrooms > rooms:
        raise HTTPException(
            status_code=422,
            detail="Yatak odası sayısı oda sayısından küçük olmalıdır.",
        )

    # Komşuluk tabanlı değerler
    nb = neighborhood_stats(lon, lat, k=200)

    median_income = nb["income"]

    population_per_household = nb["pph"]

    # Ocean: komşuluktan al yoksa INLAND
    ocean_proximity = nb.get("ocean") or "INLAND"

    # Hane sayısı (blok)
    H = nb["H"]

    rooms_per_household = rooms
    bedrooms_per_room = (bedrooms / rooms) if rooms else 0.0
    population = population_per_household * H
    total_rooms = rooms_per_household * H
    total_bedrooms = bedrooms_per_room * total_rooms

    # Şehirlere mesafe
    dists = {
        f"distance_to_{city.lower().replace(' ', '_')}": geo_dist(
            lon, lat, c_lon, c_lat
        )
        for city, (c_lon, c_lat) in CITIES.items()
    }

    # Ocean one-hot
    ocean_oh_full = {c: 0 for c in OCEAN_ONEHOT_COLS}
    oh = one_hot_ocean(ocean_proximity)
    for k, v in oh.items():
        if k in ocean_oh_full:
            ocean_oh_full[k] = v

    row = {
        "longitude": lon,
        "latitude": lat,
        "housing_median_age": housing_median_age,
        "total_rooms": total_rooms,
        "total_bedrooms": total_bedrooms,
        "population": population,
        "households": H,
        "median_income": median_income,
        "rooms_per_household": rooms_per_household,
        "bedrooms_per_room": bedrooms_per_room,
        "population_per_household": population_per_household,
        **dists,
        **ocean_oh_full,
    }

    out = {c: row.get(c, 0) for c in EXPECTED_COLS}
    return pd.DataFrame([out], columns=EXPECTED_COLS)


class PredictPayload(BaseModel):
    data: Dict[str, Any]


@app.get("/health")
def health():
    return {"status": "ok"}


@app.get("/columns")
def columns():
    return {"columns": list(df_raw.columns)}


@app.get("/preview")
def preview(limit: int = 10):
    return {"rows": df_raw.head(limit).to_dict(orient="records")}


@app.get("/value_counts")
def value_counts(col: str = Query(...)):
    if col not in df_raw.columns:
        raise HTTPException(status_code=400, detail=f"{col} not in columns")
    vc = pd.Series(df_raw[col].value_counts())
    return vc.to_dict()


@app.post("/predict")
def predict(payload: PredictPayload):
    X = prepare_features(payload.data)
    y_pred = float(model.predict(X)[0])
    return {"prediction": y_pred}
