import json
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel, Field
from sqlalchemy import or_
from sqlalchemy.orm import Session

import models
from auth import get_current_user, get_optional_user, require_roles
from database import get_db

router = APIRouter(prefix="/api", tags=["League Data"])

organizer_only = require_roles(models.RoleEnum.organizer, models.RoleEnum.admin)


class PenaltyRequest(BaseModel):
    points: int = Field(..., ge=1, le=30)
    reason: str = Field(..., min_length=2, max_length=200)


class TeamProfileUpdateRequest(BaseModel):
    description: Optional[str] = None
    achievements: Optional[List[str]] = None


class SuspensionUpdateRequest(BaseModel):
    is_suspended: bool
    suspension_reason: Optional[str] = None


def _aggregate_player_stats(player: models.Player) -> dict:
    rows = player.stats or []
    matches_count = len(rows)
    goals = sum(r.goals for r in rows)
    assists = sum(r.assists for r in rows)
    yellow_cards = sum(r.yellow_cards for r in rows)
    red_cards = sum(r.red_cards for r in rows)
    minutes = sum(r.minutes_played for r in rows)
    mvp_count = sum(1 for r in rows if r.is_mvp)
    avg_rating = round(sum(r.match_rating for r in rows) / matches_count, 1) if matches_count > 0 else 0.0
    is_anomaly = any(r.is_anomaly_flagged for r in rows)
    return {
        "matches": matches_count,
        "minutes": minutes,
        "goals": goals,
        "assists": assists,
        "yellowCards": yellow_cards,
        "redCards": red_cards,
        "mvpCount": mvp_count,
        "avgRating": avg_rating,
        "isSuspectedAnomaly": is_anomaly,
    }


def _serialize_standing(st: models.LeagueStanding) -> dict:
    team = st.team
    try:
        form = json.loads(st.form_json or "[]")
    except json.JSONDecodeError:
        form = []
    net_points = st.wins * 3 + st.draws - (st.penalty_points or 0)
    return {
        "id": team.id,
        "name": team.name,
        "shortName": team.short_name or team.name[:12],
        "leagueId": st.league_id,
        "leagueName": st.league.name if st.league else "",
        "elo": round(team.global_elo),
        "matches": st.matches_played,
        "w": st.wins,
        "d": st.draws,
        "l": st.losses,
        "goalsFor": st.goals_for,
        "goalsAgainst": st.goals_against,
        "penaltyPoints": st.penalty_points or 0,
        "penaltyReason": st.penalty_reason,
        "points": net_points,
        "form": form,
    }


@router.get("/leagues")
def get_leagues(db: Session = Depends(get_db)):
    leagues = db.query(models.League).order_by(models.League.division.asc()).all()
    return [{"id": lg.id, "name": lg.name, "division": lg.division} for lg in leagues]


@router.get("/standings")
def get_standings(db: Session = Depends(get_db)):
    leagues = db.query(models.League).order_by(models.League.division.asc()).all()
    standings = db.query(models.LeagueStanding).all()
    serialized = [_serialize_standing(st) for st in standings]

    teams_in_standings = {item["id"] for item in serialized}
    unassigned_teams = (
        db.query(models.Team)
        .filter(~models.Team.id.in_(teams_in_standings) if teams_in_standings else True)
        .all()
    )
    for t in unassigned_teams:
        serialized.append(
            {
                "id": t.id,
                "name": t.name,
                "shortName": t.short_name or t.name[:12],
                "leagueId": 0,
                "leagueName": "Kolejka oczekujących",
                "elo": round(t.global_elo),
                "matches": 0,
                "w": 0,
                "d": 0,
                "l": 0,
                "goalsFor": 0,
                "goalsAgainst": 0,
                "penaltyPoints": 0,
                "penaltyReason": None,
                "points": 0,
                "form": [],
            }
        )

    global_elo = sorted(serialized, key=lambda item: item["elo"], reverse=True)
    return {
        "leagues": [{"id": lg.id, "name": lg.name, "division": lg.division} for lg in leagues],
        "standings": serialized,
        "globalElo": global_elo,
    }


@router.post("/standings/{team_id}/penalty")
def apply_penalty(
    team_id: int,
    payload: PenaltyRequest,
    db: Session = Depends(get_db),
    _org: models.User = Depends(organizer_only),
):
    st = db.query(models.LeagueStanding).filter(models.LeagueStanding.team_id == team_id).first()
    if not st:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Nie znaleziono drużyny w tabeli.")
    st.penalty_points = (st.penalty_points or 0) + payload.points
    st.penalty_reason = payload.reason.strip()
    st.team.global_elo = max(800.0, st.team.global_elo - payload.points * 8)
    db.commit()
    db.refresh(st)
    return _serialize_standing(st)


