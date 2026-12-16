import json
import time
from datetime import date, datetime, timedelta
from typing import Dict, List, Optional, Tuple

from fastapi import APIRouter, Depends, HTTPException, status
from ortools.sat.python import cp_model
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

import models
from auth import get_optional_user, require_roles
from database import get_db

router = APIRouter(prefix="/api", tags=["Schedule (OR-Tools) & Referees"])

organizer_only = require_roles(models.RoleEnum.organizer, models.RoleEnum.admin)
referee_only = require_roles(models.RoleEnum.referee)
referee_or_org = require_roles(
    models.RoleEnum.referee,
    models.RoleEnum.organizer,
    models.RoleEnum.admin,
)


class GenerateScheduleRequest(BaseModel):
    create_new_round: bool = False
    league_id: Optional[int] = None


class MatchUpdateRequest(BaseModel):
    match_date: Optional[str] = None
    time_slot: Optional[str] = None
    pitch_id: Optional[int] = None


class ScoreCorrectionRequest(BaseModel):
    home_score: int = Field(..., ge=0, le=50)
    away_score: int = Field(..., ge=0, le=50)


class RefereeApplyRequest(BaseModel):
    note: str = Field(default="", max_length=250)


class ApplicationDecisionRequest(BaseModel):
    status: str = Field(..., pattern="^(Zaakceptowana|Odrzucona)$")


class AssignRefereeRequest(BaseModel):
    referee_id: Optional[int] = None


class RefereeAvailabilityRequest(BaseModel):
    is_available: bool


def _build_upcoming_slot_catalog() -> List[Dict[str, str]]:
    today = date.today()
    days_until_sat = (5 - today.weekday()) % 7
    if days_until_sat == 0:
        days_until_sat = 7
    next_sat = today + timedelta(days=days_until_sat)
    next_sun = next_sat + timedelta(days=1)
    next_tue = next_sat + timedelta(days=3)
    next_thu = next_sat + timedelta(days=5)

    return [
        {"slot_key": "Sobota 17:00-19:00", "match_date": next_sat.isoformat(), "time_slot": "17:30", "weekend": "1"},
        {"slot_key": "Sobota 19:00-21:00", "match_date": next_sat.isoformat(), "time_slot": "19:30", "weekend": "1"},
        {"slot_key": "Niedziela 17:00-19:00", "match_date": next_sun.isoformat(), "time_slot": "17:30", "weekend": "1"},
        {"slot_key": "Niedziela 19:00-21:00", "match_date": next_sun.isoformat(), "time_slot": "19:30", "weekend": "1"},
        {"slot_key": "Wtorek 19:00-21:00", "match_date": next_tue.isoformat(), "time_slot": "19:30", "weekend": "0"},
        {"slot_key": "Czwartek 19:00-21:00", "match_date": next_thu.isoformat(), "time_slot": "19:30", "weekend": "0"},
    ]


def _parse_availability(team: Optional[models.Team]) -> Dict[str, str]:
    if not team or not team.availability_json:
        return {}
    try:
        parsed = json.loads(team.availability_json)
        return parsed if isinstance(parsed, dict) else {}
    except json.JSONDecodeError:
        return {}


def _get_or_create_publication(db: Session) -> models.SchedulePublication:
    pub = db.query(models.SchedulePublication).first()
    if not pub:
        pub = models.SchedulePublication(is_approved=False)
        db.add(pub)
        db.commit()
        db.refresh(pub)
    return pub


