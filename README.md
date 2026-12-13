# LS Finance

Personal finance, farm (crop yields and expenses) and rent / tenant management. React website, Python (FastAPI) API, PostgreSQL.

## First-time setup

Needs Python 3.13, Node 20 or later and PostgreSQL 18.

```
setup-db.cmd
```

It asks for your PostgreSQL password, creates the `LS_Finance` database and prints the temporary password for the `admin` user.

## Run

```
run-all.cmd
```

Website: http://localhost:5180 · API documentation: http://localhost:8100/api/docs

Forgot the `admin` password? Run `reset-admin-password.cmd`.

## Phone (Android)

The Android app is the same website wrapped with Capacitor. See [mobile/README.md](mobile/README.md). To use it from a phone on your Wi-Fi, start the API with `run-backend-phone.cmd` and enter `http://<this PC's address>:8100` in the app.

Rebuild after changes: in `frontend`, `npm run mobile:sync`, then in `frontend\android`, `gradlew.bat assembleDebug` (needs JDK 21 and the Android SDK). The file is named `app-ls-finance_MMddyyyyHHmm.apk`.

## Test

```
cd backend
.venv\Scripts\python -m pytest
```

The tests drop and rebuild the `LS_Finance_test` database.

## Documents

The same files are shown in the application under **Documentation**.

- [Project report](docs/PROJECT_REPORT.md): status, features, architecture, code layout
- [User guide](docs/USER_GUIDE.md)
- [Use cases](docs/USE_CASES.md)
- [Workflows](docs/WORKFLOWS.md)
- [Data model](docs/DATA_MODEL.md)
- [Implementation plan](docs/IMPLEMENTATION_PLAN.md)