@router.delete("/standings/{team_id}/penalty")
def reset_penalty(
    team_id: int,
    db: Session = Depends(get_db),
    _org: models.User = Depends(organizer_only),
):
    st = db.query(models.LeagueStanding).filter(models.LeagueStanding.team_id == team_id).first()
    if not st:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Nie znaleziono drużyny w tabeli.")
    st.penalty_points = 0
    st.penalty_reason = None
    db.commit()
    db.refresh(st)
    return _serialize_standing(st)


@router.get("/dashboard/summary")
def get_dashboard_summary(db: Session = Depends(get_db)):
    first_league = db.query(models.League).order_by(models.League.division.asc()).first()
    top_teams = []
    if first_league:
        sts = (
            db.query(models.LeagueStanding)
            .filter(models.LeagueStanding.league_id == first_league.id)
            .all()
        )
        serialized = [_serialize_standing(s) for s in sts]
        serialized.sort(key=lambda x: (x["points"], x["goalsFor"] - x["goalsAgainst"]), reverse=True)
        top_teams = serialized[:4]

    players = db.query(models.Player).all()
    scorers = []
    for p in players:
        agg = _aggregate_player_stats(p)
        scorers.append(
            {
                "id": p.id,
                "firstName": p.first_name,
                "lastName": p.last_name,
                "teamId": p.team_id,
                "teamName": p.team.name if p.team else "",
                "goals": agg["goals"],
                "assists": agg["assists"],
            }
        )
    scorers.sort(key=lambda x: (x["goals"], x["assists"]), reverse=True)

    next_match = (
        db.query(models.Match)
        .filter(models.Match.status == "Zaplanowany")
        .order_by(models.Match.matchday.asc(), models.Match.id.asc())
        .first()
    )
    featured_match = None
    if next_match:
        featured_match = {
            "id": next_match.id,
            "matchday": next_match.matchday,
            "homeTeamId": next_match.home_team_id,
            "homeTeam": next_match.home_team.short_name if next_match.home_team else "",
            "awayTeamId": next_match.away_team_id,
            "awayTeam": next_match.away_team.short_name if next_match.away_team else "",
            "matchDate": next_match.match_date or "",
            "timeSlot": next_match.time_slot or "",
            "pitchName": next_match.pitch.name if next_match.pitch else "Boisko do ustalenia",
        }

    pending_anomalies = (
        db.query(models.MatchPlayerStats)
        .filter(models.MatchPlayerStats.is_anomaly_flagged == True, models.MatchPlayerStats.admin_status == "Oczekuje")
        .count()
    )

    return {
        "leagueName": first_league.name if first_league else "Liga Orlikowa",
        "topTeams": top_teams,
        "topScorers": scorers[:4],
        "featuredMatch": featured_match,
        "pendingAnomalies": pending_anomalies,
    }


@router.get("/search")
def global_search(q: str = Query(default="", min_length=1), db: Session = Depends(get_db)):
    term = f"%{q.strip()}%"
    teams = (
        db.query(models.Team)
        .filter(or_(models.Team.name.ilike(term), models.Team.short_name.ilike(term)))
        .limit(8)
        .all()
    )
    players = (
        db.query(models.Player)
        .join(models.Team)
        .filter(
            or_(
                models.Player.first_name.ilike(term),
                models.Player.last_name.ilike(term),
                models.Player.nickname.ilike(term),
                models.Team.name.ilike(term),
            )
        )
        .limit(10)
        .all()
    )

    team_results = []
    for t in teams:
        st = db.query(models.LeagueStanding).filter(models.LeagueStanding.team_id == t.id).first()
        team_results.append(
            {
                "id": t.id,
                "name": t.name,
                "leagueName": st.league.name if st and st.league else "Kolejka oczekujących",
                "elo": round(t.global_elo),
            }
        )

    player_results = [
        {
            "id": p.id,
            "firstName": p.first_name,
            "lastName": p.last_name,
            "nickname": p.nickname,
            "teamName": p.team.name if p.team else "",
            "position": p.position,
            "jerseyNumber": p.jersey_number,
        }
        for p in players
    ]
    return {"teams": team_results, "players": player_results}