def _run_cpsat_schedule_solver(
    matches: List[models.Match],
    pitches: List[models.Pitch],
    slots: List[Dict[str, str]],
) -> Dict[str, object]:
    if not matches or not pitches:
        return {
            "solverStatus": "NO_DATA",
            "solveTimeMs": 0.0,
            "matchesScheduled": 0,
            "preferredHits": 0,
            "unavailableViolations": 0,
            "objectiveScore": 0,
        }

    start_ts = time.perf_counter()
    model = cp_model.CpModel()

    num_m = len(matches)
    num_p = len(pitches)
    num_s = len(slots)

    x: Dict[Tuple[int, int, int], cp_model.IntVar] = {}
    for m_idx in range(num_m):
        for p_idx in range(num_p):
            for s_idx in range(num_s):
                x[(m_idx, p_idx, s_idx)] = model.NewBoolVar(f"m{m_idx}_p{p_idx}_s{s_idx}")

    # Wiez twardy 1: kazdy mecz przypisany dokladnie do 1 boiska i 1 slotu
    for m_idx in range(num_m):
        model.Add(
            sum(x[(m_idx, p_idx, s_idx)] for p_idx in range(num_p) for s_idx in range(num_s)) == 1
        )

    # Wiez twardy 2: brak nakladania sie meczow na tym samym boisku w tym samym slocie
    for p_idx in range(num_p):
        for s_idx in range(num_s):
            model.Add(sum(x[(m_idx, p_idx, s_idx)] for m_idx in range(num_m)) <= 1)

    # Wiez twardy 3: druzyna nie moze grac dwoch meczow w tym samym czasie
    all_team_ids = set()
    for m in matches:
        if m.home_team_id:
            all_team_ids.add(m.home_team_id)
        if m.away_team_id:
            all_team_ids.add(m.away_team_id)

    for team_id in all_team_ids:
        team_matches = [
            idx
            for idx, m in enumerate(matches)
            if m.home_team_id == team_id or m.away_team_id == team_id
        ]
        if len(team_matches) > 1:
            for s_idx in range(num_s):
                model.Add(
                    sum(
                        x[(m_idx, p_idx, s_idx)]
                        for m_idx in team_matches
                        for p_idx in range(num_p)
                    )
                    <= 1
                )

    # Funkcja celu (wiezy miekkie): maksymalizacja preferowanych okien z /my-club i unikanie niedostepnosci
    objective_terms = []
    for m_idx, match in enumerate(matches):
        home_avail = _parse_availability(match.home_team)
        away_avail = _parse_availability(match.away_team)

        for s_idx, slot in enumerate(slots):
            slot_key = slot["slot_key"]
            weight = 5 if slot["weekend"] == "1" else 0

            for avail in (home_avail, away_avail):
                pref = avail.get(slot_key, "neutral")
                if pref == "preferred":
                    weight += 25
                elif pref == "unavailable":
                    weight -= 120

            for p_idx in range(num_p):
                # Delikatny tie-breaker preferujacy rownomierne wykorzystanie boisk
                pitch_bonus = max(0, 3 - p_idx)
                objective_terms.append((weight + pitch_bonus) * x[(m_idx, p_idx, s_idx)])

    model.Maximize(sum(objective_terms))

    solver = cp_model.CpSolver()
    solver.parameters.max_time_in_seconds = 5.0
    status_code = solver.Solve(model)
    elapsed_ms = round((time.perf_counter() - start_ts) * 1000.0, 2)

    if status_code not in (cp_model.OPTIMAL, cp_model.FEASIBLE):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Solver OR-Tools nie znalazł dopuszczalnego harmonogramu dla zadanej liczby meczów i boisk.",
        )

    preferred_hits = 0
    unavailable_violations = 0

    for m_idx, match in enumerate(matches):
        home_avail = _parse_availability(match.home_team)
        away_avail = _parse_availability(match.away_team)
        for p_idx, pitch in enumerate(pitches):
            for s_idx, slot in enumerate(slots):
                if solver.Value(x[(m_idx, p_idx, s_idx)]) == 1:
                    match.pitch_id = pitch.id
                    match.match_date = slot["match_date"]
                    match.time_slot = slot["time_slot"]
                    match.is_manually_edited = False

                    for avail in (home_avail, away_avail):
                        pref = avail.get(slot["slot_key"], "neutral")
                        if pref == "preferred":
                            preferred_hits += 1
                        elif pref == "unavailable":
                            unavailable_violations += 1

    return {
        "solverStatus": "OPTIMAL" if status_code == cp_model.OPTIMAL else "FEASIBLE",
        "solveTimeMs": elapsed_ms,
        "matchesScheduled": num_m,
        "preferredHits": preferred_hits,
        "unavailableViolations": unavailable_violations,
        "objectiveScore": int(solver.ObjectiveValue()),
    }


