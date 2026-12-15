import json
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import or_
from sqlalchemy.orm import Session

import models
import schemas
from auth import require_roles
from database import get_db

router = APIRouter(prefix="/api/club", tags=["Club Owner"])

club_owner_only = require_roles(models.RoleEnum.club_owner, models.RoleEnum.admin)


def _get_owner_team(db: Session, user: models.User) -> models.Team:
    team = db.query(models.Team).filter(models.Team.owner_id == user.id).first()
    if not team:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Nie posiadasz jeszcze przypisanego klubu. Utwórz go najpierw.",
        )
    return team


def _assert_unique_jersey(
    db: Session,
    team_id: int,
    jersey_number: int,
    exclude_player_id: Optional[int] = None,
) -> None:
    query = db.query(models.Player).filter(
        models.Player.team_id == team_id,
        models.Player.jersey_number == jersey_number,
    )
    if exclude_player_id is not None:
        query = query.filter(models.Player.id != exclude_player_id)
    conflict = query.first()
    if conflict:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Numer #{jersey_number} jest już zajęty przez zawodnika {conflict.first_name} {conflict.last_name}.",
        )


def _build_club_dashboard(db: Session, team: models.Team, user_id: int) -> schemas.ClubDashboardOut:
    standing = (
        db.query(models.LeagueStanding)
        .filter(models.LeagueStanding.team_id == team.id)
        .first()
    )
    league_name = standing.league.name if standing and standing.league else "Kolejka oczekujących (nowy sezon)"

    try:
        availability_slots = json.loads(team.availability_json or "{}")
    except json.JSONDecodeError:
        availability_slots = {}

    players = (
        db.query(models.Player)
        .filter(models.Player.team_id == team.id)
        .order_by(models.Player.jersey_number.asc())
        .all()
    )

    is_owner_playing = any(p.user_id == user_id for p in players)

    next_match = (
        db.query(models.Match)
        .filter(
            or_(models.Match.home_team_id == team.id, models.Match.away_team_id == team.id),
            models.Match.status == "Zaplanowany",
        )
        .order_by(models.Match.matchday.asc())
        .first()
    )

    upcoming_match_out = None
    if next_match:
        is_home = next_match.home_team_id == team.id
        opponent = next_match.away_team if is_home else next_match.home_team
        lineup_rows = (
            db.query(models.MatchLineup)
            .filter(
                models.MatchLineup.match_id == next_match.id,
                models.MatchLineup.team_id == team.id,
            )
            .all()
        )
        upcoming_match_out = schemas.UpcomingMatchOut(
            id=next_match.id,
            matchday=next_match.matchday,
            league_name=next_match.league.name if next_match.league else league_name,
            opponent_name=opponent.name if opponent else "Rywal do ustalenia",
            is_home=is_home,
            match_date=next_match.match_date,
            time_slot=next_match.time_slot,
            pitch_name=next_match.pitch.name if next_match.pitch else "Boisko do ustalenia",
            status=next_match.status,
            is_approved=any(row.is_approved for row in lineup_rows),
            lineup=[
                schemas.LineupEntryOut(
                    player_id=row.player_id,
                    is_starter=row.is_starter,
                    is_captain=row.is_captain,
                    is_approved=row.is_approved,
                )
                for row in lineup_rows
            ],
        )

    return schemas.ClubDashboardOut(
        id=team.id,
        name=team.name,
        short_name=team.short_name or team.name[:12],
        founded_year=team.founded_year or 2024,
        primary_color=team.primary_color or "from-emerald-600 to-teal-800",
        description=team.description or "",
        global_elo=team.global_elo,
        league_name=league_name,
        availability_slots=availability_slots,
        availability_notes=team.availability_notes or "",
        is_owner_playing=is_owner_playing,
        players=[schemas.PlayerOut.model_validate(p) for p in players],
        upcoming_match=upcoming_match_out,
    )


@router.get("/my")
def get_my_club(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(club_owner_only),
):
    team = db.query(models.Team).filter(models.Team.owner_id == current_user.id).first()
    if not team:
        return {"team": None}
    return {"team": _build_club_dashboard(db, team, current_user.id)}


