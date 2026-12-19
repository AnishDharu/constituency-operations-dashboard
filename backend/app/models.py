from datetime import datetime, timezone

from sqlalchemy import (
    CheckConstraint,
    Column,
    DateTime,
    ForeignKey,
    Integer,
    String,
    Text,
)
from sqlalchemy.orm import relationship

from app.database import Base


class Profile(Base):
    __tablename__ = "profile"

    id = Column(Integer, primary_key=True, index=True)
    leader_name = Column(String(120), nullable=False, unique=True)
    constituency_name = Column(String(180), nullable=False)

    wards = relationship("Ward", back_populates="profile", cascade="all, delete-orphan")


class Ward(Base):
    __tablename__ = "wards"
    __table_args__ = (
        CheckConstraint("total_voters > 0", name="ck_wards_total_voters_positive"),
        CheckConstraint("total_booths > 0", name="ck_wards_total_booths_positive"),
        CheckConstraint("voters_contacted >= 0", name="ck_wards_voters_contacted_non_negative"),
        CheckConstraint(
            "voters_contacted <= total_voters",
            name="ck_wards_contacted_not_exceed_total",
        ),
    )

    id = Column(Integer, primary_key=True, index=True)
    profile_id = Column(Integer, ForeignKey("profile.id"), nullable=False)
    name = Column(String(120), nullable=False, unique=True)
    total_voters = Column(Integer, nullable=False)
    total_booths = Column(Integer, nullable=False)
    voters_contacted = Column(Integer, nullable=False, default=0)

    profile = relationship("Profile", back_populates="wards")
    grievances = relationship(
        "Grievance", back_populates="ward", cascade="all, delete-orphan"
    )


class Grievance(Base):
    __tablename__ = "grievances"
    __table_args__ = (
        CheckConstraint(
            "issue_category IN ('Roads', 'Water Supply', 'Garbage', 'Electricity')",
            name="ck_grievances_valid_category",
        ),
        CheckConstraint(
            "sentiment IN ('Positive', 'Neutral', 'Negative')",
            name="ck_grievances_valid_sentiment",
        ),
        CheckConstraint(
            "status IN ('Pending', 'Resolved')",
            name="ck_grievances_valid_status",
        ),
    )

    id = Column(Integer, primary_key=True, index=True)
    ward_id = Column(Integer, ForeignKey("wards.id"), nullable=False)
    citizen_name = Column(String(120), nullable=False)
    mobile = Column(String(10), nullable=False)
    issue_category = Column(String(80), nullable=False)
    sentiment = Column(String(20), nullable=False)
    notes = Column(Text, nullable=False)
    status = Column(String(20), nullable=False, default="Pending")
    client_request_id = Column(String(100), nullable=False, unique=True, index=True)
    created_at = Column(
        DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc),
    )

    ward = relationship("Ward", back_populates="grievances")


class User(Base):
    __tablename__ = "users"
    __table_args__ = (
        CheckConstraint(
            "role IN ('coordinator', 'viewer')",
            name="ck_users_valid_role",
        ),
    )

    id = Column(Integer, primary_key=True, index=True)
    username = Column(String(80), nullable=False, unique=True, index=True)
    password_hash = Column(String(255), nullable=False)
    role = Column(String(20), nullable=False)