@router.get("/teams/{team_id}")
def get_team_profile(
    team_id: int,
    db: Session = Depends(get_db),
    current_user: Optional[models.User] = Depends(get_optional_user),
):
    team = db.query(models.Team).filter(models.Team.id == team_id).first()
    if not team:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Nie znaleziono klubu.")

    st = db.query(models.LeagueStanding).filter(models.LeagueStanding.team_id == team.id).first()
    try:
        achievements = json.loads(team.achievements_json or "[]")
    except json.JSONDecodeError:
        achievements = []
    try:
        form = json.loads(st.form_json or "[]") if st else []
    except json.JSONDecodeError:
        form = []

    is_guest = current_user is None
    can_see_anomalies = current_user is not None and current_user.role in (
        models.RoleEnum.organizer,
        models.RoleEnum.admin,
    )

    squad_rows = (
        db.query(models.Player)
        .filter(models.Player.team_id == team.id)
        .order_by(models.Player.jersey_number.asc())
        .all()
    )
    squad = []
    for p in squad_rows:
        agg = _aggregate_player_stats(p)
        squad.append(
            {
                "id": p.id,
                "firstName": p.first_name,
                "lastName": p.last_name,
                "nickname": p.nickname,
                "position": p.position,
                "jerseyNumber": p.jersey_number,
                "birthYear": p.birth_year,
                "heightCm": p.height_cm,
                "weightKg": None if is_guest else p.weight_kg,
                "isSuspended": p.is_suspended,
                "suspensionReason": p.suspension_reason,
                "isSuspectedAnomaly": agg["isSuspectedAnomaly"] if can_see_anomalies else False,
                "stats": {
                    "matches": agg["matches"],
                    "goals": agg["goals"],
                    "assists": agg["assists"],
                },
            }
        )

    all_teams = db.query(models.Team).order_by(models.Team.name.asc()).all()
    return {
        "id": team.id,
        "name": team.name,
        "shortName": team.short_name or team.name[:12],
        "leagueName": st.league.name if st and st.league else "Kolejka oczekujących",
        "foundedYear": team.founded_year or 2024,
        "primaryColor": team.primary_color or "from-emerald-600 to-teal-800",
        "description": team.description or "",
        "achievements": achievements,
        "elo": round(team.global_elo),
        "w": st.wins if st else 0,
        "d": st.draws if st else 0,
        "l": st.losses if st else 0,
        "goalsFor": st.goals_for if st else 0,
        "goalsAgainst": st.goals_against if st else 0,
        "penaltyPoints": st.penalty_points if st else 0,
        "form": form,
        "squad": squad,
        "allTeams": [{"id": t.id, "name": t.name} for t in all_teams],
    }


@router.patch("/teams/{team_id}/profile")
def update_team_profile_admin(
    team_id: int,
    payload: TeamProfileUpdateRequest,
    db: Session = Depends(get_db),
    _org: models.User = Depends(organizer_only),
):
    team = db.query(models.Team).filter(models.Team.id == team_id).first()
    if not team:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Nie znaleziono klubu.")
    if payload.description is not None:
        team.description = payload.description.strip()
    if payload.achievements is not None:
        team.achievements_json = json.dumps(payload.achievements, ensure_ascii=False)
    db.commit()
    return {"status": "ok"}


@router.get("/players/{player_id}")
def get_player_profile(
    player_id: int,
    db: Session = Depends(get_db),
    current_user: Optional[models.User] = Depends(get_optional_user),
):
    player = db.query(models.Player).filter(models.Player.id == player_id).first()
    if not player:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Nie znaleziono zawodnika.")

    is_guest = current_user is None
    can_see_anomalies = current_user is not None and current_user.role in (
        models.RoleEnum.organizer,
        models.RoleEnum.admin,
    )
    agg = _aggregate_player_stats(player)
    all_players = db.query(models.Player).join(models.Team).order_by(models.Player.last_name.asc()).all()

    return {
        "id": player.id,
        "firstName": player.first_name,
        "lastName": player.last_name,
        "nickname": player.nickname,
        "teamId": player.team_id,
        "teamName": player.team.name if player.team else "",
        "position": player.position,
        "jerseyNumber": player.jersey_number,
        "birthYear": player.birth_year,
        "heightCm": player.height_cm,
        "weightKg": None if is_guest else player.weight_kg,
        "preferredFoot": player.preferred_foot,
        "isSuspended": player.is_suspended,
        "suspensionReason": player.suspension_reason,
        "isSuspectedAnomaly": agg["isSuspectedAnomaly"] if can_see_anomalies else False,
        "stats": {
            "matches": agg["matches"],
            "minutes": agg["minutes"],
            "goals": agg["goals"],
            "assists": agg["assists"],
            "yellowCards": agg["yellowCards"],
            "redCards": agg["redCards"],
            "mvpCount": agg["mvpCount"],
            "avgRating": agg["avgRating"],
        },
        "allPlayers": [
            {
                "id": p.id,
                "label": f"{p.first_name} {p.last_name} ({p.team.short_name if p.team else ''})",
            }
            for p in all_players
        ],
    }


