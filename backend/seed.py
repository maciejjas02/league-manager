import json
from sqlalchemy.orm import Session
import models
from auth import hash_password

DEFAULT_USERS = [
    ("kibic@liga.pl", "Kamil", "Kibicowski", models.RoleEnum.fan),
    ("sedzia@liga.pl", "Piotr", "Sędziowski", models.RoleEnum.referee),
    ("wlasciciel@liga.pl", "Marek", "Prezes", models.RoleEnum.club_owner),
    ("organizator@liga.pl", "Maciej", "Organizator", models.RoleEnum.organizer),
    ("admin@liga.pl", "Anna", "Administrator", models.RoleEnum.admin),
]


def seed_default_users(db: Session) -> None:
    for email, first_name, last_name, role in DEFAULT_USERS:
        exists = db.query(models.User).filter(models.User.email == email).first()
        if not exists:
            db.add(
                models.User(
                    email=email,
                    password_hash=hash_password("haslo123"),
                    first_name=first_name,
                    last_name=last_name,
                    role=role,
                )
            )
    db.commit()

    seed_initial_club_data(db)


def seed_initial_club_data(db: Session) -> None:
    if db.query(models.Team).first():
        return

    owner = db.query(models.User).filter(models.User.email == "wlasciciel@liga.pl").first()
    if not owner:
        return

    league = models.League(name="I Liga Orlikowa (Dywizja A)", division=1)
    pitch = models.Pitch(name="Boisko nr 1 (Orlik Mokotów)", surface_type="Sztuczna trawa")
    db.add_all([league, pitch])
    db.flush()

    default_slots = {
        "Sobota 17:00-19:00": "preferred",
        "Sobota 19:00-21:00": "preferred",
        "Niedziela 17:00-19:00": "neutral",
        "Niedziela 19:00-21:00": "unavailable",
        "Wtorek 19:00-21:00": "neutral",
        "Czwartek 19:00-21:00": "unavailable",
    }

    orly = models.Team(
        owner_id=owner.id,
        name="FC Orły Warszawa",
        short_name="FC Orły",
        founded_year=2019,
        primary_color="from-emerald-600 to-teal-800",
        description="Jeden z najbardziej utytułowanych zespołów w historii rozgrywek. Drużyna słynie z wysokiego pressingu i świetnej organizacji gry w defensywie.",
        global_elo=1650.0,
        preferred_time_slot="Sobota 17:00-19:00, Sobota 19:00-21:00",
        availability_json=json.dumps(default_slots, ensure_ascii=False),
        availability_notes="Preferujemy mecze sobotnie ze względu na grafik bramkarza.",
    )
    tygrysy = models.Team(
        name="KS Tygrysy",
        short_name="Tygrysy",
        founded_year=2021,
        primary_color="from-amber-500 to-orange-700",
        description="Drużyna oparta na szybkich skrzydłowych i grze z kontrataku.",
        global_elo=1510.0,
    )
    db.add_all([orly, tygrysy])
    db.flush()

    db.add_all([
        models.LeagueStanding(league_id=league.id, team_id=orly.id, matches_played=12, wins=9, draws=2, losses=1, goals_for=34, goals_against=12, points=29),
        models.LeagueStanding(league_id=league.id, team_id=tygrysy.id, matches_played=12, wins=6, draws=2, losses=4, goals_for=22, goals_against=19, points=20),
    ])

    initial_players = [
        ("Łukasz", "Orłowski", "Orzeł", "Bramkarz", 1, 1995, 191, 86, "Prawa", False, None),
        ("Tomasz", "Zając", None, "Obrońca", 4, 1997, 185, 81, "Prawa", False, None),
        ("Krzysztof", "Wójcik", "Krzysiu", "Obrońca", 5, 1999, 182, 77, "Lewa", False, None),
        ("Michał", "Kaczmarek", None, "Obrońca", 6, 1996, 186, 84, "Prawa", True, "Pauza za czerwoną kartkę (1 mecz)"),
        ("Damian", "Mazur", None, "Pomocnik", 8, 2001, 178, 73, "Prawa", False, None),
        ("Jan", "Kowalski", "Kowal", "Napastnik", 9, 1998, 184, 79, "Prawa", False, None),
        ("Piotr", "Wiśniewski", "Wiśnia", "Pomocnik", 10, 2000, 177, 72, "Lewa", False, None),
        ("Bartosz", "Król", None, "Napastnik", 17, 2002, 181, 75, "Obunożny", False, None),
    ]

    for fn, ln, nick, pos, num, by, h, w, foot, susp, reason in initial_players:
        db.add(
            models.Player(
                team_id=orly.id,
                first_name=fn,
                last_name=ln,
                nickname=nick,
                position=pos,
                jersey_number=num,
                birth_year=by,
                height_cm=h,
                weight_kg=w,
                preferred_foot=foot,
                is_suspended=susp,
                suspension_reason=reason,
            )
        )

    db.add(
        models.Match(
            league_id=league.id,
            matchday=13,
            home_team_id=orly.id,
            away_team_id=tygrysy.id,
            pitch_id=pitch.id,
            match_date="2026-12-19",
            time_slot="18:00",
            status="Zaplanowany",
        )
    )
    db.commit()