import math
from typing import Optional

from fastapi import HTTPException, status
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.models import Grievance
from app.repositories import constituency_repository, grievance_repository
from app.schemas import GrievanceCreate


def _format_grievance(grievance: Grievance, ward_name: str) -> dict:
    return {
        "id": grievance.id,
        "ward_id": grievance.ward_id,
        "ward_name": ward_name,
        "citizen_name": grievance.citizen_name,
        "mobile": grievance.mobile,
        "issue_category": grievance.issue_category,
        "sentiment": grievance.sentiment,
        "notes": grievance.notes,
        "status": grievance.status,
        "client_request_id": grievance.client_request_id,
        "created_at": grievance.created_at,
    }


def _is_duplicate_client_request_id(exc: IntegrityError) -> bool:
    """Detect unique-constraint violations specifically for client_request_id."""
    message = str(getattr(exc, "orig", exc)).lower()
    return "client_request_id" in message and (
        "unique" in message or "duplicate" in message
    )


def get_grievances(
    db: Session,
    search: Optional[str],
    ward_id: Optional[int],
    grievance_status: Optional[str],
    page: int,
    limit: int,
) -> dict:
    cleaned_search = (search or "").strip() or None

    rows, total = grievance_repository.list_grievances(
        db=db,
        search=cleaned_search,
        ward_id=ward_id,
        status=grievance_status,
        page=page,
        limit=limit,
    )
    total_pages = math.ceil(total / limit) if total > 0 else 0

    return {
        "items": [_format_grievance(grv, ward_name) for grv, ward_name in rows],
        "page": page,
        "limit": limit,
        "total": total,
        "total_pages": total_pages,
    }


def create_grievance(db: Session, payload: GrievanceCreate) -> dict:
    ward = constituency_repository.get_ward_by_id(db, payload.ward_id)
    if not ward:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Ward not found.",
        )

    existing = grievance_repository.get_grievance_by_client_request_id(
        db, payload.client_request_id
    )
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A grievance with this client_request_id already exists.",
        )

    grievance = Grievance(
        ward_id=payload.ward_id,
        citizen_name=payload.citizen_name,
        mobile=payload.mobile,
        issue_category=payload.issue_category,
        sentiment=payload.sentiment,
        notes=payload.notes,
        status="Pending",
        client_request_id=payload.client_request_id,
    )

    try:
        created = grievance_repository.create_grievance(db, grievance)
    except IntegrityError as exc:
        db.rollback()
        if _is_duplicate_client_request_id(exc):
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="A grievance with this client_request_id already exists.",
            ) from exc
        raise

    return _format_grievance(created, ward.name)


def update_grievance_status(
    db: Session, grievance_id: int, new_status: str
) -> dict:
    grievance = grievance_repository.get_grievance_by_id(db, grievance_id)
    if not grievance:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Grievance not found.",
        )

    updated = grievance_repository.update_grievance_status(db, grievance, new_status)
    return _format_grievance(updated, updated.ward.name)
