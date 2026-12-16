import json
import os
import re
import urllib.error
import urllib.request
from pathlib import Path
from typing import Any, Dict, List, Tuple

import numpy as np
from sklearn.ensemble import IsolationForest
from sqlalchemy.orm import Session

import models

_CACHED_MODELS: List[str] = []


def _get_env_value(key_name: str) -> str | None:
    val = os.getenv(key_name)
    if val:
        return val.strip()

    base_dir = Path(__file__).resolve().parent
    for env_path in (base_dir / ".env", base_dir.parent / ".env"):
        if not env_path.exists():
            continue
        for raw_line in env_path.read_text(encoding="utf-8-sig").splitlines():
            line = raw_line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            k, v = line.split("=", 1)
            if k.strip() == key_name:
                return v.strip().strip('"').strip("'")
    return None


def _sanitize_dashes(text: str) -> str:
    return text.replace("\u2014", "-").replace("\u2013", "-")


def _plural_pl(n: int, one: str, few: str, many: str) -> str:
    if n == 1:
        return one
    if 2 <= n % 10 <= 4 and not (12 <= n % 100 <= 14):
        return few
    return many


def _format_scorer_prose(raw_scorer: str) -> str:
    m = re.match(r"^(\d+)'\s+(.+?)(?:\s+\[as\.\s+(.+?)\])?$", raw_scorer.strip())
    if not m:
        return raw_scorer
    minute, player_part, assist_part = m.group(1), m.group(2), m.group(3)
    if assist_part:
        return f"{player_part} w {minute}. minucie, a asystę przy tym trafieniu zanotował {assist_part}"
    return f"{player_part} w {minute}. minucie"


def _build_note_highlights(referee_notes: str) -> str:
    if not referee_notes or not referee_notes.strip():
        return ""
    low = referee_notes.lower()
    clauses: List[str] = []

    if "rożn" in low or "rozn" in low:
        clauses.append("akcja bramkowa narodziła się po dośrodkowaniu z rzutu rożnego")
    if "wolej" in low:
        clauses.append("piłka wpadła do siatki po efektownym uderzeniu z woleja")
    if "główk" in low or "glowk" in low or "głową" in low or "glowa" in low:
        clauses.append("strzelec popisał się precyzyjnym uderzeniem głową")
    if "woln" in low:
        clauses.append("kluczowe znaczenie miał stały fragment gry z rzutu wolnego")
    if "karn" in low:
        clauses.append("nie zabrakło emocji przy rzucie karnym")
    if "dystans" in low or "okienk" in low or "samo okno" in low:
        clauses.append("kibice obejrzeli piękne uderzenie z dystansu")
    if "kontr" in low:
        clauses.append("zespół wyprowadził szybki i skuteczny kontratak")
    if "samobój" in low or "samoboj" in low:
        clauses.append("w spotkaniu padło także pechowe trafienie samobójcze")
    if "bramkarz" in low or "interwencj" in low or "parada" in low:
        clauses.append("świetną dyspozycją między słupkami błysnął bramkarz")
    if any(k in low for k in ("wulgar", "obraż", "obraz", "niesport", "dyskusj")):
        clauses.append("arbiter stanowczo zareagował na niesportowe i wulgarne zachowanie na murawie")
    elif "faul" in low or "wślizg" in low or "wslizg" in low:
        clauses.append("na boisku nie brakowało ostrych starć i fauli taktycznych")

    if not clauses:
        return ""

    if len(clauses) == 1:
        text = clauses[0]
    elif len(clauses) == 2:
        text = f"{clauses[0]}, a {clauses[1]}"
    else:
        text = ", ".join(clauses[:-1]) + f", a ponadto {clauses[-1]}"

    return text[0].upper() + text[1:] + "."