@router.post("/my", status_code=status.HTTP_201_CREATED)
def create_my_club(
    payload: schemas.TeamCreate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(club_owner_only),
):
    existing_owned = db.query(models.Team).filter(models.Team.owner_id == current_user.id).first()
    if existing_owned:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Twoje konto posiada już przypisany klub.",
        )

    name_conflict = db.query(models.Team).filter(models.Team.name == payload.name.strip()).first()
    if name_conflict:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Klub o tej nazwie już istnieje w systemie.",
        )

    new_team = models.Team(
        owner_id=current_user.id,
        name=payload.name.strip(),
        short_name=payload.short_name.strip(),
        founded_year=payload.founded_year,
        primary_color=payload.primary_color,
        description=payload.description.strip(),
    )
    db.add(new_team)
    db.commit()
    db.refresh(new_team)
    return {"team": _build_club_dashboard(db, new_team, current_user.id)}


@router.patch("/my")
def update_my_club(
    payload: schemas.TeamUpdate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(club_owner_only),
):
    team = _get_owner_team(db, current_user)
    if payload.name is not None:
        cleaned_name = payload.name.strip()
        other = (
            db.query(models.Team)
            .filter(models.Team.name == cleaned_name, models.Team.id != team.id)
            .first()
        )
        if other:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Inny klub używa już tej nazwy.",
            )
        team.name = cleaned_name
    if payload.short_name is not None:
        team.short_name = payload.short_name.strip()
    if payload.founded_year is not None:
        team.founded_year = payload.founded_year
    if payload.primary_color is not None:
        team.primary_color = payload.primary_color
    if payload.description is not None:
        team.description = payload.description.strip()

    db.commit()
    db.refresh(team)
    return {"team": _build_club_dashboard(db, team, current_user.id)}


@router.post("/my/players", response_model=schemas.PlayerOut, status_code=status.HTTP_201_CREATED)
def add_player(
    payload: schemas.PlayerCreate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(club_owner_only),
):
    team = _get_owner_team(db, current_user)
    _assert_unique_jersey(db, team.id, payload.jersey_number)

    player = models.Player(
        team_id=team.id,
        first_name=payload.first_name.strip(),
        last_name=payload.last_name.strip(),
        nickname=payload.nickname.strip() if payload.nickname else None,
        position=payload.position,
        jersey_number=payload.jersey_number,
        birth_year=payload.birth_year,
        height_cm=payload.height_cm,
        weight_kg=payload.weight_kg,
        preferred_foot=payload.preferred_foot,
    )
    db.add(player)
    db.commit()
    db.refresh(player)
    return player


@router.patch("/my/players/{player_id}", response_model=schemas.PlayerOut)
def update_player(
    player_id: int,
    payload: schemas.PlayerUpdate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(club_owner_only),
):
    team = _get_owner_team(db, current_user)
    player = (
        db.query(models.Player)
        .filter(models.Player.id == player_id, models.Player.team_id == team.id)
        .first()
    )
    if not player:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Nie znaleziono zawodnika w Twoim klubie.",
        )

    if payload.jersey_number is not None and payload.jersey_number != player.jersey_number:
        _assert_unique_jersey(db, team.id, payload.jersey_number, exclude_player_id=player.id)
        player.jersey_number = payload.jersey_number

    if payload.first_name is not None:
        player.first_name = payload.first_name.strip()
    if payload.last_name is not None:
        player.last_name = payload.last_name.strip()
    if payload.nickname is not None:
        player.nickname = payload.nickname.strip() or None
    if payload.position is not None:
        player.position = payload.position
    if payload.birth_year is not None:
        player.birth_year = payload.birth_year
    if payload.height_cm is not None:
        player.height_cm = payload.height_cm
    if payload.weight_kg is not None:
        player.weight_kg = payload.weight_kg
    if payload.preferred_foot is not None:
        player.preferred_foot = payload.preferred_foot

    db.commit()
    db.refresh(player)
    return player


@router.delete("/my/players/{player_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_player(
    player_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(club_owner_only),
):
    team = _get_owner_team(db, current_user)
    player = (
        db.query(models.Player)
        .filter(models.Player.id == player_id, models.Player.team_id == team.id)
        .first()
    )
    if not player:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Nie znaleziono zawodnika w Twoim klubie.",
        )

    db.delete(player)
    db.commit()


