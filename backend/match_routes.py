import json
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

import ai_engine
import models
from auth import get_current_user, require_roles
from database import get_db

router = APIRouter(prefix="/api", tags=["Matches, Referee, Anomalies & News"])

referee_or_org = require_roles(
    models.RoleEnum.referee,
    models.RoleEnum.organizer,
    models.RoleEnum.admin,
)
organizer_only = require_roles(models.RoleEnum.organizer, models.RoleEnum.admin)
fan_only = require_roles(models.RoleEnum.fan)


class MatchEventIn(BaseModel):
    minute: int = Field(..., ge=1, le=55)
    type: str = Field(..., pattern="^(goal|yellow_card|red_card)$")
    team_id: int
    player_id: int
    assist_player_id: Optional[int] = None
    note: Optional[str] = None


class FinishMatchRequest(BaseModel):
    home_score: int = Field(..., ge=0, le=50)
    away_score: int = Field(..., ge=0, le=50)
    events: List[MatchEventIn] = []
    mvp_player_id: Optional[int] = None
    referee_notes: str = ""


class AnomalyDecisionRequest(BaseModel):
    decision: str = Field(..., pattern="^(Zatwierdzony|Gracz na lewo)$")


class NewsUpdateRequest(BaseModel):
    title: str = Field(..., min_length=3, max_length=200)
    lead: str = Field(..., min_length=3, max_length=500)
    content: str = Field(..., min_length=5)


def _serialize_team_squad_for_match(db: Session, match_id: int, team: models.Team) -> List[dict]:
    players = (
        db.query(models.Player)
        .filter(models.Player.team_id == team.id)
        .order_by(models.Player.jersey_number.asc())
        .all()
    )
    lineup_rows = (
        db.query(models.MatchLineup)
        .filter(
            models.MatchLineup.match_id == match_id,
            models.MatchLineup.team_id == team.id,
        )
        .all()
    )
    lineup_by_pid = {row.player_id: row for row in lineup_rows}

    result = []
    for p in players:
        entry = lineup_by_pid.get(p.id)
        result.append(
            {
                "id": p.id,
                "firstName": p.first_name,
                "lastName": p.last_name,
                "jerseyNumber": p.jersey_number,
                "position": p.position,
                "isSuspended": p.is_suspended,
                "lineupRole": (
                    "starter"
                    if entry and entry.is_starter
                    else "bench"
                    if entry
                    else "unlisted"
                ),
                "isCaptain": bool(entry and entry.is_captain),
                "isLineupApproved": bool(entry and entry.is_approved),
            }
        )
    return result


@router.get("/referee/matches")
def get_referee_matches(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(referee_or_org),
):
    query = db.query(models.Match)
    if current_user.role == models.RoleEnum.referee:
        ref_profile = (
            db.query(models.RefereeProfile)
            .filter(models.RefereeProfile.user_id == current_user.id)
            .first()
        )
        if not ref_profile:
            return {"matches": []}
        query = query.filter(models.Match.referee_id == ref_profile.id)

    matches = query.order_by(models.Match.status.desc(), models.Match.matchday.desc()).all()
    payload = []
    for m in matches:
        home_squad = _serialize_team_squad_for_match(db, m.id, m.home_team) if m.home_team else []
        away_squad = _serialize_team_squad_for_match(db, m.id, m.away_team) if m.away_team else []
        ref_name = (
            f"{m.referee.user.first_name} {m.referee.user.last_name}"
            if m.referee and m.referee.user
            else "Nieprzypisany"
        )
        payload.append(
            {
                "id": m.id,
                "matchday": m.matchday,
                "leagueName": m.league.name if m.league else "",
                "matchDate": m.match_date or "",
                "timeSlot": m.time_slot or "",
                "pitchName": m.pitch.name if m.pitch else "Boisko ligowe",
                "status": m.status,
                "homeScore": m.home_score,
                "awayScore": m.away_score,
                "refereeName": ref_name,
                "homeTeam": {
                    "id": m.home_team.id,
                    "name": m.home_team.name,
                    "shortName": m.home_team.short_name,
                    "hasApprovedLineup": any(p["isLineupApproved"] for p in home_squad),
                    "squad": home_squad,
                }
                if m.home_team
                else None,
                "awayTeam": {
                    "id": m.away_team.id,
                    "name": m.away_team.name,
                    "shortName": m.away_team.short_name,
                    "hasApprovedLineup": any(p["isLineupApproved"] for p in away_squad),
                    "squad": away_squad,
                }
                if m.away_team
                else None,
            }
        )
    return {"matches": payload}


