from typing import Optional

from sqlalchemy import func
from sqlalchemy.orm import Session

from app.models import Grievance, Profile, Ward


def get_profile(db: Session) -> Optional[Profile]:
    return db.query(Profile).order_by(Profile.id.asc()).first()


def get_wards(db: Session) -> list[Ward]:
    return db.query(Ward).order_by(Ward.id.asc()).all()


def get_ward_by_id(db: Session, ward_id: int) -> Optional[Ward]:
    return db.query(Ward).filter(Ward.id == ward_id).first()


def get_ward_grievance_status_counts(db: Session) -> list[tuple[int, str, int]]:
    return (
        db.query(Grievance.ward_id, Grievance.status, func.count(Grievance.id))
        .group_by(Grievance.ward_id, Grievance.status)
        .all()
    )


def get_grievance_status_counts(
    db: Session, ward_id: Optional[int] = None
) -> list[tuple[str, int]]:
    query = db.query(Grievance.status, func.count(Grievance.id))
    if ward_id is not None:
        query = query.filter(Grievance.ward_id == ward_id)
    return query.group_by(Grievance.status).all()


def get_grievance_sentiment_counts(
    db: Session, ward_id: Optional[int] = None
) -> list[tuple[str, int]]:
    query = db.query(Grievance.sentiment, func.count(Grievance.id))
    if ward_id is not None:
        query = query.filter(Grievance.ward_id == ward_id)
    return query.group_by(Grievance.sentiment).all()


def get_issue_counts(
    db: Session, ward_id: Optional[int] = None
) -> list[tuple[str, int]]:
    query = db.query(Grievance.issue_category, func.count(Grievance.id))
    if ward_id is not None:
        query = query.filter(Grievance.ward_id == ward_id)
    return (
        query.group_by(Grievance.issue_category)
        .order_by(func.count(Grievance.id).desc(), Grievance.issue_category.asc())
        .all()
    )


def get_ward_issue_counts(
    db: Session, ward_id: Optional[int] = None
) -> list[tuple[int, str, int]]:
    query = db.query(
        Grievance.ward_id,
        Grievance.issue_category,
        func.count(Grievance.id),
    )

    if ward_id is not None:
        query = query.filter(Grievance.ward_id == ward_id)

    return (
        query.group_by(Grievance.ward_id, Grievance.issue_category)
        .order_by(
            Grievance.ward_id.asc(),
            func.count(Grievance.id).desc(),
            Grievance.issue_category.asc(),
        )
        .all()
    )
