import json
from sqlalchemy.orm import Session
import models
from auth import hash_password

DEFAULT_USERS = [
    ("kibic@liga.pl", "Kamil", "Kibicowski", models.RoleEnum.fan),
    ("sedzia@liga.pl", "Piotr", "Sędziowski", models.RoleEnum.referee),
    ("sedzia2@liga.pl", "Marek", "Gwizdek", models.RoleEnum.referee),
    ("sedzia3@liga.pl", "Tomasz", "Sprawiedliwy", models.RoleEnum.referee),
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

    seed_referee_profiles(db)
    seed_initial_club_data(db)


def seed_referee_profiles(db: Session) -> None:
    referee_specs = [
        ("sedzia@liga.pl", "PRO", 92, True),
        ("sedzia2@liga.pl", "Elite", 78, True),
        ("sedzia3@liga.pl", "Amator", 44, True),
    ]
    for email, license_level, exp, available in referee_specs:
        user = db.query(models.User).filter(models.User.email == email).first()
        if user and not db.query(models.RefereeProfile).filter(models.RefereeProfile.user_id == user.id).first():
            db.add(
                models.RefereeProfile(
                    user_id=user.id,
                    license_level=license_level,
                    experience_points=exp,
                    is_available=available,
                )
            )
    db.commit()


def seed_initial_club_data(db: Session) -> None:
    if db.query(models.Team).first():
        return

    owner = db.query(models.User).filter(models.User.email == "wlasciciel@liga.pl").first()
    fan = db.query(models.User).filter(models.User.email == "kibic@liga.pl").first()
    main_ref = (
        db.query(models.RefereeProfile)
        .join(models.User)
        .filter(models.User.email == "sedzia@liga.pl")
        .first()
    )
    second_ref = (
        db.query(models.RefereeProfile)
        .join(models.User)
        .filter(models.User.email == "sedzia2@liga.pl")
        .first()
    )
    if not owner:
        return

    league1 = models.League(name="I Liga Orlikowa (Dywizja A)", division=1)
    league2 = models.League(name="II Liga Orlikowa (Dywizja B)", division=2)
    pitch1 = models.Pitch(name="Boisko nr 1 (Orlik Mokotów)", surface_type="Sztuczna trawa")
    pitch2 = models.Pitch(name="Boisko nr 2 (Orlik Ursynów)", surface_type="Sztuczna trawa")
    pitch3 = models.Pitch(name="Boisko nr 3 (Arena Praga)", surface_type="Sztuczna trawa")
    db.add_all([league1, league2, pitch1, pitch2, pitch3])
    db.flush()

    default_slots = {
        "Sobota 17:00-19:00": "preferred",
        "Sobota 19:00-21:00": "preferred",
        "Niedziela 17:00-19:00": "neutral",
        "Niedziela 19:00-21:00": "unavailable",
        "Wtorek 19:00-21:00": "neutral",
        "Czwartek 19:00-21:00": "unavailable",
    }

    teams_spec = [
        (
            owner.id, "FC Orły Warszawa", "FC Orły", 2019, "from-emerald-600 to-teal-800", 1650.0,
            "Jeden z najbardziej utytułowanych zespołów w historii rozgrywek. Drużyna słynie z wysokiego pressingu i świetnej organizacji gry w defensywie.",
            ["Mistrz I Ligi Orlikowej (Jesień 2025)", "Zdobywca Pucharu Ligi (2024)", "Nagroda Fair Play (Wiosna 2024)"],
            league1, 12, 9, 2, 1, 34, 12, 0, None, ["W", "W", "R", "W", "W"],
            json.dumps(default_slots, ensure_ascii=False),
            "Preferujemy mecze sobotnie ze względu na grafik bramkarza.",
        ),
        (
            None, "Sparta Wwa", "Sparta Wwa", 2020, "from-red-600 to-rose-900", 1580.0,
            "Zespół o walecznym charakterze, regularnie bijący się o podium I Ligi. Mecze z FC Orłami to derby elektryzujące całą ligę.",
            ["Wicemistrz I Ligi Orlikowej (2025)", "Finalista Pucharu Ligi (2025)"],
            league1, 12, 8, 3, 1, 28, 14, 0, None, ["R", "W", "W", "P", "W"],
            "{}", "",
        ),
        (
            None, "KS Tygrysy", "KS Tygrysy", 2021, "from-amber-500 to-orange-700", 1510.0,
            "Drużyna oparta na szybkich skrzydłowych i grze z kontrataku.",
            ["Mistrz II Ligi i awans do elity (2023)"],
            league1, 12, 6, 2, 4, 22, 19, 0, None, ["W", "W", "P", "W", "R"],
            "{}", "",
        ),
        (
            None, "Orły Sokoły", "Orły Sokoły", 2022, "from-sky-600 to-blue-800", 1465.0,
            "Zespół stawiający na techniczną piłkę i duży udział zawodników poniżej 23. roku życia.",
            ["Półfinalista Pucharu Ligi (2025)"],
            league1, 12, 5, 2, 5, 20, 21, 0, None, ["W", "P", "R", "W", "P"],
            "{}", "",
        ),
        (
            None, "Błyskawica", "Błyskawica", 2020, "from-yellow-500 to-amber-700", 1420.0,
            "Walcząca o utrzymanie w najwyższej klasie rozgrywkowej ekipa z Południa.",
            ["Awans do I Ligi (2024)"],
            league1, 12, 3, 1, 8, 14, 27, 2, "Kara regulaminowa (-2 pkt za nieterminowe zgłoszenie kadry)", ["P", "W", "P", "P", "P"],
            "{}", "",
        ),
        (
            None, "KS Orły Mokotów", "KS Orły", 2023, "from-indigo-600 to-slate-800", 1490.0,
            "Ambitny projekt z II Ligi walczący o bezpośredni awans do I Ligi Orlikowej.",
            ["Zwycięzca Turnieju Zimowego pod Balonem (2025)"],
            league2, 12, 8, 2, 2, 31, 15, 0, None, ["W", "W", "R", "W", "P"],
            "{}", "",
        ),
        (
            None, "Młode Wilki", "Młode Wilki", 2024, "from-slate-700 to-zinc-900", 1535.0,
            "Najbardziej bramkostrzelna ofensywa całych rozgrywek oparta na zgranej grupie ze studiów.",
            ["Lider II Ligi Orlikowej (2026)"],
            league2, 12, 10, 1, 1, 38, 11, 0, None, ["W", "W", "W", "W", "R"],
            "{}", "",
        ),
    ]

    teams_by_name = {}
    for (
        owner_id, name, short_name, year, color, elo, desc, achievements,
        lg, mp, w, d, l, gf, ga, pen_pts, pen_reason, form_list, avail_json, avail_notes
    ) in teams_spec:
        team = models.Team(
            owner_id=owner_id,
            name=name,
            short_name=short_name,
            founded_year=year,
            primary_color=color,
            description=desc,
            achievements_json=json.dumps(achievements, ensure_ascii=False),
            global_elo=elo,
            preferred_time_slot="Sobota 17:00-19:00, Sobota 19:00-21:00" if owner_id else None,
            availability_json=avail_json,
            availability_notes=avail_notes,
        )
        db.add(team)
        db.flush()
        teams_by_name[name] = team

        db.add(
            models.LeagueStanding(
                league_id=lg.id,
                team_id=team.id,
                matches_played=mp,
                wins=w,
                draws=d,
                losses=l,
                goals_for=gf,
                goals_against=ga,
                points=w * 3 + d,
                penalty_points=pen_pts,
                penalty_reason=pen_reason,
                form_json=json.dumps(form_list),
            )
        )

    if fan:
        db.add(models.UserFavoriteTeam(user_id=fan.id, team_id=teams_by_name["FC Orły Warszawa"].id))

    players_spec = [
        ("FC Orły Warszawa", "Łukasz", "Orłowski", "Orzeł", "Bramkarz", 1, 1995, 191, 86, "Prawa", False, None, 0, 2, 0, 0, 50, True, 8.1, False),
        ("FC Orły Warszawa", "Tomasz", "Zając", None, "Obrońca", 4, 1997, 185, 81, "Prawa", False, None, 2, 1, 2, 0, 50, False, 7.4, False),
        ("FC Orły Warszawa", "Krzysztof", "Wójcik", "Krzysiu", "Obrońca", 5, 1999, 182, 77, "Lewa", False, None, 1, 3, 1, 0, 50, False, 7.6, False),
        ("FC Orły Warszawa", "Michał", "Kaczmarek", None, "Obrońca", 6, 1996, 186, 84, "Prawa", True, "Pauza za czerwoną kartkę (1 mecz)", 1, 0, 3, 1, 40, False, 6.5, False),
        ("FC Orły Warszawa", "Damian", "Mazur", None, "Pomocnik", 8, 2001, 178, 73, "Prawa", False, None, 4, 5, 1, 0, 50, False, 7.8, False),
        ("FC Orły Warszawa", "Jan", "Kowalski", "Kowal", "Napastnik", 9, 1998, 184, 79, "Prawa", False, None, 18, 7, 1, 0, 50, True, 8.7, False),
        ("FC Orły Warszawa", "Piotr", "Wiśniewski", "Wiśnia", "Pomocnik", 10, 2000, 177, 72, "Lewa", False, None, 8, 14, 2, 0, 50, True, 8.2, False),
        ("FC Orły Warszawa", "Bartosz", "Król", None, "Napastnik", 17, 2002, 181, 75, "Obunożny", False, None, 5, 3, 0, 0, 45, False, 7.5, False),
        ("Sparta Wwa", "Adam", "Lewandowski", None, "Napastnik", 11, 1999, 182, 78, "Obunożny", False, None, 14, 5, 3, 0, 50, True, 8.4, False),
        ("Sparta Wwa", "Michał", "Nowak", None, "Obrońca", 4, 1996, 188, 85, "Prawa", True, "Pauza za czerwoną kartkę (1 mecz)", 2, 1, 5, 1, 45, False, 6.8, False),
        ("KS Tygrysy", "Jakub", "Kamiński", None, "Napastnik", 9, 2000, 180, 76, "Prawa", False, None, 11, 4, 1, 0, 50, True, 8.0, False),
        ("Orły Sokoły", "Mateusz", "Zieliński", None, "Pomocnik", 8, 2002, 179, 74, "Prawa", False, None, 9, 8, 1, 0, 50, True, 7.9, False),
        ("Błyskawica", "Kamil", "Bąk", "Snajper", "Napastnik", 99, 2001, 180, 75, "Prawa", False, None, 7, 3, 0, 0, 35, True, 8.9, True),
        ("KS Orły Mokotów", "Dawid", "Szymański", None, "Napastnik", 7, 2003, 176, 70, "Lewa", False, None, 16, 6, 2, 0, 50, True, 8.5, False),
        ("Młode Wilki", "Filip", "Dąbrowski", None, "Napastnik", 10, 2002, 183, 77, "Prawa", False, None, 15, 9, 1, 0, 50, True, 8.6, False),
    ]

    past_match = models.Match(
        league_id=league1.id,
        matchday=12,
        home_team_id=teams_by_name["FC Orły Warszawa"].id,
        away_team_id=teams_by_name["Sparta Wwa"].id,
        pitch_id=pitch1.id,
        referee_id=main_ref.id if main_ref else None,
        match_date="2026-12-12",
        time_slot="20:00",
        home_score=4,
        away_score=2,
        status="Zakończony",
    )
    db.add(past_match)
    db.flush()

    for (
        team_name, fn, ln, nick, pos, num, by, h, w, foot, susp, reason,
        goals, assists, yc, rc, mins, mvp, rating, anomaly
    ) in players_spec:
        player = models.Player(
            team_id=teams_by_name[team_name].id,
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
        db.add(player)
        db.flush()
        db.add(
            models.MatchPlayerStats(
                match_id=past_match.id,
                player_id=player.id,
                goals=goals,
                assists=assists,
                yellow_cards=yc,
                red_cards=rc,
                minutes_played=mins,
                is_mvp=mvp,
                match_rating=rating,
                is_anomaly_flagged=anomaly,
                anomaly_confidence=94.0 if anomaly else 0.0,
                anomaly_reason="Nagły skok skuteczności bramek/min w porównaniu do średniej ligowej" if anomaly else None,
                admin_status="Oczekuje" if anomaly else "Brak",
            )
        )

    upcoming_matches = [
        models.Match(
            league_id=league1.id,
            matchday=13,
            home_team_id=teams_by_name["FC Orły Warszawa"].id,
            away_team_id=teams_by_name["KS Tygrysy"].id,
            pitch_id=pitch1.id,
            referee_id=main_ref.id if main_ref else None,
            match_date="2026-12-19",
            time_slot="18:00",
            temperature_score=72.0,
            status="Zaplanowany",
        ),
        models.Match(
            league_id=league1.id,
            matchday=13,
            home_team_id=teams_by_name["Sparta Wwa"].id,
            away_team_id=teams_by_name["Orły Sokoły"].id,
            pitch_id=pitch1.id,
            referee_id=main_ref.id if main_ref else None,
            match_date="2026-12-19",
            time_slot="19:15",
            temperature_score=84.0,
            status="Zaplanowany",
        ),
        models.Match(
            league_id=league2.id,
            matchday=13,
            home_team_id=teams_by_name["KS Orły Mokotów"].id,
            away_team_id=teams_by_name["Młode Wilki"].id,
            pitch_id=pitch2.id,
            referee_id=second_ref.id if second_ref else None,
            match_date="2026-12-20",
            time_slot="18:30",
            temperature_score=65.0,
            status="Zaplanowany",
        ),
    ]
    db.add_all(upcoming_matches)
    db.commit()