def calculate_new_elo(
    elo_home: float,
    elo_away: float,
    home_score: int,
    away_score: int,
    k_factor: float = 32.0,
) -> Tuple[float, float]:
    expected_home = 1.0 / (1.0 + 10.0 ** ((elo_away - elo_home) / 400.0))
    expected_away = 1.0 - expected_home

    if home_score > away_score:
        actual_home, actual_away = 1.0, 0.0
    elif home_score < away_score:
        actual_home, actual_away = 0.0, 1.0
    else:
        actual_home, actual_away = 0.5, 0.5

    goal_diff_multiplier = 1.0 + min(abs(home_score - away_score), 5) * 0.1
    delta_home = k_factor * goal_diff_multiplier * (actual_home - expected_home)
    delta_away = k_factor * goal_diff_multiplier * (actual_away - expected_away)

    return round(elo_home + delta_home, 1), round(elo_away + delta_away, 1)


def detect_anomalies_for_match(db: Session, match_id: int) -> List[models.MatchPlayerStats]:
    all_stats = db.query(models.MatchPlayerStats).all()
    match_stats = [s for s in all_stats if s.match_id == match_id]
    if not match_stats:
        return []

    def to_feature_vector(stat: models.MatchPlayerStats) -> List[float]:
        mins = max(stat.minutes_played or 50, 1)
        goals_per_50 = (stat.goals / mins) * 50.0
        contrib_per_50 = ((stat.goals + stat.assists) / mins) * 50.0
        return [
            float(stat.goals),
            float(stat.assists),
            round(goals_per_50, 3),
            round(contrib_per_50, 3),
            float(stat.match_rating or 6.0),
        ]

    flagged: List[models.MatchPlayerStats] = []

    if len(all_stats) >= 8:
        X = np.array([to_feature_vector(s) for s in all_stats], dtype=float)
        model = IsolationForest(
            n_estimators=100,
            contamination=0.12,
            random_state=42,
        )
        model.fit(X)

        match_X = np.array([to_feature_vector(s) for s in match_stats], dtype=float)
        predictions = model.predict(match_X)
        raw_scores = model.decision_function(match_X)

        for stat, pred, score in zip(match_stats, predictions, raw_scores):
            is_extreme_output = stat.goals >= 4 or (stat.goals + stat.assists) >= 6
            if pred == -1 or is_extreme_output:
                confidence = min(99.0, max(68.0, round((0.5 - float(score)) * 120.0, 1)))
                if is_extreme_output and confidence < 85.0:
                    confidence = 91.5

                stat.is_anomaly_flagged = True
                stat.anomaly_confidence = confidence
                stat.anomaly_reason = (
                    f"Isolation Forest wykrył nietypowy skok statystyk "
                    f"({stat.goals} G, {stat.assists} A w {stat.minutes_played} min, nota {stat.match_rating:.1f})."
                )
                stat.admin_status = "Oczekuje"
                flagged.append(stat)
    else:
        for stat in match_stats:
            if stat.goals >= 4 or (stat.goals + stat.assists) >= 6:
                stat.is_anomaly_flagged = True
                stat.anomaly_confidence = 89.0
                stat.anomaly_reason = (
                    f"Skok skuteczności znacznie powyżej średniej ligowej ({stat.goals} G, {stat.assists} A)."
                )
                stat.admin_status = "Oczekuje"
                flagged.append(stat)

    return flagged


def _format_roster_for_prompt(team: models.Team | None) -> str:
    if not team:
        return "brak danych"
    players = sorted(team.players or [], key=lambda p: p.jersey_number)
    if not players:
        return f"{team.name}: brak listy zawodników"
    entries = [f"#{p.jersey_number} {p.first_name} {p.last_name} ({p.position})" for p in players]
    return f"{team.name}: " + ", ".join(entries)