def _update_team_standing(
    db: Session,
    league_id: int,
    team_id: int,
    goals_for: int,
    goals_against: int,
) -> None:
    st = (
        db.query(models.LeagueStanding)
        .filter(
            models.LeagueStanding.league_id == league_id,
            models.LeagueStanding.team_id == team_id,
        )
        .first()
    )
    if not st:
        st = models.LeagueStanding(league_id=league_id, team_id=team_id)
        db.add(st)
        db.flush()

    st.matches_played = (st.matches_played or 0) + 1
    st.goals_for = (st.goals_for or 0) + goals_for
    st.goals_against = (st.goals_against or 0) + goals_against

    if goals_for > goals_against:
        st.wins = (st.wins or 0) + 1
        result_char = "W"
    elif goals_for == goals_against:
        st.draws = (st.draws or 0) + 1
        result_char = "R"
    else:
        st.losses = (st.losses or 0) + 1
        result_char = "P"

    st.points = st.wins * 3 + st.draws
    try:
        form = json.loads(st.form_json or "[]")
    except json.JSONDecodeError:
        form = []
    form.append(result_char)
    st.form_json = json.dumps(form[-5:])


@router.post("/referee/matches/{match_id}/finish")
def finish_match(
    match_id: int,
    payload: FinishMatchRequest,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(referee_or_org),
):
    match = db.query(models.Match).filter(models.Match.id == match_id).first()
    if not match:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Mecz nie istnieje.")
    if match.status == "Zakończony":
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Ten mecz został już zakończony.")

    ref_profile = (
        db.query(models.RefereeProfile)
        .filter(models.RefereeProfile.user_id == current_user.id)
        .first()
    )
    if current_user.role == models.RoleEnum.referee:
        if not ref_profile or (match.referee_id is not None and match.referee_id != ref_profile.id):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Nie jesteś przypisanym arbitrem tego spotkania.",
            )

    match.home_score = payload.home_score
    match.away_score = payload.away_score
    match.status = "Zakończony"
    if not match.referee_id and ref_profile:
        match.referee_id = ref_profile.id

    participants = (
        db.query(models.Player)
        .filter(models.Player.team_id.in_([match.home_team_id, match.away_team_id]))
        .all()
    )
    players_by_id = {p.id: p for p in participants}

    stats_acc: dict[int, dict] = {}
    for p in participants:
        if not p.is_suspended:
            stats_acc[p.id] = {"goals": 0, "assists": 0, "yellow": 0, "red": 0}

    scorers_list: List[str] = []
    cards_list: List[str] = []
    event_notes_for_ai: List[str] = []
    red_card_player_ids: set[int] = set()
    expelled_player_ids: set[int] = set()

    for ev in sorted(payload.events, key=lambda x: x.minute):
        p = players_by_id.get(ev.player_id)
        if not p:
            continue
        if p.id in expelled_player_ids:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Zawodnik {p.first_name} {p.last_name} został już wykluczony (czerwona kartka) i nie może mieć kolejnych zdarzeń.",
            )

        if p.id not in stats_acc:
            stats_acc[p.id] = {"goals": 0, "assists": 0, "yellow": 0, "red": 0}

        short_label = f"{p.first_name[0]}. {p.last_name} ({p.team.short_name if p.team else ''})"
        note_clean = (ev.note or "").strip()

        if ev.type == "goal":
            stats_acc[p.id]["goals"] += 1
            assist_text = ""
            if ev.assist_player_id and ev.assist_player_id in players_by_id:
                if ev.assist_player_id in expelled_player_ids:
                    raise HTTPException(
                        status_code=status.HTTP_400_BAD_REQUEST,
                        detail="Wykluczony zawodnik nie może zanotować asysty.",
                    )
                ap = players_by_id[ev.assist_player_id]
                if ap.id not in stats_acc:
                    stats_acc[ap.id] = {"goals": 0, "assists": 0, "yellow": 0, "red": 0}
                stats_acc[ap.id]["assists"] += 1
                assist_text = f" [as. {ap.first_name[0]}. {ap.last_name}]"
            scorers_list.append(f"{ev.minute}' {short_label}{assist_text}")
            if note_clean:
                event_notes_for_ai.append(f"{ev.minute}' Gol {p.first_name} {p.last_name}: {note_clean}")

        elif ev.type == "yellow_card":
            stats_acc[p.id]["yellow"] += 1
            if stats_acc[p.id]["yellow"] >= 2:
                stats_acc[p.id]["red"] = 1
                red_card_player_ids.add(p.id)
                expelled_player_ids.add(p.id)
                cards_list.append(f"{ev.minute}' {short_label} - 2. żółta kartka (Czerwona)")
                if note_clean:
                    event_notes_for_ai.append(
                        f"{ev.minute}' 2. żółta i w konsekwencji czerwona kartka dla {p.first_name} {p.last_name}: {note_clean}"
                    )
            else:
                cards_list.append(f"{ev.minute}' {short_label} - Żółta kartka")
                if note_clean:
                    event_notes_for_ai.append(
                        f"{ev.minute}' Żółta kartka dla {p.first_name} {p.last_name}: {note_clean}"
                    )

        elif ev.type == "red_card":
            stats_acc[p.id]["red"] = 1
            red_card_player_ids.add(p.id)
            expelled_player_ids.add(p.id)
            cards_list.append(f"{ev.minute}' {short_label} - Czerwona kartka (bezpośrednia)")
            if note_clean:
                event_notes_for_ai.append(
                    f"{ev.minute}' Bezpośrednia czerwona kartka dla {p.first_name} {p.last_name}: {note_clean}"
                )

    db.query(models.MatchPlayerStats).filter(models.MatchPlayerStats.match_id == match.id).delete()

    for pid, acc in stats_acc.items():
        has_activity = (
            acc["goals"] > 0
            or acc["assists"] > 0
            or acc["yellow"] > 0
            or acc["red"] > 0
            or pid == payload.mvp_player_id
        )
        if not has_activity:
            continue
        rating = min(
            10.0,
            max(
                4.0,
                round(
                    6.5
                    + acc["goals"] * 0.9
                    + acc["assists"] * 0.5
                    - acc["yellow"] * 0.4
                    - acc["red"] * 1.8
                    + (0.8 if pid == payload.mvp_player_id else 0.0),
                    1,
                ),
            ),
        )
        db.add(
            models.MatchPlayerStats(
                match_id=match.id,
                player_id=pid,
                goals=acc["goals"],
                assists=acc["assists"],
                yellow_cards=acc["yellow"],
                red_cards=acc["red"],
                minutes_played=50,
                is_mvp=(pid == payload.mvp_player_id),
                match_rating=rating,
            )
        )

    suspended_names: List[str] = []
    for pid in red_card_player_ids:
        p = players_by_id.get(pid)
        if p:
            p.is_suspended = True
            p.suspension_reason = f"Automatyczna pauza po czerwonej kartce ({match.matchday}. kolejka)"
            suspended_names.append(f"{p.first_name} {p.last_name}")

    if match.league_id and match.home_team_id and match.away_team_id:
        _update_team_standing(db, match.league_id, match.home_team_id, payload.home_score, payload.away_score)
        _update_team_standing(db, match.league_id, match.away_team_id, payload.away_score, payload.home_score)

    old_home_elo = match.home_team.global_elo if match.home_team else 1500.0
    old_away_elo = match.away_team.global_elo if match.away_team else 1500.0
    if match.home_team and match.away_team:
        new_home_elo, new_away_elo = ai_engine.calculate_new_elo(
            old_home_elo, old_away_elo, payload.home_score, payload.away_score
        )
        match.home_team.global_elo = new_home_elo
        match.away_team.global_elo = new_away_elo
    else:
        new_home_elo, new_away_elo = old_home_elo, old_away_elo

    db.flush()

    flagged_anomalies = ai_engine.detect_anomalies_for_match(db, match.id)

    mvp_player = players_by_id.get(payload.mvp_player_id) if payload.mvp_player_id else None
    mvp_name = (
        f"{mvp_player.first_name} {mvp_player.last_name} ({mvp_player.team.short_name})"
        if mvp_player and mvp_player.team
        else "Nie wybrano"
    )

    combined_notes_parts = []
    if event_notes_for_ai:
        combined_notes_parts.append("Szczegóły zdarzeń:\n" + "\n".join(event_notes_for_ai))
    if payload.referee_notes.strip():
        combined_notes_parts.append(payload.referee_notes.strip())
    combined_notes = "\n\n".join(combined_notes_parts)

    report_payload = ai_engine.generate_match_report_payload(
        match=match,
        scorers_list=scorers_list,
        cards_list=cards_list,
        mvp_name=mvp_name,
        mvp_player_id=payload.mvp_player_id,
        referee_notes=combined_notes,
    )

    existing_report = db.query(models.MatchReport).filter(models.MatchReport.match_id == match.id).first()
    if existing_report:
        existing_report.referee_notes = combined_notes
        existing_report.generated_article = json.dumps(report_payload, ensure_ascii=False)
        report_obj = existing_report
    else:
        report_obj = models.MatchReport(
            match_id=match.id,
            referee_id=match.referee_id,
            referee_notes=combined_notes,
            generated_article=json.dumps(report_payload, ensure_ascii=False),
        )
        db.add(report_obj)

    db.commit()
    db.refresh(report_obj)

    return {
        "status": "finished",
        "matchId": match.id,
        "reportId": report_obj.id,
        "eloChanges": {
            "homeDelta": round(new_home_elo - old_home_elo, 1),
            "awayDelta": round(new_away_elo - old_away_elo, 1),
            "homeNewElo": round(new_home_elo),
            "awayNewElo": round(new_away_elo),
        },
        "anomaliesDetected": len(flagged_anomalies),
        "autoSuspended": suspended_names,
    }


