from typing import Optional

from fastapi import APIRouter, Depends, Path, Query, status
from sqlalchemy.orm import Session

from app.auth import get_current_user, require_coordinator
from app.database import get_db
from app.models import User
from app.schemas import (
    GrievanceCreate,
    GrievanceResponse,
    GrievanceStatus,
    GrievanceStatusUpdate,
    PaginatedGrievancesResponse,
)
from app.services import grievance_service

router = APIRouter(prefix="/api/grievances", tags=["Grievances"])


@router.get("", response_model=PaginatedGrievancesResponse)
def list_grievances(
    search: Optional[str] = Query(default=None),
    ward_id: Optional[int] = Query(default=None, gt=0),
    status_filter: Optional[GrievanceStatus] = Query(default=None, alias="status"),
    page: int = Query(default=1, ge=1),
    limit: int = Query(default=10, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return grievance_service.get_grievances(
        db=db,
        search=search,
        ward_id=ward_id,
        grievance_status=status_filter,
        page=page,
        limit=limit,
    )


@router.post(
    "",
    response_model=GrievanceResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_grievance(
    payload: GrievanceCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_coordinator),
):
    return grievance_service.create_grievance(db, payload)


@router.patch("/{grievance_id}/status", response_model=GrievanceResponse)
def update_grievance_status(
    payload: GrievanceStatusUpdate,
    grievance_id: int = Path(..., gt=0),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_coordinator),
):
    return grievance_service.update_grievance_status(db, grievance_id, payload.status)
