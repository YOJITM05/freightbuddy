# The arrival model

For each train the model predicts how many more minutes it will lose, or make up, before it arrives. Added to the time already lost, that gives the arrival time. It predicts five points of a range (10, 25, 50, 75 and 90 percent), so the site can show a window and a chance of being late.

- Trips: `backend/app/ml/trips.py`
- Training and checking: `backend/app/ml/train_arrival_model.py`
- Using it: `backend/app/ml/arrival_model.py` and `backend/app/services/arrival_service.py`
- Results: `backend/app/ml/model_card.json`, also shown on the site

## How it is checked

Trips are split by date. The model learns from the oldest 70%, its window is set on the next 15%, and it is scored on the newest 15%. It is compared with three simple guesses. If it can't beat them on recorded trips, use the best simple guess instead.

## The random forest beside it

`backend/app/ml/forest.py` trains a random forest of 100 trees on the same trips. The "How it learns" tab on the Arrivals page shows it, with the mean, median, mode and variance of the trips and of the trees' answers.

On the same unseen moments the main model (gradient boosting) has the smaller average miss, 54.6 against 57.4 minutes, so it gives the arrival times. The forest is better at avoiding very big misses: RMSE 86.7 against 88.8 minutes, and 20.6% of the variance explained against 16.8%. Its settings were chosen on the middle 15% of trips, not on the test trips.

## What is assumed

There are no recorded trips yet, so a program plays out 12,000 of them kilometre by kilometre. These numbers are our assumptions, not railway figures:

| | Assumed |
| :--- | :--- |
| Timetable speed | 50 km/h |
| Cruising speed | about 66 km/h, less for heavy loads, busy track and bad weather |
| Stops | about 0.42 per 100 km, more on busy track |
| Length of a stop | typically 18 to 80 minutes, by reason |
| Fog and heavy rain | December and January, June to September |

Some things that change a trip are never told to the model, such as how good a day it is on the line, so part of every delay can't be predicted.

## Limits

- The results say nothing yet about real trains.
- On a made-up railway with more and longer stops, the window held 60.6% of arrivals instead of 80%.
- Windows for more than 1,000 km are too narrow: they held 75.4%.
- It doesn't know about timetables, yards, unloading or rakes waiting outside a terminal.
- "Busy track" on the site is only an estimate from the sample trains nearby.

## Training on recorded trips

Save a CSV file with one row for each time a train was looked at, several for each trip:

| Column | What to write |
| :--- | :--- |
| `trip_date` | Day the trip started, as 2027-01-31 |
| `distance_left_km` | Kilometres to the destination |
| `corridor_east` | 1 for the Eastern corridor, 0 for the Western |
| `late_now_min` | Minutes behind a steady 50 km/h since departure |
| `speed_kmh` | Speed at that moment, 0 when stopped |
| `is_stopped` | 1 when stopped, otherwise 0 |
| `stopped_for_min` | Minutes stopped so far, otherwise 0 |
| `stop_kind` | 0 moving, 1 operating, 2 traffic, 3 signals, 4 overhead power, 5 wagon or engine, 6 track work |
| `load_tonnes` | Weight carried |
| `engine_hp` | Engine power |
| `busy_track` | 1 (empty) to 5 (very busy) |
| `bad_weather` | 1.0 clear, up to 1.5 for thick fog or very heavy rain |
| `hour`, `month` | Indian time when the train was looked at |
| `extra_delay_min` | Minutes late on arrival, less `late_now_min`. Filled in after the trip ends |

Then, with Python 3.12 and the packages in `backend/requirements.txt`:

```bash
cd backend
python -m app.ml.train_arrival_model --trips trips.csv
python -m app.ml.forest --trips trips.csv
python -m pytest
```

About 30 trips are enough to check the present model against reality. Training a new one needs hundreds: with few trips it will not beat the simple guesses. The model file must be saved with the scikit-learn version in the requirements, because the live site can't retrain it.
