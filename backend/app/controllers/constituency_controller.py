from typing import Optional

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.database import get_db
from app.schemas import AnalyticsResponse, ConstituencyResponse
from app.services import constituency_service

router = APIRouter(prefix="/api", tags=["Constituency & Analytics"])


@router.get("/constituency", response_model=ConstituencyResponse)
def get_constituency(db: Session = Depends(get_db)):
    return constituency_service.get_constituency_summary(db)


@router.get("/analytics", response_model=AnalyticsResponse)
def get_analytics(
    ward_id: Optional[int] = Query(default=None, gt=0),
    db: Session = Depends(get_db),
):
    return constituency_service.get_analytics(db, ward_id=ward_id)
