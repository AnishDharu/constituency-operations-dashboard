import os

# Point app.database away from the local dev DB before importing app.main.
os.environ["DATABASE_URL"] = "sqlite:///:memory:"

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, event
from sqlalchemy.orm import sessionmaker

from app import auth as app_auth
from app.database import Base, get_db
from app.main import app
from app.models import Grievance, Profile, User, Ward

TEST_COORD_USERNAME = "test_coordinator"
TEST_COORD_PASSWORD = "test-coord-password"
TEST_VIEWER_USERNAME = "test_viewer"
TEST_VIEWER_PASSWORD = "test-viewer-password"
TEST_JWT_SECRET = "test-only-jwt-secret-key-do-not-use-in-prod"


@pytest.fixture()
def test_context(tmp_path, monkeypatch):
    """Provide a TestClient backed by an isolated temporary SQLite database."""
    db_file = tmp_path / "test_constituency.db"
    test_engine = create_engine(
        f"sqlite:///{db_file}",
        connect_args={"check_same_thread": False},
    )

    @event.listens_for(test_engine, "connect")
    def enable_sqlite_foreign_keys(dbapi_connection, connection_record):
        cursor = dbapi_connection.cursor()
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.close()

    TestSessionLocal = sessionmaker(
        autocommit=False, autoflush=False, bind=test_engine
    )
    Base.metadata.create_all(bind=test_engine)

    # Seed minimal fictional records strictly inside the temp test database.
    db = TestSessionLocal()
    try:
        profile = Profile(
            leader_name="Siddharth Shirole",
            constituency_name="Shivajinagar Constituency, Pune",
        )
        db.add(profile)
        db.flush()

        ward_a = Ward(
            profile_id=profile.id,
            name="Test Ward A",
            total_voters=1000,
            total_booths=10,
            voters_contacted=600,
        )
        ward_b = Ward(
            profile_id=profile.id,
            name="Test Ward B",
            total_voters=500,
            total_booths=5,
            voters_contacted=300,
        )
        db.add_all([ward_a, ward_b])
        db.flush()

        grv_resolved = Grievance(
            ward_id=ward_a.id,
            citizen_name="Aarav Test",
            mobile="9000000001",
            issue_category="Roads",
            sentiment="Positive",
            notes="Test resolved road issue.",
            status="Resolved",
            client_request_id="test-grv-001",
        )
        grv_pending = Grievance(
            ward_id=ward_b.id,
            citizen_name="Meera Test",
            mobile="9000000002",
            issue_category="Water Supply",
            sentiment="Negative",
            notes="Test pending water issue.",
            status="Pending",
            client_request_id="test-grv-002",
        )
        db.add_all([grv_resolved, grv_pending])

        db.add_all(
            [
                User(
                    username=TEST_COORD_USERNAME,
                    password_hash=app_auth.hash_password(TEST_COORD_PASSWORD),
                    role="coordinator",
                ),
                User(
                    username=TEST_VIEWER_USERNAME,
                    password_hash=app_auth.hash_password(TEST_VIEWER_PASSWORD),
                    role="viewer",
                ),
            ]
        )
        db.commit()

        ids = {
            "ward_a_id": ward_a.id,
            "ward_b_id": ward_b.id,
            "pending_grievance_id": grv_pending.id,
        }
    finally:
        db.close()

    def override_get_db():
        session = TestSessionLocal()
        try:
            yield session
        finally:
            session.close()

    monkeypatch.setattr(app_auth, "JWT_SECRET", TEST_JWT_SECRET)
    app.dependency_overrides[get_db] = override_get_db

    try:
        client = TestClient(app)
        yield {"client": client, **ids}
    finally:
        app.dependency_overrides.clear()
        test_engine.dispose()


def _login_headers(client: TestClient, username: str, password: str) -> dict:
    response = client.post(
        "/api/login",
        json={"username": username, "password": password},
    )
    assert response.status_code == 200
    token = response.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


def test_constituency_and_analytics_public_aggregates(test_context):
    client = test_context["client"]
    ward_a_id = test_context["ward_a_id"]

    # Public constituency summary
    const_res = client.get("/api/constituency")
    assert const_res.status_code == 200
    const_data = const_res.json()
    assert const_data["leader_name"] == "Siddharth Shirole"
    assert const_data["constituency_name"] == "Shivajinagar Constituency, Pune"
    assert const_data["total_voters"] == 1500
    assert const_data["total_booths"] == 15
    assert const_data["total_grievances"] == 2
    assert const_data["resolved_grievances"] == 1
    assert const_data["pending_grievances"] == 1
    assert len(const_data["wards"]) == 2

    # Ensure no private citizen details leak on public constituency endpoint
    const_text = const_res.text
    for forbidden in ("citizen_name", "mobile", "client_request_id", "Aarav Test", "9000000001"):
        assert forbidden not in const_text

    # Public overall analytics
    analytics_res = client.get("/api/analytics")
    assert analytics_res.status_code == 200
    analytics = analytics_res.json()
    assert analytics["outreach_percentage"] == 60.0
    assert analytics["total_grievances"] == 2
    assert analytics["resolved_count"] == 1
    assert analytics["resolved_percentage"] == 50.0
    assert analytics["pending_count"] == 1
    assert analytics["pending_percentage"] == 50.0
    assert analytics["sentiment_percentages"] == {
        "Positive": 50.0,
        "Neutral": 0.0,
        "Negative": 50.0,
    }
    assert len(analytics["top_issues"]) == 2

    # Ensure no private citizen details leak on public analytics endpoint
    analytics_text = analytics_res.text
    for forbidden in ("citizen_name", "mobile", "client_request_id", "Meera Test", "9000000002"):
        assert forbidden not in analytics_text

    # Ward-specific analytics and nonexistent ward 404
    ward_res = client.get(f"/api/analytics?ward_id={ward_a_id}")
    assert ward_res.status_code == 200
    assert ward_res.json()["ward_name"] == "Test Ward A"
    assert ward_res.json()["total_grievances"] == 1

    missing_ward_res = client.get("/api/analytics?ward_id=9999")
    assert missing_ward_res.status_code == 404