@router.get("/anomalies")
def list_anomalies(
    db: Session = Depends(get_db),
    _org: models.User = Depends(organizer_only),
):
    rows = (
        db.query(models.MatchPlayerStats)
        .filter(models.MatchPlayerStats.is_anomaly_flagged == True)
        .order_by(models.MatchPlayerStats.id.desc())
        .all()
    )
    items = []
    for s in rows:
        p = s.player
        m = s.match
        match_label = (
            f"{m.home_team.short_name} vs {m.away_team.short_name}"
            if m and m.home_team and m.away_team
            else "Mecz ligowy"
        )
        items.append(
            {
                "id": s.id,
                "playerId": p.id if p else 0,
                "playerName": f"{p.first_name} {p.last_name}" if p else "Zawodnik",
                "teamId": p.team_id if p else 0,
                "teamName": p.team.name if p and p.team else "",
                "matchLabel": match_label,
                "matchDate": m.match_date if m and m.match_date else "",
                "confidence": round(s.anomaly_confidence or 0.0, 1),
                "reason": s.anomaly_reason or "Nietypowe statystyki meczowe (Isolation Forest)",
                "goals": s.goals,
                "assists": s.assists,
                "minutesPlayed": s.minutes_played,
                "rating": s.match_rating,
                "adminStatus": s.admin_status or "Oczekuje",
                "isPlayerSuspended": bool(p and p.is_suspended),
            }
        )
    return {"anomalies": items}