def _create_next_round_matches(db: Session, league_id: Optional[int] = None) -> List[models.Match]:
    leagues_query = db.query(models.League).order_by(models.League.division.asc())
    if league_id:
        leagues_query = leagues_query.filter(models.League.id == league_id)
    leagues = leagues_query.all()

    created: List[models.Match] = []
    for lg in leagues:
        standings = (
            db.query(models.LeagueStanding)
            .filter(models.LeagueStanding.league_id == lg.id)
            .all()
        )
        teams = [st.team for st in standings if st.team]
        if len(teams) < 2:
            continue

        last_match = (
            db.query(models.Match)
            .filter(models.Match.league_id == lg.id)
            .order_by(models.Match.matchday.desc())
            .first()
        )
        next_matchday = (last_match.matchday + 1) if last_match else 1

        # Parowanie wg aktualnej sily ELO (system szwajcarski - najciekawsze starcia)
        ordered = sorted(teams, key=lambda t: t.global_elo, reverse=True)
        shift = next_matchday % len(ordered)
        rotated = ordered[shift:] + ordered[:shift]

        for i in range(0, len(rotated) - 1, 2):
            home = rotated[i]
            away = rotated[i + 1]
            elo_diff = abs((home.global_elo or 1500.0) - (away.global_elo or 1500.0))
            base_temp = max(25.0, min(92.0, round(85.0 - elo_diff * 0.25 + (8.0 if lg.division == 1 else 0.0), 1)))
            new_match = models.Match(
                league_id=lg.id,
                matchday=next_matchday,
                home_team_id=home.id,
                away_team_id=away.id,
                temperature_score=base_temp,
                status="Zaplanowany",
            )
            db.add(new_match)
            created.append(new_match)

    db.flush()
    return created


def _serialize_schedule_match(m: models.Match, include_referee: bool = True) -> dict:
    ref_name = (
        f"{m.referee.user.first_name} {m.referee.user.last_name}"
        if m.referee and m.referee.user
        else "Nieprzypisany"
    )

    scorers: List[str] = []
    mvp_label = "Nie wybrano"
    if m.report and m.report.generated_article:
        try:
            parsed = json.loads(m.report.generated_article)
            scorers = parsed.get("scorers", [])
            mvp_label = parsed.get("mvpName", "Nie wybrano")
        except json.JSONDecodeError:
            pass

    return {
        "id": m.id,
        "matchday": m.matchday,
        "round": f"{m.matchday}. Kolejka",
        "leagueId": m.league_id,
        "leagueName": m.league.name if m.league else "",
        "homeTeamId": m.home_team_id,
        "homeTeam": m.home_team.name if m.home_team else "",
        "awayTeamId": m.away_team_id,
        "awayTeam": m.away_team.name if m.away_team else "",
        "pitchId": m.pitch_id,
        "pitchName": m.pitch.name if m.pitch else "Boisko do ustalenia",
        "matchDate": m.match_date or "",
        "timeSlot": m.time_slot or "18:00",
        "status": m.status,
        "homeScore": m.home_score,
        "awayScore": m.away_score,
        "refereeId": m.referee_id if include_referee else None,
        "refereeName": ref_name if include_referee else None,
        "scorers": scorers,
        "mvp": mvp_label,
        "hasNewsReport": m.report is not None,
    }