def test_grievance_creation_duplicate_prevention_and_validation(test_context):
    client = test_context["client"]
    ward_a_id = test_context["ward_a_id"]
    coord_headers = _login_headers(client, TEST_COORD_USERNAME, TEST_COORD_PASSWORD)

    payload = {
        "citizen_name": "Rohan Test",
        "mobile": "9876543210",
        "ward_id": ward_a_id,
        "issue_category": "Garbage",
        "sentiment": "Neutral",
        "notes": "Overflowing bin reported in test.",
        "client_request_id": "test-unique-req-123",
    }

    # Valid creation returns 201 with Pending default status
    create_res = client.post("/api/grievances", json=payload, headers=coord_headers)
    assert create_res.status_code == 201
    created = create_res.json()
    assert created["status"] == "Pending"
    assert created["ward_name"] == "Test Ward A"
    assert created["client_request_id"] == "test-unique-req-123"

    # Duplicate client_request_id returns 409 Conflict
    dup_res = client.post("/api/grievances", json=payload, headers=coord_headers)
    assert dup_res.status_code == 409

    # Only one new record was persisted (2 seeded + 1 created = 3)
    list_res = client.get("/api/grievances", headers=coord_headers)
    assert list_res.status_code == 200
    assert list_res.json()["total"] == 3

    # Invalid mobile number returns 400 Bad Request
    bad_payload = {
        **payload,
        "mobile": "12345",
        "client_request_id": "test-invalid-mobile-456",
    }
    bad_res = client.post("/api/grievances", json=bad_payload, headers=coord_headers)
    assert bad_res.status_code == 400

    # Confirm invalid request did not create a record
    list_after_bad = client.get("/api/grievances", headers=coord_headers)
    assert list_after_bad.json()["total"] == 3


def test_authentication_and_role_based_access(test_context):
    client = test_context["client"]
    ward_a_id = test_context["ward_a_id"]
    pending_id = test_context["pending_grievance_id"]

    # Unauthenticated access to private grievance endpoint returns 401
    unauth_res = client.get("/api/grievances")
    assert unauth_res.status_code == 401
    assert unauth_res.headers.get("www-authenticate", "").lower() == "bearer"

    # Invalid login credentials return 401
    bad_login = client.post(
        "/api/login",
        json={"username": TEST_COORD_USERNAME, "password": "wrong-password"},
    )
    assert bad_login.status_code == 401

    # Viewer can read grievances
    viewer_headers = _login_headers(client, TEST_VIEWER_USERNAME, TEST_VIEWER_PASSWORD)
    viewer_get = client.get("/api/grievances", headers=viewer_headers)
    assert viewer_get.status_code == 200
    assert viewer_get.json()["total"] == 2

    # Viewer receives 403 on create and status update
    viewer_create = client.post(
        "/api/grievances",
        json={
            "citizen_name": "Blocked Test",
            "mobile": "9123456789",
            "ward_id": ward_a_id,
            "issue_category": "Electricity",
            "sentiment": "Negative",
            "notes": "Viewer should be forbidden from creating.",
            "client_request_id": "test-viewer-forbidden-789",
        },
        headers=viewer_headers,
    )
    assert viewer_create.status_code == 403

    viewer_patch = client.patch(
        f"/api/grievances/{pending_id}/status",
        json={"status": "Resolved"},
        headers=viewer_headers,
    )
    assert viewer_patch.status_code == 403

    # Coordinator can update grievance status and change is persisted
    coord_headers = _login_headers(client, TEST_COORD_USERNAME, TEST_COORD_PASSWORD)
    patch_res = client.patch(
        f"/api/grievances/{pending_id}/status",
        json={"status": "Resolved"},
        headers=coord_headers,
    )
    assert patch_res.status_code == 200
    assert patch_res.json()["status"] == "Resolved"

    resolved_list = client.get("/api/grievances?status=Resolved", headers=coord_headers)
    assert resolved_list.status_code == 200
    assert resolved_list.json()["total"] == 2
    assert any(item["id"] == pending_id for item in resolved_list.json()["items"])