@router.post("/my/playing-owner", response_model=schemas.PlayerOut, status_code=status.HTTP_201_CREATED)
def enable_playing_owner(
    payload: schemas.PlayingOwnerCreate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(club_owner_only),
):
    team = _get_owner_team(db, current_user)
    already = (
        db.query(models.Player)
        .filter(models.Player.team_id == team.id, models.Player.user_id == current_user.id)
        .first()
    )
    if already:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Jesteś już dodany do kadry jako grający właściciel.",
        )

    _assert_unique_jersey(db, team.id, payload.jersey_number)

    owner_player = models.Player(
        team_id=team.id,
        user_id=current_user.id,
        first_name=current_user.first_name,
        last_name=current_user.last_name,
        nickname="Prezes",
        position=payload.position,
        jersey_number=payload.jersey_number,
        birth_year=1996,
        height_cm=180,
        weight_kg=78,
        preferred_foot="Prawa",
    )
    db.add(owner_player)
    db.commit()
    db.refresh(owner_player)
    return owner_player


@router.delete("/my/playing-owner", status_code=status.HTTP_204_NO_CONTENT)
def disable_playing_owner(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(club_owner_only),
):
    team = _get_owner_team(db, current_user)
    owner_player = (
        db.query(models.Player)
        .filter(models.Player.team_id == team.id, models.Player.user_id == current_user.id)
        .first()
    )
    if owner_player:
        db.delete(owner_player)
        db.commit()


@router.put("/my/availability")
def update_availability(
    payload: schemas.AvailabilityUpdate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(club_owner_only),
):
    team = _get_owner_team(db, current_user)
    team.availability_json = json.dumps(payload.slots, ensure_ascii=False)
    team.availability_notes = payload.notes.strip()

    preferred = [slot for slot, state in payload.slots.items() if state == "preferred"]
    team.preferred_time_slot = ", ".join(preferred) if preferred else "Dowolny"

    db.commit()
    return {
        "availability_slots": payload.slots,
        "availability_notes": team.availability_notes,
        "preferred_time_slot": team.preferred_time_slot,
    }


@router.put("/my/matches/{match_id}/lineup")
def save_match_lineup(
    match_id: int,
    payload: schemas.LineupSaveRequest,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(club_owner_only),
):
    team = _get_owner_team(db, current_user)
    match = (
        db.query(models.Match)
        .filter(
            models.Match.id == match_id,
            or_(models.Match.home_team_id == team.id, models.Match.away_team_id == team.id),
        )
        .first()
    )
    if not match:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Nie znaleziono meczu przypisanego do Twojej drużyny.",
        )

    if match.status != "Zaplanowany":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Nie można edytować składu dla meczu, który już się rozpoczął lub zakończył.",
        )

    team_players = {
        p.id: p
        for p in db.query(models.Player).filter(models.Player.team_id == team.id).all()
    }

    seen_ids = set()
    starters = []
    captains = []

    for entry in payload.entries:
        if entry.player_id in seen_ids:
            continue
        seen_ids.add(entry.player_id)

        player = team_players.get(entry.player_id)
        if not player:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Próba dodania zawodnika spoza kadry Twojego klubu.",
            )
        if player.is_suspended:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Zawodnik {player.first_name} {player.last_name} jest zawieszony i nie może znaleźć się w składzie.",
            )
        if entry.is_starter:
            starters.append(player)
        if entry.is_captain:
            captains.append(player)

    if payload.approve:
        if len(starters) != 6:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Wyjściowy skład musi liczyć dokładnie 6 zawodników (wybrano: {len(starters)}).",
            )
        if not any(p.position == "Bramkarz" for p in starters):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="W wyjściowej szóstce musi znaleźć się co najmniej jeden Bramkarz.",
            )
        if len(captains) != 1:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Wybierz dokładnie jednego kapitana drużyny (C).",
            )

    db.query(models.MatchLineup).filter(
        models.MatchLineup.match_id == match.id,
        models.MatchLineup.team_id == team.id,
    ).delete()

    for entry in payload.entries:
        if entry.player_id not in team_players:
            continue
        db.add(
            models.MatchLineup(
                match_id=match.id,
                team_id=team.id,
                player_id=entry.player_id,
                is_starter=entry.is_starter,
                is_captain=entry.is_captain,
                is_approved=payload.approve,
            )
        )

    db.commit()
    return {"team": _build_club_dashboard(db, team, current_user.id)}