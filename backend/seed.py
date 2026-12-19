"""
Repeatable seed script for the Constituency Operations database.

All ward counts, citizens, mobile numbers, and grievances below are
fictional demonstration data created strictly for assessment purposes.
"""

from datetime import datetime, timedelta, timezone

from app.auth import hash_password
from app.config import (
    DEMO_COORDINATOR_PASSWORD,
    DEMO_COORDINATOR_USERNAME,
    DEMO_VIEWER_PASSWORD,
    DEMO_VIEWER_USERNAME,
)
from app.database import Base, SessionLocal, engine
from app.models import Grievance, Profile, User, Ward

PROFILE_DATA = {
    "leader_name": "Siddharth Shirole",
    "constituency_name": "Shivajinagar Constituency, Pune",
}

# Demonstration ward statistics (not official electoral data)
WARDS_DATA = [
    {
        "name": "Shivajinagar Central",
        "total_voters": 18500,
        "total_booths": 18,
        "voters_contacted": 11200,
    },
    {
        "name": "Model Colony",
        "total_voters": 16200,
        "total_booths": 16,
        "voters_contacted": 10500,
    },
    {
        "name": "Gokhalenagar",
        "total_voters": 21400,
        "total_booths": 21,
        "voters_contacted": 13800,
    },
]

# 12 predefined fictional grievances (4 per ward) with deterministic client_request_id values
# Allowed categories: Roads, Water Supply, Garbage, Electricity
GRIEVANCES_DATA = [
    # Shivajinagar Central
    ("seed-grv-001", "Shivajinagar Central", "Aarav Kulkarni", "9000000101", "Water Supply", "Negative", "Low water pressure during morning supply hours.", "Pending", 12),
    ("seed-grv-002", "Shivajinagar Central", "Meera Deshmukh", "9000000102", "Roads", "Positive", "Pothole patching near bus stop completed promptly.", "Resolved", 11),
    ("seed-grv-003", "Shivajinagar Central", "Rohan Joshi", "9000000103", "Electricity", "Neutral", "Streetlight replacement requested and closed.", "Resolved", 10),
    ("seed-grv-004", "Shivajinagar Central", "Sneha Patil", "9000000104", "Garbage", "Negative", "Garbage collection missed on Lane 4 yesterday.", "Pending", 9),
    # Model Colony
    ("seed-grv-005", "Model Colony", "Ananya Chitale", "9000000201", "Water Supply", "Positive", "Pipeline leak fixed within two days of follow-up.", "Resolved", 8),
    ("seed-grv-006", "Model Colony", "Kunal Bhosale", "9000000202", "Electricity", "Negative", "Frequent flickering streetlights near park gate.", "Pending", 7),
    ("seed-grv-007", "Model Colony", "Priya Oak", "9000000203", "Roads", "Neutral", "Loose road patch near junction needs resurfacing.", "Pending", 6),
    ("seed-grv-008", "Model Colony", "Siddhant Apte", "9000000204", "Garbage", "Positive", "Community waste bin cleared on schedule this week.", "Resolved", 5),
    # Gokhalenagar
    ("seed-grv-009", "Gokhalenagar", "Pranav Shinde", "9000000301", "Water Supply", "Neutral", "Evening water supply timing variation reported.", "Pending", 4),
    ("seed-grv-010", "Gokhalenagar", "Kavita Pawar", "9000000302", "Garbage", "Negative", "Overflowing dry-waste bin near corner square.", "Pending", 3),
    ("seed-grv-011", "Gokhalenagar", "Nikhil More", "9000000303", "Electricity", "Positive", "Voltage fluctuation issue resolved by team.", "Resolved", 2),
    ("seed-grv-012", "Gokhalenagar", "Pooja Sawant", "9000000304", "Roads", "Neutral", "Uneven footpath tiles outside primary school.", "Pending", 1),
]


def get_seed_users():
    missing = [
        name
        for name, value in [
            ("DEMO_COORDINATOR_USERNAME", DEMO_COORDINATOR_USERNAME),
            ("DEMO_COORDINATOR_PASSWORD", DEMO_COORDINATOR_PASSWORD),
            ("DEMO_VIEWER_USERNAME", DEMO_VIEWER_USERNAME),
            ("DEMO_VIEWER_PASSWORD", DEMO_VIEWER_PASSWORD),
        ]
        if not value
    ]
    if missing:
        raise RuntimeError(
            "Missing seed user environment variables: "
            + ", ".join(missing)
            + ". Copy backend/.env.example to backend/.env and set them."
        )

    return [
        (DEMO_COORDINATOR_USERNAME, DEMO_COORDINATOR_PASSWORD, "coordinator"),
        (DEMO_VIEWER_USERNAME, DEMO_VIEWER_PASSWORD, "viewer"),
    ]


def seed():
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    now = datetime.now(timezone.utc)

    try:
        # 1. Profile
        profile = (
            db.query(Profile)
            .filter_by(leader_name=PROFILE_DATA["leader_name"])
            .first()
        )
        profile_inserted = 0
        if not profile:
            profile = Profile(**PROFILE_DATA)
            db.add(profile)
            db.flush()
            profile_inserted = 1

        # 2. Wards
        wards_by_name = {}
        wards_inserted = 0
        for ward_data in WARDS_DATA:
            ward = db.query(Ward).filter_by(name=ward_data["name"]).first()
            if not ward:
                ward = Ward(profile_id=profile.id, **ward_data)
                db.add(ward)
                db.flush()
                wards_inserted += 1
            wards_by_name[ward.name] = ward

        # 3. Grievances (deduplicated by client_request_id)
        grievances_inserted = 0
        for (
            client_request_id,
            ward_name,
            citizen_name,
            mobile,
            issue_category,
            sentiment,
            notes,
            status,
            days_ago,
        ) in GRIEVANCES_DATA:
            existing = (
                db.query(Grievance)
                .filter_by(client_request_id=client_request_id)
                .first()
            )
            if not existing:
                db.add(
                    Grievance(
                        ward_id=wards_by_name[ward_name].id,
                        citizen_name=citizen_name,
                        mobile=mobile,
                        issue_category=issue_category,
                        sentiment=sentiment,
                        notes=notes,
                        status=status,
                        client_request_id=client_request_id,
                        created_at=now - timedelta(days=days_ago),
                    )
                )
                grievances_inserted += 1

        # 4. Demo users (deduplicated by username)
        users_inserted = 0
        for username, plain_password, role in get_seed_users():
            existing_user = db.query(User).filter_by(username=username).first()
            if not existing_user:
                db.add(
                    User(
                        username=username,
                        password_hash=hash_password(plain_password),
                        role=role,
                    )
                )
                users_inserted += 1

        db.commit()

        print("Seed completed successfully.")
        print(
            f"Inserted -> profile: {profile_inserted}, wards: {wards_inserted}, "
            f"grievances: {grievances_inserted}, users: {users_inserted}"
        )
        print(
            f"Totals   -> profile: {db.query(Profile).count()}, "
            f"wards: {db.query(Ward).count()}, "
            f"grievances: {db.query(Grievance).count()}, "
            f"users: {db.query(User).count()}"
        )
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()


if __name__ == "__main__":
    seed()