@router.patch("/players/{player_id}/suspension")
def update_player_suspension(
    player_id: int,
    payload: SuspensionUpdateRequest,
    db: Session = Depends(get_db),
    _org: models.User = Depends(organizer_only),
):
    player = db.query(models.Player).filter(models.Player.id == player_id).first()
    if not player:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Nie znaleziono zawodnika.")
    player.is_suspended = payload.is_suspended
    player.suspension_reason = payload.suspension_reason if payload.is_suspended else None
    db.commit()
    return {
        "id": player.id,
        "isSuspended": player.is_suspended,
        "suspensionReason": player.suspension_reason,
    }


@router.get("/favorites")
def get_favorites(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    rows = (
        db.query(models.UserFavoriteTeam)
        .filter(models.UserFavoriteTeam.user_id == current_user.id)
        .all()
    )
    return {"teamIds": [r.team_id for r in rows]}


@router.post("/favorites/{team_id}/toggle")
def toggle_favorite(
    team_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    team = db.query(models.Team).filter(models.Team.id == team_id).first()
    if not team:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Drużyna nie istnieje.")

    existing = (
        db.query(models.UserFavoriteTeam)
        .filter(
            models.UserFavoriteTeam.user_id == current_user.id,
            models.UserFavoriteTeam.team_id == team_id,
        )
        .first()
    )
    if existing:
        db.delete(existing)
    else:
        db.add(models.UserFavoriteTeam(user_id=current_user.id, team_id=team_id))
    db.commit()

    rows = (
        db.query(models.UserFavoriteTeam)
        .filter(models.UserFavoriteTeam.user_id == current_user.id)
        .all()
    )
    return {"teamIds": [r.team_id for r in rows]}

@router.get("/favorites/dashboard")
def get_favorites_dashboard(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    fav_rows = (
        db.query(models.UserFavoriteTeam)
        .filter(models.UserFavoriteTeam.user_id == current_user.id)
        .all()
    )
    fav_ids = [r.team_id for r in fav_rows]

    all_teams = db.query(models.Team).order_by(models.Team.name.asc()).all()
    standings_by_team = {
        st.team_id: st for st in db.query(models.LeagueStanding).all()
    }

    teams_out = []
    for t in all_teams:
        st = standings_by_team.get(t.id)
        points = (st.wins * 3 + st.draws - (st.penalty_points or 0)) if st else 0
        teams_out.append(
            {
                "id": t.id,
                "name": t.name,
                "shortName": t.short_name or t.name[:12],
                "leagueName": st.league.name if st and st.league else "Kolejka oczekujących",
                "elo": round(t.global_elo),
                "points": points,
            }
        )

    upcoming_out = []
    recent_out = []

    if fav_ids:
        upcoming_rows = (
            db.query(models.Match)
            .filter(
                models.Match.status != "Zakończony",
                or_(
                    models.Match.home_team_id.in_(fav_ids),
                    models.Match.away_team_id.in_(fav_ids),
                ),
            )
            .order_by(models.Match.matchday.asc(), models.Match.match_date.asc(), models.Match.time_slot.asc())
            .all()
        )
        for m in upcoming_rows:
            upcoming_out.append(
                {
                    "id": m.id,
                    "round": f"{m.matchday}. Kolejka",
                    "leagueName": m.league.name if m.league else "",
                    "matchDate": m.match_date or "",
                    "timeSlot": m.time_slot or "",
                    "pitchName": m.pitch.name if m.pitch else "Boisko do ustalenia",
                    "homeTeamId": m.home_team_id,
                    "homeTeam": m.home_team.name if m.home_team else "",
                    "awayTeamId": m.away_team_id,
                    "awayTeam": m.away_team.name if m.away_team else "",
                }
            )

        recent_rows = (
            db.query(models.Match)
            .filter(
                models.Match.status == "Zakończony",
                or_(
                    models.Match.home_team_id.in_(fav_ids),
                    models.Match.away_team_id.in_(fav_ids),
                ),
            )
            .order_by(models.Match.matchday.desc(), models.Match.id.desc())
            .limit(6)
            .all()
        )
        for m in recent_rows:
            recent_out.append(
                {
                    "id": m.id,
                    "round": f"{m.matchday}. Kolejka",
                    "leagueName": m.league.name if m.league else "",
                    "matchDate": m.match_date or "",
                    "homeTeamId": m.home_team_id,
                    "homeTeam": m.home_team.name if m.home_team else "",
                    "awayTeamId": m.away_team_id,
                    "awayTeam": m.away_team.name if m.away_team else "",
                    "homeScore": m.home_score if m.home_score is not None else 0,
                    "awayScore": m.away_score if m.away_score is not None else 0,
                    "hasNewsReport": m.report is not None,
                }
            )

    return {
        "teamIds": fav_ids,
        "teams": teams_out,
        "upcomingMatches": upcoming_out,
        "recentMatches": recent_out,
    }