@router.patch("/anomalies/{stat_id}")
def decide_anomaly(
    stat_id: int,
    payload: AnomalyDecisionRequest,
    db: Session = Depends(get_db),
    _org: models.User = Depends(organizer_only),
):
    stat = db.query(models.MatchPlayerStats).filter(models.MatchPlayerStats.id == stat_id).first()
    if not stat:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Nie znaleziono alertu anomalii.")

    stat.admin_status = payload.decision
    if payload.decision == "Gracz na lewo" and stat.player:
        stat.player.is_suspended = True
        stat.player.suspension_reason = "Zawieszenie: wykryta anomalia (gracz nieuprawniony)"
    db.commit()
    return {"id": stat.id, "adminStatus": stat.admin_status}


def _serialize_report(report: models.MatchReport) -> dict:
    m = report.match
    try:
        parsed = json.loads(report.generated_article or "{}")
    except json.JSONDecodeError:
        parsed = {
            "title": "Relacja pomeczowa",
            "lead": "",
            "content": report.generated_article or "",
            "scorers": [],
            "cards": [],
            "mvpName": "Nie wybrano",
            "mvpPlayerId": None,
            "fanVotes": 0,
            "generatedByAi": False,
            "aiError": None,
        }

    ref_name = (
        f"{m.referee.user.first_name} {m.referee.user.last_name}"
        if m and m.referee and m.referee.user
        else "Arbiter ligowy"
    )
    return {
        "id": report.id,
        "matchId": m.id if m else 0,
        "round": f"{m.matchday}. Kolejka" if m else "",
        "date": f"{m.match_date or ''} {m.time_slot or ''}".strip(),
        "leagueName": m.league.name if m and m.league else "Liga Orlikowa",
        "homeTeamId": m.home_team_id if m else 0,
        "homeTeam": m.home_team.name if m and m.home_team else "",
        "awayTeamId": m.away_team_id if m else 0,
        "awayTeam": m.away_team.name if m and m.away_team else "",
        "score": f"{m.home_score if m and m.home_score is not None else 0} : {m.away_score if m and m.away_score is not None else 0}",
        "refereeName": ref_name,
        "refereeNotes": report.referee_notes or "",
        "title": parsed.get("title", "Relacja pomeczowa"),
        "lead": parsed.get("lead", ""),
        "content": parsed.get("content", ""),
        "scorers": parsed.get("scorers", []),
        "cards": parsed.get("cards", []),
        "mvpName": parsed.get("mvpName", "Nie wybrano"),
        "mvpPlayerId": parsed.get("mvpPlayerId"),
        "fanVotes": int(parsed.get("fanVotes", 0)),
        "generatedByAi": bool(parsed.get("generatedByAi", False)),
        "aiError": parsed.get("aiError"),
    }