@router.get("/schedule")
def get_schedule(
    db: Session = Depends(get_db),
    current_user: Optional[models.User] = Depends(get_optional_user),
):
    is_public = current_user is None or current_user.role == models.RoleEnum.fan
    leagues = db.query(models.League).order_by(models.League.division.asc()).all()
    pitches = db.query(models.Pitch).order_by(models.Pitch.id.asc()).all()
    pub = _get_or_create_publication(db)

    upcoming_rows = (
        db.query(models.Match)
        .filter(models.Match.status != "Zakończony")
        .order_by(models.Match.matchday.asc(), models.Match.match_date.asc(), models.Match.time_slot.asc())
        .all()
    )
    history_rows = (
        db.query(models.Match)
        .filter(models.Match.status == "Zakończony")
        .order_by(models.Match.matchday.desc(), models.Match.id.desc())
        .all()
    )

    my_ref_profile_id = None
    if current_user and current_user.role == models.RoleEnum.referee:
        rp = db.query(models.RefereeProfile).filter(models.RefereeProfile.user_id == current_user.id).first()
        my_ref_profile_id = rp.id if rp else None

    return {
        "leagues": [{"id": lg.id, "name": lg.name} for lg in leagues],
        "pitches": [{"id": p.id, "name": p.name, "surface": p.surface_type} for p in pitches],
        "isApproved": bool(pub.is_approved),
        "approvedBy": pub.approved_by,
        "myRefereeProfileId": my_ref_profile_id,
        "upcoming": [_serialize_schedule_match(m, include_referee=not is_public) for m in upcoming_rows],
        "history": [_serialize_schedule_match(m, include_referee=not is_public) for m in history_rows],
    }


@router.post("/schedule/generate")
def generate_schedule_with_ortools(
    payload: GenerateScheduleRequest,
    db: Session = Depends(get_db),
    _org: models.User = Depends(organizer_only),
):
    pitches = db.query(models.Pitch).order_by(models.Pitch.id.asc()).all()
    if not pitches:
        raise HTTPException(status_code=400, detail="Brak boisk w bazie danych.")

    if payload.create_new_round:
        _create_next_round_matches(db, league_id=payload.league_id)

    scheduled_matches = (
        db.query(models.Match)
        .filter(models.Match.status == "Zaplanowany")
        .order_by(models.Match.matchday.asc(), models.Match.id.asc())
        .all()
    )

    if not scheduled_matches:
        _create_next_round_matches(db, league_id=payload.league_id)
        scheduled_matches = (
            db.query(models.Match)
            .filter(models.Match.status == "Zaplanowany")
            .order_by(models.Match.matchday.asc(), models.Match.id.asc())
            .all()
        )

    slots = _build_upcoming_slot_catalog()
    metrics = _run_cpsat_schedule_solver(scheduled_matches, pitches, slots)

    pub = _get_or_create_publication(db)
    pub.is_approved = False
    pub.updated_at = datetime.utcnow()

    db.commit()
    return {
        "status": "ok",
        "metrics": metrics,
    }


@router.patch("/schedule/matches/{match_id}")
def update_scheduled_match(
    match_id: int,
    payload: MatchUpdateRequest,
    db: Session = Depends(get_db),
    _org: models.User = Depends(organizer_only),
):
    match = db.query(models.Match).filter(models.Match.id == match_id).first()
    if not match:
        raise HTTPException(status_code=404, detail="Mecz nie istnieje.")
    if match.status == "Zakończony":
        raise HTTPException(status_code=400, detail="Nie można edytować terminu zakończonego meczu.")

    if payload.match_date is not None:
        match.match_date = payload.match_date
    if payload.time_slot is not None:
        match.time_slot = payload.time_slot
    if payload.pitch_id is not None:
        match.pitch_id = payload.pitch_id
    match.is_manually_edited = True

    pub = _get_or_create_publication(db)
    pub.is_approved = False
    pub.updated_at = datetime.utcnow()

    db.commit()
    db.refresh(match)
    return _serialize_schedule_match(match, include_referee=True)


