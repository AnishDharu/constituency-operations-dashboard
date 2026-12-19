from typing import Optional

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.repositories import constituency_repository


def _percentage(part: int, total: int) -> float:
    if total <= 0:
        return 0.0
    return round((part / total) * 100, 2)


def get_constituency_summary(db: Session) -> dict:
    profile = constituency_repository.get_profile(db)
    if not profile:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Constituency profile not found.",
        )

    wards = constituency_repository.get_wards(db)
    status_rows = constituency_repository.get_ward_grievance_status_counts(db)

    ward_counts: dict[int, dict[str, int]] = {}
    for ward_id, grv_status, count in status_rows:
        counts = ward_counts.setdefault(ward_id, {"Pending": 0, "Resolved": 0})
        counts[grv_status] = count

    ward_items = []
    total_voters = 0
    total_booths = 0
    total_resolved = 0
    total_pending = 0

    for ward in wards:
        counts = ward_counts.get(ward.id, {"Pending": 0, "Resolved": 0})
        resolved = counts.get("Resolved", 0)
        pending = counts.get("Pending", 0)
        ward_total = resolved + pending

        total_voters += ward.total_voters
        total_booths += ward.total_booths
        total_resolved += resolved
        total_pending += pending

        ward_items.append(
            {
                "id": ward.id,
                "name": ward.name,
                "total_voters": ward.total_voters,
                "total_booths": ward.total_booths,
                "voters_contacted": ward.voters_contacted,
                "outreach_percentage": _percentage(
                    ward.voters_contacted, ward.total_voters
                ),
                "total_grievances": ward_total,
                "resolved_grievances": resolved,
                "pending_grievances": pending,
            }
        )

    return {
        "leader_name": profile.leader_name,
        "constituency_name": profile.constituency_name,
        "total_voters": total_voters,
        "total_booths": total_booths,
        "total_grievances": total_resolved + total_pending,
        "resolved_grievances": total_resolved,
        "pending_grievances": total_pending,
        "wards": ward_items,
    }


def get_analytics(db: Session, ward_id: Optional[int] = None) -> dict:
    if ward_id is not None:
        ward = constituency_repository.get_ward_by_id(db, ward_id)
        if not ward:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Ward not found.",
            )
        selected_wards = [ward]
        ward_name = ward.name
    else:
        selected_wards = constituency_repository.get_wards(db)
        ward_name = None

    total_voters = sum(w.total_voters for w in selected_wards)
    voters_contacted = sum(w.voters_contacted for w in selected_wards)

    status_counts = dict(
        constituency_repository.get_grievance_status_counts(db, ward_id=ward_id)
    )
    resolved_count = status_counts.get("Resolved", 0)
    pending_count = status_counts.get("Pending", 0)
    total_grievances = resolved_count + pending_count

    sentiment_counts = dict(
        constituency_repository.get_grievance_sentiment_counts(db, ward_id=ward_id)
    )
    sentiment_percentages = {
        "Positive": _percentage(sentiment_counts.get("Positive", 0), total_grievances),
        "Neutral": _percentage(sentiment_counts.get("Neutral", 0), total_grievances),
        "Negative": _percentage(sentiment_counts.get("Negative", 0), total_grievances),
    }

    issue_rows = constituency_repository.get_issue_counts(db, ward_id=ward_id)
    top_issues = [
        {"issue_category": category, "count": count} for category, count in issue_rows
    ]

    # Pre-populate every selected ward so wards with 0 grievances still appear.
    breakdown_map: dict[int, dict] = {
        ward.id: {
            "ward_id": ward.id,
            "ward_name": ward.name,
            "issues": [],
        }
        for ward in selected_wards
    }
    for w_id, category, count in constituency_repository.get_ward_issue_counts(
        db, ward_id=ward_id
    ):
        if w_id in breakdown_map:
            breakdown_map[w_id]["issues"].append(
                {"issue_category": category, "count": count}
            )

    return {
        "ward_id": ward_id,
        "ward_name": ward_name,
        "total_voters": total_voters,
        "voters_contacted": voters_contacted,
        "outreach_percentage": _percentage(voters_contacted, total_voters),
        "total_grievances": total_grievances,
        "resolved_count": resolved_count,
        "resolved_percentage": _percentage(resolved_count, total_grievances),
        "pending_count": pending_count,
        "pending_percentage": _percentage(pending_count, total_grievances),
        "sentiment_percentages": sentiment_percentages,
        "top_issues": top_issues,
        "ward_issue_breakdown": list(breakdown_map.values()),
    }
