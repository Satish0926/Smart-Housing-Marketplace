# Smart Housing System

Production-grade full-stack smart housing marketplace with FastAPI + MongoDB Atlas backend and React + Tailwind frontend.

## Tech Stack

- Backend: FastAPI, MongoDB Atlas (Motor), JWT access/refresh auth, bcrypt hashing, reportlab PDF generation
- Frontend: React (Vite), Tailwind CSS, Axios with auto token refresh, React Router protected routes

## Features

- Register/Login with secure password hashing
- Access + Refresh JWT token architecture
- Refresh token session storage in MongoDB
- Logout current device and logout all devices
- Add property with image upload
- Search properties with sticky filters (city, BHK, bathrooms, price range, lifestyle tag)
- Sorting and pagination on property listing APIs/UI
- 6-month resale restriction and relist endpoint
- Property view tracking, trending properties, recently viewed feed
- Profile update and password change APIs/UI
- Modern SaaS UI with hero, sticky header, overlays, skeletons, and responsive layout

## 1. Prerequisites

### Required software

- Python 3.10+
- Node.js 20 LTS
- npm
- MongoDB Atlas account + cluster

## 2. MongoDB Atlas Setup

1. Sign in to MongoDB Atlas.
2. Create a cluster.
3. Create a database user (username/password).
4. Add network access rule (`0.0.0.0/0` for development, or your static IP).
5. Get connection string from Atlas:
   - Connect -> Drivers -> Python
6. Replace placeholders in backend `.env`.

## 3. Backend Setup

```powershell
cd backend
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
copy .env.example .env
```

Edit `backend/.env` with your values:

```env
MONGODB_URI=mongodb+srv://<username>:<password>@<cluster-url>/<db>?retryWrites=true&w=majority
MONGODB_DB_NAME=smart_housing
MONGODB_CONNECT_RETRIES=8
MONGODB_CONNECT_RETRY_DELAY_SECONDS=2
JWT_SECRET_KEY=replace_with_very_strong_secret_key
JWT_ALGORITHM=HS256
ACCESS_TOKEN_EXPIRE_MINUTES=15
REFRESH_TOKEN_EXPIRE_DAYS=30
BACKEND_BASE_URL=http://localhost:8000
FRONTEND_BASE_URL=http://localhost:5173
CORS_ORIGINS=http://localhost:5173
```

Run backend:

```powershell
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

Backend docs:

- Swagger UI: http://localhost:8000/docs

## 4. Frontend Setup

```powershell
cd frontend
copy .env.example .env
npm install
npm run dev
```

Frontend env file (`frontend/.env`):

```env
VITE_API_BASE_URL=http://localhost:8000/api/v1
VITE_API_PUBLIC_BASE_URL=http://localhost:8000
```

Frontend URL:

- http://localhost:5173

## 5. One-Command Stack Startup (Windows PowerShell)

From project root:

```powershell
.\start
```

What this script does:

- Cleans old stack processes first (kills stale backend/frontend process trees)
- Ensures MongoDB is running (starts local `MongoDB` service when needed)
- Starts FastAPI backend on `127.0.0.1:8000`
- Starts Vite frontend on `127.0.0.1:5173`
- Runs smoke checks automatically
- Stores logs in `.run/logs/`

Optional flags:

```powershell
.\start -SkipSmoke
.\start -InstallDeps
.\start -NoClean
```

Stop stack:

```powershell
.\stop
.\stop -RemoveLogs
```

Manual smoke test:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\smoke-test.ps1
```

## 6. Project Structure

```text
smart-housing-system/
  backend/
    app/
      core/
      middleware/
      repositories/
      schemas/
      models/
      routes/
      services/
      utils/
      main.py
      config.py
      database.py
    requirements.txt
  frontend/
    src/
      pages/
      components/
      layouts/
      hooks/
      services/
      context/
      utils/
    package.json
    vite.config.js
    tailwind.config.js
    postcss.config.js
```

## 7. Security Notes

- No secrets hardcoded
- Passwords hashed with bcrypt
- Access and refresh tokens validated
- Refresh sessions persisted in DB
- Protected API routes with Bearer auth
- Input validation via Pydantic