def _discover_gemini_models(api_key: str) -> List[str]:
    global _CACHED_MODELS
    if _CACHED_MODELS:
        return _CACHED_MODELS

    url = f"https://generativelanguage.googleapis.com/v1beta/models?key={api_key}"
    excluded = (
        "image",
        "tts",
        "audio",
        "live",
        "embedding",
        "robotics",
        "computer-use",
        "deep-research",
        "aqa",
        "veo",
        "imagen",
        "gemma",
        "learnlm",
    )

    try:
        with urllib.request.urlopen(url, timeout=12) as resp:
            data = json.loads(resp.read().decode("utf-8"))
        discovered: List[str] = []
        for item in data.get("models", []):
            methods = item.get("supportedGenerationMethods", [])
            if "generateContent" not in methods:
                continue
            raw_name = item.get("name", "")
            short_name = raw_name.replace("models/", "")
            low = short_name.lower()
            if "gemini" not in low:
                continue
            if any(bad in low for bad in excluded):
                continue
            discovered.append(short_name)

        def priority(name: str) -> Tuple[int, int, str]:
            low = name.lower()
            is_flash = 0 if "flash" in low else 1
            is_clean = 0 if ("latest" in low or ("preview" not in low and "exp" not in low and "lite" not in low)) else 1
            return (is_flash, is_clean, low)

        discovered.sort(key=priority)
        if discovered:
            _CACHED_MODELS = discovered
            print(f"[AI Engine] Wykryto aktywne modele Gemini dla klucza: {discovered[:6]}")
            return discovered
    except Exception as e:
        print(f"[AI Engine] Nie udało się pobrać listy modeli z Gemini API: {e}")

    return ["gemini-flash-latest", "gemini-pro-latest"]


def _extract_json_object(raw_text: str) -> Dict[str, Any]:
    cleaned = raw_text.strip()
    if cleaned.startswith("```"):
        cleaned = re.sub(r"^```(?:json)?\s*", "", cleaned)
        cleaned = re.sub(r"\s*```$", "", cleaned)
    return json.loads(cleaned)


def _try_llm_report(prompt: str) -> Tuple[Dict[str, str] | None, str | None]:
    api_key = _get_env_value("GEMINI_API_KEY")
    if not api_key:
        msg = "Brak GEMINI_API_KEY w pliku backend/.env"
        print(f"[AI Engine] {msg}")
        return None, msg

    preferred_model = _get_env_value("GEMINI_MODEL")
    discovered = _discover_gemini_models(api_key)
    candidates = ([preferred_model] if preferred_model else []) + discovered
    seen = set()
    models_to_try = [m for m in candidates if m and not (m in seen or seen.add(m))][:5]

    last_error = "Nieznany błąd Gemini API"
    for model_name in models_to_try:
        url = f"https://generativelanguage.googleapis.com/v1beta/models/{model_name}:generateContent?key={api_key}"
        body = json.dumps(
            {
                "contents": [{"parts": [{"text": prompt}]}],
                "generationConfig": {
                    "responseMimeType": "application/json",
                    "temperature": 0.4,
                },
            }
        ).encode("utf-8")

        req = urllib.request.Request(
            url,
            data=body,
            headers={"Content-Type": "application/json"},
            method="POST",
        )
        try:
            with urllib.request.urlopen(req, timeout=25) as resp:
                payload = json.loads(resp.read().decode("utf-8"))
                parts = payload["candidates"][0]["content"]["parts"]
                text = "".join(p.get("text", "") for p in parts if not p.get("thought"))
                parsed = _extract_json_object(text)
                if all(k in parsed for k in ("title", "lead", "content")):
                    print(f"[AI Engine] SUKCES - wygenerowano relację przez {model_name}.")
                    return (
                        {
                            "title": _sanitize_dashes(str(parsed["title"]).strip()),
                            "lead": _sanitize_dashes(str(parsed["lead"]).strip()),
                            "content": _sanitize_dashes(str(parsed["content"]).strip()),
                        },
                        None,
                    )
        except urllib.error.HTTPError as e:
            err_body = e.read().decode("utf-8", errors="ignore")
            last_error = f"HTTP {e.code} ({model_name}): {err_body[:180]}"
            print(f"[AI Engine] {last_error}")
            if e.code not in (404, 429):
                break
        except Exception as e:
            last_error = f"Błąd ({model_name}): {e}"
            print(f"[AI Engine] {last_error}")
            continue

    return None, last_error