@router.get("/news")
def list_news_reports(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    query = db.query(models.MatchReport)
    if current_user.role == models.RoleEnum.referee:
        ref_profile = (
            db.query(models.RefereeProfile)
            .filter(models.RefereeProfile.user_id == current_user.id)
            .first()
        )
        if not ref_profile:
            return {"reports": []}
        query = query.filter(models.MatchReport.referee_id == ref_profile.id)

    reports = query.order_by(models.MatchReport.id.desc()).all()
    return {"reports": [_serialize_report(r) for r in reports]}


@router.patch("/news/{report_id}")
def update_news_report(
    report_id: int,
    payload: NewsUpdateRequest,
    db: Session = Depends(get_db),
    _org: models.User = Depends(organizer_only),
):
    report = db.query(models.MatchReport).filter(models.MatchReport.id == report_id).first()
    if not report:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Relacja nie istnieje.")

    try:
        parsed = json.loads(report.generated_article or "{}")
    except json.JSONDecodeError:
        parsed = {}

    parsed["title"] = payload.title.strip()
    parsed["lead"] = payload.lead.strip()
    parsed["content"] = payload.content.strip()
    report.generated_article = json.dumps(parsed, ensure_ascii=False)
    db.commit()
    db.refresh(report)
    return _serialize_report(report)


@router.post("/news/{report_id}/regenerate")
def regenerate_news_report(
    report_id: int,
    db: Session = Depends(get_db),
    _org: models.User = Depends(organizer_only),
):
    report = db.query(models.MatchReport).filter(models.MatchReport.id == report_id).first()
    if not report or not report.match:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Relacja nie istnieje.")

    try:
        old_parsed = json.loads(report.generated_article or "{}")
    except json.JSONDecodeError:
        old_parsed = {}

    regenerated = ai_engine.generate_match_report_payload(
        match=report.match,
        scorers_list=old_parsed.get("scorers", []),
        cards_list=old_parsed.get("cards", []),
        mvp_name=old_parsed.get("mvpName", "Nie wybrano"),
        mvp_player_id=old_parsed.get("mvpPlayerId"),
        referee_notes=report.referee_notes or "",
    )
    regenerated["fanVotes"] = int(old_parsed.get("fanVotes", 0))
    report.generated_article = json.dumps(regenerated, ensure_ascii=False)
    db.commit()
    db.refresh(report)
    return _serialize_report(report)


@router.post("/news/{report_id}/vote")
def vote_news_mvp(
    report_id: int,
    db: Session = Depends(get_db),
    _fan: models.User = Depends(fan_only),
):
    report = db.query(models.MatchReport).filter(models.MatchReport.id == report_id).first()
    if not report:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Relacja nie istnieje.")

    try:
        parsed = json.loads(report.generated_article or "{}")
    except json.JSONDecodeError:
        parsed = {}

    parsed["fanVotes"] = int(parsed.get("fanVotes", 0)) + 1
    report.generated_article = json.dumps(parsed, ensure_ascii=False)
    db.commit()
    db.refresh(report)
    return _serialize_report(report)


def ensure_sample_report(db: Session) -> None:
    if db.query(models.MatchReport).first():
        return
    finished_match = (
        db.query(models.Match)
        .filter(models.Match.status == "Zakończony")
        .first()
    )
    if not finished_match:
        return
    kowalski = (
        db.query(models.Player)
        .filter(models.Player.last_name == "Kowalski")
        .first()
    )
    sample_payload = {
        "title": "Hat-trick Kowalskiego w hicie kolejki! FC Orły umacniają się na fotelu lidera",
        "lead": "Elektryzujące derby Warszawy nie zawiodły kibiców. FC Orły Warszawa pokonały Spartę Wwa 4:2 po popisowym występie Jana Kowalskiego.",
        "content": (
            "Od pierwszego gwizdka oba zespoły narzuciły wysokie tempo. Wynik otworzył w 12. minucie Jan Kowalski "
            "po podaniu Piotra Wiśniewskiego. Sparta odpowiedziała przed przerwą trafieniem Adama Lewandowskiego.\n\n"
            "W drugiej połowie kluczowy okazał się wysoki pressing gospodarzy, a w 49. minucie Kowalski skompletował "
            "hat-tricka i przypieczętował wygraną FC Orłów."
        ),
        "scorers": [
            "12' J. Kowalski (FC Orły)",
            "19' A. Lewandowski (Sparta Wwa)",
            "28' P. Wiśniewski (FC Orły)",
            "37' J. Kowalski (FC Orły)",
            "44' A. Lewandowski (Sparta Wwa)",
            "49' J. Kowalski (FC Orły)",
        ],
        "cards": ["31' M. Nowak (Sparta Wwa) - Żółta kartka"],
        "mvpName": "Jan Kowalski (FC Orły)",
        "mvpPlayerId": kowalski.id if kowalski else None,
        "fanVotes": 48,
        "generatedByAi": False,
        "aiError": None,
    }
    db.add(
        models.MatchReport(
            match_id=finished_match.id,
            referee_id=finished_match.referee_id,
            referee_notes="Mecz intensywny, hat-trick Kowalskiego, czysta gra poza jednym faulem taktycznym.",
            generated_article=json.dumps(sample_payload, ensure_ascii=False),
        )
    )
    db.commit()