@router.post("/schedule/approve")
def approve_schedule(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(organizer_only),
):
    scheduled = db.query(models.Match).filter(models.Match.status == "Zaplanowany").all()

    def to_min(t: str) -> int:
        try:
            h, m = t.split(":")
            return int(h) * 60 + int(m)
        except Exception:
            return 0

    for i in range(len(scheduled)):
        for j in range(i + 1, len(scheduled)):
            m1, m2 = scheduled[i], scheduled[j]
            if m1.pitch_id and m1.pitch_id == m2.pitch_id and m1.match_date == m2.match_date:
                if abs(to_min(m1.time_slot or "00:00") - to_min(m2.time_slot or "00:00")) < 60:
                    raise HTTPException(
                        status_code=400,
                        detail="Nie można zatwierdzić harmonogramu - wykryto kolizję na tym samym boisku (odstęp < 60 min).",
                    )

    pub = _get_or_create_publication(db)
    pub.is_approved = True
    pub.approved_by = f"{current_user.first_name} {current_user.last_name}"
    pub.updated_at = datetime.utcnow()
    db.commit()
    return {"isApproved": True, "approvedBy": pub.approved_by}


@router.patch("/schedule/history/{match_id}/score")
def correct_history_score(
    match_id: int,
    payload: ScoreCorrectionRequest,
    db: Session = Depends(get_db),
    _user: models.User = Depends(referee_or_org),
):
    match = db.query(models.Match).filter(models.Match.id == match_id).first()
    if not match or match.status != "Zakończony":
        raise HTTPException(status_code=404, detail="Nie znaleziono zakończonego meczu.")
    match.home_score = payload.home_score
    match.away_score = payload.away_score
    db.commit()
    db.refresh(match)
    return _serialize_schedule_match(match, include_referee=True)


def _compute_match_temperature_and_suggestion(
    match: models.Match,
    referees: List[models.RefereeProfile],
    all_scheduled: List[models.Match],
) -> Tuple[int, List[str], Optional[models.RefereeProfile], str]:
    risk_factors: List[str] = []
    home_elo = match.home_team.global_elo if match.home_team else 1500.0
    away_elo = match.away_team.global_elo if match.away_team else 1500.0
    elo_diff = abs(home_elo - away_elo)

    temp = 35
    if match.league and match.league.division == 1:
        temp += 15
        risk_factors.append("Wysoka ranga rozgrywek (I Liga)")
    if elo_diff <= 90:
        temp += 22
        risk_factors.append("Wyrównany poziom drużyn wg ELO (mecz na styku)")
    elif elo_diff <= 160:
        temp += 12
        risk_factors.append("Walka sąsiadów w rankingu ELO")
    if max(home_elo, away_elo) >= 1580:
        temp += 14
        risk_factors.append("Starcie z udziałem pretendenta do mistrzostwa")

    if match.temperature_score and match.temperature_score > temp:
        temp = int(round(match.temperature_score))

    temp = max(20, min(96, temp))
    if not risk_factors:
        risk_factors.append("Standardowy mecz ligowy bez historii konfliktów")

    busy_refs_in_slot = {
        m.referee_id
        for m in all_scheduled
        if m.id != match.id
        and m.referee_id is not None
        and m.match_date == match.match_date
        and m.time_slot == match.time_slot
    }

    available_refs = [r for r in referees if r.is_available and r.id not in busy_refs_in_slot]
    pool = available_refs or [r for r in referees if r.is_available] or referees

    if not pool:
        return temp, risk_factors, None, "Brak dostępnych sędziów w bazie."

    if temp >= 75:
        suggested = max(pool, key=lambda r: r.experience_points)
        reasoning = (
            f"Wysoka temperatura spotkania ({temp}/100). System rekomenduje arbitra "
            f"o najwyższym doświadczeniu ({suggested.experience_points} pkt, licencja {suggested.license_level})."
        )
    elif temp >= 50:
        suggested = min(pool, key=lambda r: abs(r.experience_points - 75))
        reasoning = (
            f"Średnie ryzyko spotkania ({temp}/100). Optymalny wybór pod kątem "
            f"doświadczenia ({suggested.experience_points} pkt, licencja {suggested.license_level})."
        )
    else:
        suggested = min(pool, key=lambda r: r.experience_points)
        reasoning = (
            f"Niskie ryzyko spotkania ({temp}/100). Idealny mecz do budowania praktyki dla arbitra "
            f"({suggested.experience_points} pkt, licencja {suggested.license_level})."
        )

    return temp, risk_factors, suggested, reasoning


