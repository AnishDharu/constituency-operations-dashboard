from typing import Optional

from sqlalchemy import or_
from sqlalchemy.orm import Session

from app.models import Grievance, Ward


def get_grievance_by_id(db: Session, grievance_id: int) -> Optional[Grievance]:
    return db.query(Grievance).filter(Grievance.id == grievance_id).first()


def get_grievance_by_client_request_id(
    db: Session, client_request_id: str
) -> Optional[Grievance]:
    return (
        db.query(Grievance)
        .filter(Grievance.client_request_id == client_request_id)
        .first()
    )


def list_grievances(
    db: Session,
    search: Optional[str],
    ward_id: Optional[int],
    status: Optional[str],
    page: int,
    limit: int,
) -> tuple[list[tuple[Grievance, str]], int]:
    query = db.query(Grievance, Ward.name).join(Ward, Grievance.ward_id == Ward.id)

    if search:
        pattern = f"%{search}%"
        query = query.filter(
            or_(
                Grievance.citizen_name.ilike(pattern),
                Ward.name.ilike(pattern),
            )
        )

    if ward_id is not None:
        query = query.filter(Grievance.ward_id == ward_id)

    if status is not None:
        query = query.filter(Grievance.status == status)

    total = query.count()
    offset = (page - 1) * limit
    rows = (
        query.order_by(Grievance.created_at.desc(), Grievance.id.desc())
        .offset(offset)
        .limit(limit)
        .all()
    )
    return rows, total


def create_grievance(db: Session, grievance: Grievance) -> Grievance:
    db.add(grievance)
    db.commit()
    db.refresh(grievance)
    return grievance


def update_grievance_status(
    db: Session, grievance: Grievance, status: str
) -> Grievance:
    grievance.status = status
    db.commit()
    db.refresh(grievance)
    return grievance
