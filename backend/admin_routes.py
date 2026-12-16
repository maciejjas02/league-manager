from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

import models
from auth import require_roles
from database import get_db

router = APIRouter(prefix="/api/admin", tags=["Admin"])

admin_only = require_roles(models.RoleEnum.admin)


class AdminUserManageRequest(BaseModel):
    role: models.RoleEnum
    license_level: Optional[str] = Field(default=None, pattern="^(Amator|Elite|PRO)$")
    experience_points: Optional[int] = Field(default=None, ge=1, le=100)
    assign_team_id: Optional[int] = None


@router.get("/overview")
def get_admin_overview(
    db: Session = Depends(get_db),
    _admin: models.User = Depends(admin_only),
):
    users = db.query(models.User).order_by(models.User.id.asc()).all()
    teams = db.query(models.Team).order_by(models.Team.name.asc()).all()
    matches_count = db.query(models.Match).count()

    role_counts = {
        "fan": 0,
        "referee": 0,
        "club_owner": 0,
        "organizer": 0,
        "admin": 0,
    }

    users_out = []
    for u in users:
        role_val = u.role.value if hasattr(u.role, "value") else str(u.role)
        if role_val in role_counts:
            role_counts[role_val] += 1

        rp = u.referee_profile
        owned = u.owned_team

        users_out.append(
            {
                "id": u.id,
                "email": u.email,
                "firstName": u.first_name,
                "lastName": u.last_name,
                "role": role_val,
                "ownedTeamId": owned.id if owned else None,
                "ownedTeamName": owned.name if owned else None,
                "refereeLicense": rp.license_level if rp else "Amator",
                "refereeExperience": rp.experience_points if rp else 40,
            }
        )

    teams_out = [
        {
            "id": t.id,
            "name": t.name,
            "ownerId": t.owner_id,
        }
        for t in teams
    ]

    return {
        "stats": {
            "totalUsers": len(users),
            "totalTeams": len(teams),
            "totalMatches": matches_count,
            "roleCounts": role_counts,
        },
        "users": users_out,
        "teams": teams_out,
    }


@router.patch("/users/{user_id}/manage")
def manage_user(
    user_id: int,
    payload: AdminUserManageRequest,
    db: Session = Depends(get_db),
    current_admin: models.User = Depends(admin_only),
):
    target = db.query(models.User).filter(models.User.id == user_id).first()
    if not target:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Użytkownik nie istnieje.",
        )

    if target.id == current_admin.id and payload.role != models.RoleEnum.admin:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Nie możesz odebrać uprawnień Administratora własnemu kontu.",
        )

    target.role = payload.role

    # Obsluga profilu sedziowskiego przy roli referee
    if payload.role == models.RoleEnum.referee:
        rp = (
            db.query(models.RefereeProfile)
            .filter(models.RefereeProfile.user_id == target.id)
            .first()
        )
        if not rp:
            rp = models.RefereeProfile(
                user_id=target.id,
                license_level=payload.license_level or "Amator",
                experience_points=payload.experience_points or 40,
                is_available=True,
            )
            db.add(rp)
        else:
            if payload.license_level is not None:
                rp.license_level = payload.license_level
            if payload.experience_points is not None:
                rp.experience_points = payload.experience_points

    # Obsluga przypisania klubu przy roli club_owner
    current_owned = (
        db.query(models.Team).filter(models.Team.owner_id == target.id).first()
    )

    if payload.role != models.RoleEnum.club_owner:
        if current_owned:
            current_owned.owner_id = None
    elif payload.assign_team_id is not None:
        if payload.assign_team_id == 0:
            if current_owned:
                current_owned.owner_id = None
        else:
            new_team = (
                db.query(models.Team)
                .filter(models.Team.id == payload.assign_team_id)
                .first()
            )
            if not new_team:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail="Wybrany klub nie istnieje.",
                )
            if new_team.owner_id is not None and new_team.owner_id != target.id:
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail=f"Klub {new_team.name} ma już przypisanego innego właściciela.",
                )
            if current_owned and current_owned.id != new_team.id:
                current_owned.owner_id = None
                db.flush()
            new_team.owner_id = target.id

    db.commit()
    return {"status": "ok", "userId": target.id, "role": target.role.value}


@router.delete("/users/{user_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_user(
    user_id: int,
    db: Session = Depends(get_db),
    current_admin: models.User = Depends(admin_only),
):
    if user_id == current_admin.id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Nie możesz usunąć aktualnie zalogowanego konta Administratora.",
        )

    target = db.query(models.User).filter(models.User.id == user_id).first()
    if not target:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Użytkownik nie istnieje.",
        )

    # Odepnij powiazania w bazie przed usunieciem konta
    if target.owned_team:
        target.owned_team.owner_id = None

    linked_players = db.query(models.Player).filter(models.Player.user_id == target.id).all()
    for p in linked_players:
        p.user_id = None

    if target.referee_profile:
        rp_id = target.referee_profile.id
        db.query(models.Match).filter(models.Match.referee_id == rp_id).update({"referee_id": None})
        db.query(models.MatchReport).filter(models.MatchReport.referee_id == rp_id).update({"referee_id": None})
        db.query(models.RefereeApplication).filter(models.RefereeApplication.referee_id == rp_id).delete()
        db.delete(target.referee_profile)

    db.delete(target)
    db.commit()