def generate_match_report_payload(
    match: models.Match,
    scorers_list: List[str],
    cards_list: List[str],
    mvp_name: str,
    mvp_player_id: int | None,
    referee_notes: str,
) -> Dict[str, Any]:
    home = match.home_team.name if match.home_team else "Gospodarz"
    away = match.away_team.name if match.away_team else "Gość"
    hs = match.home_score or 0
    aws = match.away_score or 0
    total_goals = hs + aws
    league_name = match.league.name if match.league else "Liga Orlikowa"
    pitch_name = match.pitch.name if match.pitch else "obiekcie ligowym"

    home_roster = _format_roster_for_prompt(match.home_team)
    away_roster = _format_roster_for_prompt(match.away_team)

    prompt = (
        "Jesteś profesjonalnym dziennikarzem sportowym piszącym relację na portal piłkarski League Manager "
        "(amatorskie ligi 6-osobowe, mecze trwają 50 minut).\n"
        "Napisz atrakcyjny, naturalny artykuł pomeczowy po polsku. Zwróć WYŁĄCZNIE poprawny obiekt JSON "
        "z trzema polami tekstowymi: title (chwytliwy tytuł), lead (1-2 zdania wstępu), content (2-4 akapity oddzielone \\n\\n).\n\n"
        "ZASADY BEZWZGLĘDNE (SPRAWDŹ KAŻDY PUNKT PRZED ODPOWIEDZIĄ):\n"
        "1. ZAKAZ ZNAKÓW '—' ORAZ '–'. Używaj wyłącznie zwykłego znaku '-' lub przecinków.\n"
        "2. ZAKAZ cytowania surowych notatek sędziego oraz zwrotów typu 'Komentarz z protokołu'.\n"
        "3. KOMPLETNOŚĆ FAKTÓW (NAJWAŻNIEJSZE): Przeanalizuj KAŻDY szczegół z notatek sędziego i ze zdarzeń meczowych. NIE WOLNO pominąć żadnej konkretnej informacji!\n"
        "   - Jeśli sędzia podał, którą nogą lub częścią ciała padła bramka (np. lewą nogą, prawą nogą, głową, z woleja, z przewrotki, po rzucie rożnym/wolnym/karnym), MUSISZ zawrzeć ten dokładny detal w opisie gola.\n"
        "   - Jeśli sędzia podał powód żółtej lub czerwonej kartki (np. faul taktyczny, zagranie ręką, dyskusje, wulgarne uwagi), MUSISZ wyraźnie napisać w artykule, za co dokładnie dany zawodnik otrzymał kartkę (zamieniając ewentualne wulgaryzmy na kulturalny język prasowy).\n"
        "   - Jeśli zawodnik wyleciał za drugą żółtą kartkę, opisz to wyraźnie jako wykluczenie w konsekwencji drugiej żółtej kartki.\n"
        "   - Lepiej napisać 2-3 zdania więcej niż pominąć jakikolwiek detal z notatki.\n"
        "4. Zamieniaj numery koszulek z notatek (#9, #10 itp.) na pełne imiona i nazwiska na podstawie poniższych składów i zdarzeń.\n\n"
        f"DANE MECZU:\n"
        f"- Rozgrywki: {league_name}, {match.matchday}. kolejka\n"
        f"- Obiekt: {pitch_name}\n"
        f"- Wynik: {home} {hs}:{aws} {away}\n"
        f"- Strzelcy i minuty: {', '.join(scorers_list) or 'brak bramek'}\n"
        f"- Kartki i minuty: {', '.join(cards_list) or 'brak kartek (czysty mecz)'}\n"
        f"- Zawodnik meczu (MVP): {mvp_name or 'nie wybrano'}\n"
        f"- Składy z numerami: {home_roster} | {away_roster}\n"
        f"- Notatki sędziego (OBOWIĄZKOWO wpleć KAŻDY zawarty tu fakt w treść artykułu): {referee_notes or 'brak dodatkowych notatek'}\n"
    )

    llm_result, ai_error = _try_llm_report(prompt)
    used_llm = llm_result is not None

    if llm_result:
        title = llm_result["title"]
        lead = llm_result["lead"]
        content = llm_result["content"]
    else:
        if hs > aws:
            winner, loser = home, away
            if hs - aws == 1:
                title = f"Skromna, ale cenna wygrana! {winner} pokonuje {loser} {hs}:{aws}"
            else:
                title = f"Pewne trzy punkty dla {winner}! Zwycięstwo {hs}:{aws} nad {loser}"
            lead = (
                f"W meczu {match.matchday}. kolejki {league_name} zespół {winner} sięgnął po komplet punktów, "
                f"pokonując drużynę {loser} {hs}:{aws} na obiekcie {pitch_name}."
            )
        elif aws > hs:
            winner, loser = away, home
            title = f"Skuteczny wyjazd {winner}! {home} ulega rywalom {hs}:{aws}"
            lead = (
                f"Drużyna {winner} wywiozła komplet punktów ze starcia {match.matchday}. kolejki {league_name}, "
                f"wygrywając z {loser} {hs}:{aws}."
            )
        else:
            title = f"Podział punktów w {match.matchday}. kolejce! {home} remisuje z {away} {hs}:{aws}"
            lead = (
                f"Wyrównane spotkanie {match.matchday}. kolejki {league_name} między {home} a {away} "
                f"zakończyło się remisem {hs}:{aws}."
            )

        paragraphs: List[str] = []
        note_sentence = _build_note_highlights(referee_notes)

        if total_goals == 0:
            p1 = (
                f"Mimo 50 minut zaciętej walki na obiekcie {pitch_name} oba zespoły zagrały bardzo uważnie "
                f"w defensywie i kibice nie doczekali się żadnego trafienia."
            )
        elif total_goals == 1:
            if scorers_list:
                p1 = (
                    f"O losach wyrównanego spotkania na obiekcie {pitch_name} przesądziło jedno trafienie. "
                    f"Decydującą bramkę zdobył {_format_scorer_prose(scorers_list[0])}."
                )
            else:
                p1 = f"O losach wyrównanego spotkania na obiekcie {pitch_name} przesądziła zaledwie jedna bramka."
        else:
            bramki_word = _plural_pl(total_goals, "bramkę", "bramki", "bramek")
            p1 = f"Widowisko na obiekcie {pitch_name} przyniosło kibicom {total_goals} {bramki_word}."
            if scorers_list:
                p1 += f" Na listę strzelców wpisali się: {', '.join(scorers_list)}."

        if note_sentence:
            p1 = f"{p1} {note_sentence}"
        paragraphs.append(p1)

        if len(cards_list) == 1:
            paragraphs.append(
                f"Nie zabrakło również boiskowych emocji - sędzia pokazał w tym spotkaniu jedno napomnienie "
                f"({_sanitize_dashes(cards_list[0])}), które wpłynęło na dalszy przebieg rywalizacji."
            )
        elif len(cards_list) > 1:
            kartki_word = _plural_pl(len(cards_list), "kartkę", "kartki", "kartek")
            cleaned_cards = ", ".join(_sanitize_dashes(c) for c in cards_list)
            paragraphs.append(
                f"Spotkanie obfitowało w twarde starcia, przez co arbiter pokazał łącznie {len(cards_list)} {kartki_word}: "
                f"{cleaned_cards}."
            )
        else:
            paragraphs.append(
                "Rywalizacja przebiegła we wzorowej atmosferze Fair Play - arbiter nie musiał sięgać po kartki."
            )

        if mvp_name and mvp_name != "Nie wybrano":
            paragraphs.append(
                f"Wyróżniającą się postacią meczu i oficjalnym zdobywcą tytułu MVP został {mvp_name}."
            )

        content = "\n\n".join(paragraphs)

    return {
        "title": _sanitize_dashes(title),
        "lead": _sanitize_dashes(lead),
        "content": _sanitize_dashes(content),
        "scorers": [_sanitize_dashes(s) for s in scorers_list],
        "cards": [_sanitize_dashes(c) for c in cards_list],
        "mvpName": mvp_name or "Nie wybrano",
        "mvpPlayerId": mvp_player_id,
        "fanVotes": 0,
        "generatedByAi": used_llm,
        "aiError": ai_error,
    }