@router.get("/referees/overview")
def get_referees_overview(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(referee_or_org),
):
    referees = (
        db.query(models.RefereeProfile)
        .join(models.User)
        .order_by(models.RefereeProfile.experience_points.desc())
        .all()
    )
    scheduled = (
        db.query(models.Match)
        .filter(models.Match.status == "Zaplanowany")
        .order_by(models.Match.matchday.asc(), models.Match.match_date.asc(), models.Match.time_slot.asc())
        .all()
    )
    apps = db.query(models.RefereeApplication).order_by(models.RefereeApplication.id.desc()).all()

    my_ref = None
    if current_user.role == models.RoleEnum.referee:
        my_ref = db.query(models.RefereeProfile).filter(models.RefereeProfile.user_id == current_user.id).first()

    ref_list = [
        {
            "id": r.id,
            "userId": r.user_id,
            "name": f"{r.user.first_name} {r.user.last_name}" if r.user else "Arbiter",
            "licenseLevel": r.license_level,
            "experiencePoints": r.experience_points,
            "isAvailable": r.is_available,
            "assignedCount": sum(1 for m in scheduled if m.referee_id == r.id),
        }
        for r in referees
    ]

    matches_out = []
    for m in scheduled:
        temp, factors, suggested, reasoning = _compute_match_temperature_and_suggestion(
            m, referees, scheduled
        )
        match_apps = [a for a in apps if a.match_id == m.id]
        my_app = (
            next((a for a in match_apps if my_ref and a.referee_id == my_ref.id), None)
            if my_ref
            else None
        )
        assigned_name = (
            f"{m.referee.user.first_name} {m.referee.user.last_name}"
            if m.referee and m.referee.user
            else None
        )

        matches_out.append(
            {
                "id": m.id,
                "matchday": m.matchday,
                "leagueName": m.league.name if m.league else "",
                "homeTeam": m.home_team.name if m.home_team else "",
                "awayTeam": m.away_team.name if m.away_team else "",
                "matchDate": m.match_date or "",
                "timeSlot": m.time_slot or "",
                "pitchName": m.pitch.name if m.pitch else "Boisko do ustalenia",
                "temperature": temp,
                "riskFactors": factors,
                "suggestedRefereeId": suggested.id if suggested else None,
                "suggestedRefereeName": (
                    f"{suggested.user.first_name} {suggested.user.last_name}"
                    if suggested and suggested.user
                    else "Brak"
                ),
                "reasoning": reasoning,
                "assignedRefereeId": m.referee_id,
                "assignedRefereeName": assigned_name,
                "myApplication": (
                    {"id": my_app.id, "status": my_app.status, "note": my_app.note or ""}
                    if my_app
                    else None
                ),
                "applications": [
                    {
                        "id": a.id,
                        "refereeId": a.referee_id,
                        "refereeName": (
                            f"{a.referee.user.first_name} {a.referee.user.last_name}"
                            if a.referee and a.referee.user
                            else "Arbiter"
                        ),
                        "licenseLevel": a.referee.license_level if a.referee else "",
                        "experiencePoints": a.referee.experience_points if a.referee else 0,
                        "status": a.status,
                        "note": a.note or "",
                    }
                    for a in match_apps
                ],
            }
        )

    return {
        "referees": ref_list,
        "matches": matches_out,
        "myRefereeId": my_ref.id if my_ref else None,
        "myAvailability": my_ref.is_available if my_ref else True,
    }


@router.patch("/referees/me/availability")
def update_my_referee_availability(
    payload: RefereeAvailabilityRequest,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(referee_only),
):
    rp = db.query(models.RefereeProfile).filter(models.RefereeProfile.user_id == current_user.id).first()
    if not rp:
        raise HTTPException(status_code=404, detail="Brak profilu sędziowskiego.")
    rp.is_available = payload.is_available
    db.commit()
    return {"isAvailable": rp.is_available}


