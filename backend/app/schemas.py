import re
from datetime import datetime
from typing import Literal, Optional

from pydantic import BaseModel, Field, field_validator

IssueCategory = Literal["Roads", "Water Supply", "Garbage", "Electricity"]
Sentiment = Literal["Positive", "Neutral", "Negative"]
GrievanceStatus = Literal["Pending", "Resolved"]


class WardResponse(BaseModel):
    id: int
    name: str
    total_voters: int
    total_booths: int
    voters_contacted: int
    outreach_percentage: float
    total_grievances: int
    resolved_grievances: int
    pending_grievances: int


class ConstituencyResponse(BaseModel):
    leader_name: str
    constituency_name: str
    total_voters: int
    total_booths: int
    total_grievances: int
    resolved_grievances: int
    pending_grievances: int
    wards: list[WardResponse]


class IssueCount(BaseModel):
    issue_category: str
    count: int


class WardIssueBreakdown(BaseModel):
    ward_id: int
    ward_name: str
    issues: list[IssueCount]


class SentimentPercentages(BaseModel):
    Positive: float
    Neutral: float
    Negative: float


class AnalyticsResponse(BaseModel):
    ward_id: Optional[int]
    ward_name: Optional[str]
    total_voters: int
    voters_contacted: int
    outreach_percentage: float
    total_grievances: int
    resolved_count: int
    resolved_percentage: float
    pending_count: int
    pending_percentage: float
    sentiment_percentages: SentimentPercentages
    top_issues: list[IssueCount]
    ward_issue_breakdown: list[WardIssueBreakdown]


class GrievanceCreate(BaseModel):
    citizen_name: str = Field(..., max_length=120)
    mobile: str
    ward_id: int = Field(..., gt=0)
    issue_category: IssueCategory
    sentiment: Sentiment
    notes: str
    client_request_id: str = Field(..., max_length=100)

    @field_validator("citizen_name", "notes", "client_request_id")
    @classmethod
    def must_not_be_blank(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Field must not be empty or whitespace.")
        return cleaned

    @field_validator("mobile")
    @classmethod
    def must_be_ten_digits(cls, value: str) -> str:
        cleaned = value.strip()
        if not re.fullmatch(r"\d{10}", cleaned):
            raise ValueError("Mobile number must contain exactly 10 digits.")
        return cleaned


class GrievanceStatusUpdate(BaseModel):
    status: GrievanceStatus


class GrievanceResponse(BaseModel):
    id: int
    ward_id: int
    ward_name: str
    citizen_name: str
    mobile: str
    issue_category: str
    sentiment: str
    notes: str
    status: str
    client_request_id: str
    created_at: datetime


class PaginatedGrievancesResponse(BaseModel):
    items: list[GrievanceResponse]
    page: int
    limit: int
    total: int
    total_pages: int


class LoginRequest(BaseModel):
    username: str = Field(..., max_length=80)
    password: str

    @field_validator("username")
    @classmethod
    def username_must_not_be_blank(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Username must not be empty or whitespace.")
        return cleaned

    @field_validator("password")
    @classmethod
    def password_must_not_be_empty(cls, value: str) -> str:
        if not value:
            raise ValueError("Password must not be empty.")
        return value


class LoginResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    username: str
    role: str
