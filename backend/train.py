from pathlib import Path
import pandas as pd
import numpy as np
import joblib
from xgboost import XGBRegressor
from lightgbm import LGBMRegressor
from sklearn.model_selection import train_test_split
from sklearn.ensemble import VotingRegressor

ROOT = Path(__file__).resolve().parent
DATA = ROOT / "data" / "housing.csv"
MODEL_PATH = ROOT / "models" / "model.joblib"

df = pd.read_csv(DATA)

df = df[df["median_house_value"] < 500000]
df = df[df["ocean_proximity"] != "ISLAND"]
df["total_bedrooms"] = df["total_bedrooms"].fillna(df["total_bedrooms"].median())

df["rooms_per_household"] = df["total_rooms"] / df["households"]
df["bedrooms_per_room"] = df["total_bedrooms"] / df["total_rooms"]
df["population_per_household"] = df["population"] / df["households"]

cities = {
    "San Francisco": (-122.4194, 37.7749),
    "Los Angeles": (-118.2437, 34.0522),
    "San Diego": (-117.1611, 32.7157),
    "Sacramento": (-121.4944, 38.5816),
    "San Jose": (-121.8863, 37.3382),
    "Fresno": (-119.7871, 36.7378),
}
for city, (lon, lat) in cities.items():
    df[f'distance_to_{city.lower().replace(" ", "_")}'] = np.sqrt(
        (df["longitude"] - lon) ** 2 + (df["latitude"] - lat) ** 2
    )

# One-hot encoding
df = pd.get_dummies(df, columns=["ocean_proximity"], prefix="ocean")
df = df.rename(columns={"ocean_<1H OCEAN": "ocean_LT_1H_OCEAN"})

X = df.drop("median_house_value", axis=1)
y = df["median_house_value"]

X_train, X_test, y_train, y_test = train_test_split(
    X, y, test_size=0.2, random_state=42
)

xgb = XGBRegressor(
    n_estimators=1000,
    max_depth=8,
    learning_rate=0.05,
    subsample=0.95,
    colsample_bytree=0.75,
    random_state=42,
)

lgb = LGBMRegressor(
    n_estimators=1000,
    max_depth=8,
    learning_rate=0.04,
    subsample=0.9,
    colsample_bytree=0.8,
    num_leaves=40,
    min_child_samples=15,
    reg_alpha=0.1,
    reg_lambda=0.5,
    random_state=42,
    verbose=-1,
)

ensemble = VotingRegressor([("xgb", xgb), ("lgb", lgb)])

ensemble.fit(X_train, y_train)

MODEL_PATH.parent.mkdir(parents=True, exist_ok=True)
joblib.dump(ensemble, MODEL_PATH)

print(f"✅ Model kaydedildi: {MODEL_PATH}")