@router.post("/referees/matches/{match_id}/apply", status_code=status.HTTP_201_CREATED)
def apply_for_match(
    match_id: int,
    payload: RefereeApplyRequest,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(referee_only),
):
    rp = db.query(models.RefereeProfile).filter(models.RefereeProfile.user_id == current_user.id).first()
    if not rp:
        raise HTTPException(status_code=404, detail="Brak profilu sędziowskiego.")

    match = db.query(models.Match).filter(models.Match.id == match_id).first()
    if not match or match.status != "Zaplanowany":
        raise HTTPException(status_code=400, detail="Można zgłaszać się tylko do zaplanowanych meczów.")

    existing = (
        db.query(models.RefereeApplication)
        .filter(
            models.RefereeApplication.match_id == match_id,
            models.RefereeApplication.referee_id == rp.id,
        )
        .first()
    )
    if existing:
        existing.status = "Oczekuje"
        existing.note = payload.note.strip() or None
        db.commit()
        return {"id": existing.id, "status": existing.status}

    app_obj = models.RefereeApplication(
        match_id=match_id,
        referee_id=rp.id,
        status="Oczekuje",
        note=payload.note.strip() or None,
    )
    db.add(app_obj)
    db.commit()
    db.refresh(app_obj)
    return {"id": app_obj.id, "status": app_obj.status}


@router.delete("/referees/matches/{match_id}/apply", status_code=status.HTTP_204_NO_CONTENT)
def withdraw_application(
    match_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(referee_only),
):
    rp = db.query(models.RefereeProfile).filter(models.RefereeProfile.user_id == current_user.id).first()
    if not rp:
        return
    db.query(models.RefereeApplication).filter(
        models.RefereeApplication.match_id == match_id,
        models.RefereeApplication.referee_id == rp.id,
        models.RefereeApplication.status == "Oczekuje",
    ).delete()
    db.commit()


@router.patch("/referees/applications/{app_id}")
def decide_referee_application(
    app_id: int,
    payload: ApplicationDecisionRequest,
    db: Session = Depends(get_db),
    _org: models.User = Depends(organizer_only),
):
    app_obj = db.query(models.RefereeApplication).filter(models.RefereeApplication.id == app_id).first()
    if not app_obj:
        raise HTTPException(status_code=404, detail="Zgłoszenie nie istnieje.")

    app_obj.status = payload.status
    if payload.status == "Zaakceptowana":
        match = db.query(models.Match).filter(models.Match.id == app_obj.match_id).first()
        if match:
            match.referee_id = app_obj.referee_id
        other_apps = (
            db.query(models.RefereeApplication)
            .filter(
                models.RefereeApplication.match_id == app_obj.match_id,
                models.RefereeApplication.id != app_obj.id,
                models.RefereeApplication.status == "Oczekuje",
            )
            .all()
        )
        for other in other_apps:
            other.status = "Odrzucona"

    db.commit()
    return {"id": app_obj.id, "status": app_obj.status}


@router.patch("/referees/matches/{match_id}/assign")
def assign_referee_manually(
    match_id: int,
    payload: AssignRefereeRequest,
    db: Session = Depends(get_db),
    _org: models.User = Depends(organizer_only),
):
    match = db.query(models.Match).filter(models.Match.id == match_id).first()
    if not match:
        raise HTTPException(status_code=404, detail="Mecz nie istnieje.")

    if payload.referee_id is not None:
        rp = db.query(models.RefereeProfile).filter(models.RefereeProfile.id == payload.referee_id).first()
        if not rp:
            raise HTTPException(status_code=404, detail="Wybrany sędzia nie istnieje.")
        match.referee_id = rp.id
    else:
        match.referee_id = None

    db.commit()
    return {"matchId": match.id, "refereeId": match.referee_id}