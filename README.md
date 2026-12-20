# Constituency Operations Dashboard & Field Grievance API

[Live Demo](https://constituency-operations.vercel.app) | [Dashboard](https://constituency-operations.vercel.app/dashboard) | [Analytics](https://constituency-operations.vercel.app/analytics) | [Login](https://constituency-operations.vercel.app/login)

A full-stack web application developed for Siddharth Shirole's Shivajinagar Constituency, Pune. The application provides a public dashboard for monitoring constituency statistics, voter outreach and ward-level analytics, along with an authenticated grievance management system for field coordinators.

All seeded ward statistics, voter counts, citizen names, mobile numbers and grievances are fictional demonstration data.

## Features

| Page                 | Access                 | Functionality                                                                                                           |
| -------------------- | ---------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| Dashboard            | Public                 | Constituency profile, voter and booth counts, outreach percentage, grievance statistics and interactive ward breakdown. |
| Analytics            | Public                 | Ward-level filtering, resolved vs pending grievances, sentiment analysis and top issues.                                |
| Login                | Public                 | JWT-based authentication for coordinators and viewers.                                                                  |
| Grievances           | Coordinator and Viewer | Search by citizen name or ward, filter by ward and status, pagination and expandable notes.                             |
| Grievance Management | Coordinator only       | Create grievances and update their status directly from the table.                                                      |

Public endpoints return aggregate statistics without exposing citizen names, mobile numbers or grievance notes.

Demo login credentials are shared separately with the submission.

## Tech Stack

| Layer          | Technologies                                                    |
| -------------- | --------------------------------------------------------------- |
| Frontend       | React 18, Vite, JavaScript, React Router, Bootstrap 5, Recharts |
| Backend        | Python, FastAPI, SQLAlchemy, Pydantic                           |
| Database       | SQLite (Local), PostgreSQL (Neon)                               |
| Authentication | JWT (PyJWT), bcrypt                                             |
| Testing        | Pytest, FastAPI TestClient                                      |
| Deployment     | Vercel, Neon PostgreSQL                                         |

## Architecture

The backend follows a layered REST API architecture.

```text
Controller → Service → Repository → Database
```

- **Controller:** Handles HTTP requests and responses.
- **Service:** Implements business logic and analytics calculations.
- **Repository:** Handles database operations using SQLAlchemy ORM.
- **Model:** Defines database tables, relationships and constraints.

## Project Structure

```text
.
├── .gitignore
├── README.md
├── backend/
│   ├── .env.example
│   ├── requirements.txt
│   ├── seed.py
│   ├── app/
│   │   ├── main.py
│   │   ├── config.py
│   │   ├── database.py
│   │   ├── auth.py
│   │   ├── models.py
│   │   ├── schemas.py
│   │   ├── controllers/
│   │   ├── services/
│   │   └── repositories/
│   └── tests/
│       └── test_api.py
└── frontend/
    ├── .env.example
    ├── index.html
    ├── package.json
    ├── vercel.json
    ├── vite.config.js
    └── src/
        ├── main.jsx
        ├── App.jsx
        ├── styles.css
        ├── services/
        ├── context/
        ├── components/
        └── pages/
```

## Local Setup

### Prerequisites

- Python 3.10+
- Node.js 18+ and npm
- Git

The following commands use Windows PowerShell.

### 1. Clone the Repository

```powershell
git clone https://github.com/AnishDharu/constituency-operations-dashboard.git
cd constituency-operations-dashboard
```

### 2. Backend Setup

Create and activate a virtual environment, install dependencies and create the environment configuration file.

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
Copy-Item .env.example .env
```

Generate a random JWT secret.

```powershell
python -c "import secrets; print(secrets.token_urlsafe(32))"
```

Configure `backend/.env` using the following variables.

| Environment Variable        | Description / Value                           |
| --------------------------- | --------------------------------------------- |
| `DATABASE_URL`              | `sqlite:///./constituency.db`                 |
| `CORS_ORIGINS`              | `http://localhost:5173,http://127.0.0.1:5173` |
| `JWT_SECRET`                | Generated random secret                       |
| `JWT_EXPIRATION_MINUTES`    | `60`                                          |
| `DEMO_COORDINATOR_USERNAME` | Coordinator username                          |
| `DEMO_COORDINATOR_PASSWORD` | Coordinator password                          |
| `DEMO_VIEWER_USERNAME`      | Viewer username                               |
| `DEMO_VIEWER_PASSWORD`      | Viewer password                               |

Set your preferred local login credentials before running the seed script.

### 3. Initialize the Database

```powershell
python seed.py
```

The seed script initializes the database with the following demonstration records.

| Data                 | Count |
| -------------------- | ----- |
| Constituency Profile | 1     |
| Wards                | 3     |
| Grievances           | 12    |
| User Accounts        | 2     |

The seed script is repeatable and skips existing records. Changing credentials in `.env` after seeding does not automatically update existing users.

### 4. Start the Backend

```powershell
python -m uvicorn app.main:app --reload
```

- Backend URL: http://127.0.0.1:8000
- Swagger API Documentation: http://127.0.0.1:8000/docs

Keep this terminal running.

### 5. Frontend Setup

Open a second terminal in the project root directory.

```powershell
cd frontend
Copy-Item .env.example .env
npm install
npm run dev
```

Ensure that `frontend/.env` contains the following configuration.

```env
VITE_API_URL=http://127.0.0.1:8000
```

Open the URL displayed by Vite, typically http://localhost:5173.

If Vite runs on a different port, update `CORS_ORIGINS` in the backend configuration and restart the backend.

## Role-Based Access Control

| Functionality                | Public | Viewer | Coordinator |
| ---------------------------- | :----: | :----: | :---------: |
| View Dashboard               |  Yes   |  Yes   |     Yes     |
| View Analytics               |  Yes   |  Yes   |     Yes     |
| View Grievances              |   No   |  Yes   |     Yes     |
| Search and Filter Grievances |   No   |  Yes   |     Yes     |
| Add Grievances               |   No   |   No   |     Yes     |
| Update Grievance Status      |   No   |   No   |     Yes     |

Role-based permissions are enforced on the backend.

## REST API Endpoints

| Method | Endpoint                      | Access        | Description                                                 |
| ------ | ----------------------------- | ------------- | ----------------------------------------------------------- |
| POST   | `/api/login`                  | Public        | Authenticate a user and return a JWT.                       |
| GET    | `/api/constituency`           | Public        | Retrieve constituency profile, statistics and ward details. |
| GET    | `/api/analytics`              | Public        | Retrieve overall or ward-specific analytics.                |
| GET    | `/api/grievances`             | Authenticated | Retrieve grievances with search, filters and pagination.    |
| POST   | `/api/grievances`             | Coordinator   | Create a new grievance with Pending status.                 |
| PATCH  | `/api/grievances/{id}/status` | Coordinator   | Update grievance status.                                    |

### Query Parameters

**Analytics**

| Parameter | Description               |
| --------- | ------------------------- |
| `ward_id` | Filter analytics by ward. |

**Grievances**

| Parameter | Description                                |
| --------- | ------------------------------------------ |
| `search`  | Search by citizen name or ward name.       |
| `ward_id` | Filter by ward.                            |
| `status`  | Filter by Pending or Resolved status.      |
| `page`    | Page number, default 1.                    |
| `limit`   | Records per page, default 10, maximum 100. |

### Grievance Fields

| Field               | Validation                                |
| ------------------- | ----------------------------------------- |
| `citizen_name`      | Non-empty citizen name                    |
| `mobile`            | Exactly 10 digits                         |
| `ward_id`           | Existing ward ID                          |
| `issue_category`    | Roads, Water Supply, Garbage, Electricity |
| `sentiment`         | Positive, Neutral, Negative               |
| `notes`             | Non-empty grievance description           |
| `client_request_id` | Unique request identifier                 |

New grievances are assigned a `Pending` status automatically.

### Authentication

Protected endpoints require a JWT in the Authorization header.

```text
Authorization: Bearer <access_token>
```

To test protected endpoints using Swagger UI:

1. Execute `POST /api/login` with valid credentials.
2. Copy the returned access token.
3. Click **Authorize**.
4. Paste the token and authorize the request.
5. Execute the protected endpoints.

### HTTP Status Codes

| Code | Description                                |
| ---- | ------------------------------------------ |
| 200  | Successful request                         |
| 201  | Grievance created successfully             |
| 400  | Invalid request or validation error        |
| 401  | Missing, invalid or expired authentication |
| 403  | Insufficient permissions                   |
| 404  | Requested resource not found               |
| 409  | Duplicate grievance request                |

## Reliability and Security

- **Duplicate Prevention:** Each grievance draft receives a unique `client_request_id`. A database unique constraint prevents duplicate submissions during retries.
- **Race-Safe Search:** A 300 ms debounce, request cancellation using `AbortController` and stale-response checks prevent outdated search results.
- **Draft Recovery:** Incomplete grievance forms are stored in `localStorage` per username and restored after reopening or refreshing the page. Drafts are cleared after successful submission, discard or logout.
- **Authentication:** Passwords are hashed using bcrypt. JWT tokens are stored in `sessionStorage` and expire after the configured duration.
- **Authorization:** Backend role checks restrict grievance creation and status updates to coordinators.
- **Input Validation:** Pydantic validates incoming requests, and SQLAlchemy ORM uses parameterized queries.
- **Environment Configuration:** Database credentials, JWT secrets and account passwords are managed through environment variables.

## Automated Testing

Open a new terminal in the project root directory.

```powershell
cd backend
.\.venv\Scripts\Activate.ps1
python -m pytest -v
```

The backend includes three automated API tests covering:

- Public constituency and analytics endpoints.
- Grievance creation, input validation and duplicate prevention.
- JWT authentication and role-based authorization.

Tests use an isolated SQLite database and do not modify the application database.

## Production Build

Open a new terminal in the project root directory.

```powershell
cd frontend
npm run build
```

The production build is generated in `frontend/dist/`.

## Deployment

The application is deployed using Vercel and Neon PostgreSQL. Both the frontend and backend are deployed as separate Vercel projects from the same GitHub repository.

### Backend — Vercel

- Root Directory: `backend`
- Framework: FastAPI
- Database: Neon PostgreSQL

Configure the following environment variables in the backend Vercel project.

```env
DATABASE_URL=your_neon_connection_string
JWT_SECRET=your_production_jwt_secret
JWT_EXPIRATION_MINUTES=60
CORS_ORIGINS=https://constituency-operations.vercel.app
```

### Database — Neon PostgreSQL

Initialize the PostgreSQL database using the existing seed script.

Open PowerShell in the project root directory and ensure the demo account credentials are configured in `backend/.env`.

```powershell
cd backend
.\.venv\Scripts\Activate.ps1
$env:DATABASE_URL="postgresql://USERNAME:PASSWORD@HOST/DATABASE?sslmode=require"
python seed.py
Remove-Item Env:DATABASE_URL
```

Replace the placeholder connection string with the Neon PostgreSQL connection string when running the commands locally.

### Frontend — Vercel

- Root Directory: `frontend`
- Framework: Vite
- Build Command: `npm run build`
- Output Directory: `dist`

Configure the frontend environment variable.

```env
VITE_API_URL=https://your-backend-domain.vercel.app
```

SPA routing is configured through `frontend/vercel.json` to support direct navigation and page refreshes.

Update the backend's `CORS_ORIGINS` with the deployed frontend URL and redeploy after changing environment variables.

Never commit actual database credentials, JWT secrets or `.env` files to the repository.

## Author

**Anish Dharu**

[GitHub](https://github.com/AnishDharu)
