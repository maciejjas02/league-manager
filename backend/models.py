from sqlalchemy import Column, Integer, String, Boolean, Float, ForeignKey, DateTime, Text, Enum
from sqlalchemy.orm import relationship
from datetime import datetime
import enum
from database import Base


class RoleEnum(str, enum.Enum):
    fan = "fan"
    referee = "referee"
    club_owner = "club_owner"
    organizer = "organizer"
    admin = "admin"


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    email = Column(String, unique=True, index=True, nullable=False)
    password_hash = Column(String, nullable=False)
    first_name = Column(String, nullable=False)
    last_name = Column(String, nullable=False)
    role = Column(Enum(RoleEnum), default=RoleEnum.fan)

    referee_profile = relationship("RefereeProfile", back_populates="user", uselist=False)
    owned_team = relationship("Team", back_populates="owner", uselist=False)
    favorite_teams = relationship("UserFavoriteTeam", back_populates="user", cascade="all, delete-orphan")


class UserFavoriteTeam(Base):
    __tablename__ = "user_favorite_teams"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    team_id = Column(Integer, ForeignKey("teams.id"), nullable=False)

    user = relationship("User", back_populates="favorite_teams")
    team = relationship("Team")


class RefereeProfile(Base):
    __tablename__ = "referee_profiles"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), unique=True)
    license_level = Column(String, default="Amator")
    experience_points = Column(Integer, default=10)
    is_available = Column(Boolean, default=True)

    user = relationship("User", back_populates="referee_profile")
    matches = relationship("Match", back_populates="referee")


class League(Base):
    __tablename__ = "leagues"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, nullable=False)
    division = Column(Integer, default=1)

    standings = relationship("LeagueStanding", back_populates="league")
    matches = relationship("Match", back_populates="league")


class Team(Base):
    __tablename__ = "teams"

    id = Column(Integer, primary_key=True, index=True)
    owner_id = Column(Integer, ForeignKey("users.id"), nullable=True, unique=True)
    name = Column(String, unique=True, nullable=False)
    short_name = Column(String, nullable=False, default="")
    founded_year = Column(Integer, default=2024)
    primary_color = Column(String, default="from-emerald-600 to-teal-800")
    description = Column(Text, default="")
    achievements_json = Column(Text, default="[]")
    global_elo = Column(Float, default=1500.0)
    fair_play_index = Column(Float, default=100.0)
    preferred_time_slot = Column(String, nullable=True)
    availability_json = Column(Text, default="{}")
    availability_notes = Column(Text, default="")

    owner = relationship("User", back_populates="owned_team")
    players = relationship("Player", back_populates="team", cascade="all, delete-orphan")
    standings = relationship("LeagueStanding", back_populates="team")


class LeagueStanding(Base):
    __tablename__ = "league_standings"

    id = Column(Integer, primary_key=True, index=True)
    league_id = Column(Integer, ForeignKey("leagues.id"))
    team_id = Column(Integer, ForeignKey("teams.id"))

    matches_played = Column(Integer, default=0)
    wins = Column(Integer, default=0)
    draws = Column(Integer, default=0)
    losses = Column(Integer, default=0)
    goals_for = Column(Integer, default=0)
    goals_against = Column(Integer, default=0)
    points = Column(Integer, default=0)
    penalty_points = Column(Integer, default=0)
    penalty_reason = Column(String, nullable=True)
    form_json = Column(Text, default="[]")

    league = relationship("League", back_populates="standings")
    team = relationship("Team", back_populates="standings")


class Player(Base):
    __tablename__ = "players"

    id = Column(Integer, primary_key=True, index=True)
    team_id = Column(Integer, ForeignKey("teams.id"), nullable=False)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    first_name = Column(String, nullable=False)
    last_name = Column(String, nullable=False)
    nickname = Column(String, nullable=True)
    position = Column(String, default="Pomocnik")
    jersey_number = Column(Integer, nullable=False, default=1)
    birth_year = Column(Integer, default=2000)
    height_cm = Column(Integer, default=180)
    weight_kg = Column(Integer, default=75)
    preferred_foot = Column(String, default="Prawa")
    is_suspended = Column(Boolean, default=False)
    suspension_reason = Column(String, nullable=True)

    team = relationship("Team", back_populates="players")
    stats = relationship("MatchPlayerStats", back_populates="player", cascade="all, delete-orphan")
    lineup_entries = relationship("MatchLineup", back_populates="player", cascade="all, delete-orphan")


class Pitch(Base):
    __tablename__ = "pitches"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, nullable=False)
    surface_type = Column(String, default="Sztuczna trawa")

    matches = relationship("Match", back_populates="pitch")


class Match(Base):
    __tablename__ = "matches"

    id = Column(Integer, primary_key=True, index=True)
    league_id = Column(Integer, ForeignKey("leagues.id"))
    matchday = Column(Integer, nullable=False)

    home_team_id = Column(Integer, ForeignKey("teams.id"))
    away_team_id = Column(Integer, ForeignKey("teams.id"))
    pitch_id = Column(Integer, ForeignKey("pitches.id"), nullable=True)
    referee_id = Column(Integer, ForeignKey("referee_profiles.id"), nullable=True)

    match_date = Column(String, nullable=True)
    time_slot = Column(String, nullable=True)
    is_manually_edited = Column(Boolean, default=False)

    temperature_score = Column(Float, default=20.0)
    home_score = Column(Integer, nullable=True)
    away_score = Column(Integer, nullable=True)
    status = Column(String, default="Zaplanowany")

    league = relationship("League", back_populates="matches")
    home_team = relationship("Team", foreign_keys=[home_team_id])
    away_team = relationship("Team", foreign_keys=[away_team_id])
    pitch = relationship("Pitch", back_populates="matches")
    referee = relationship("RefereeProfile", back_populates="matches")
    player_stats = relationship("MatchPlayerStats", back_populates="match")
    report = relationship("MatchReport", back_populates="match", uselist=False)
    lineups = relationship("MatchLineup", back_populates="match", cascade="all, delete-orphan")


class MatchLineup(Base):
    __tablename__ = "match_lineups"

    id = Column(Integer, primary_key=True, index=True)
    match_id = Column(Integer, ForeignKey("matches.id"), nullable=False)
    team_id = Column(Integer, ForeignKey("teams.id"), nullable=False)
    player_id = Column(Integer, ForeignKey("players.id"), nullable=False)
    is_starter = Column(Boolean, default=True)
    is_captain = Column(Boolean, default=False)
    is_approved = Column(Boolean, default=False)

    match = relationship("Match", back_populates="lineups")
    player = relationship("Player", back_populates="lineup_entries")


class TeamConflict(Base):
    __tablename__ = "team_conflicts"

    id = Column(Integer, primary_key=True, index=True)
    team_a_id = Column(Integer, ForeignKey("teams.id"))
    team_b_id = Column(Integer, ForeignKey("teams.id"))
    conflict_score = Column(Float, default=50.0)
    reason = Column(String, nullable=True)


class MatchPlayerStats(Base):
    __tablename__ = "match_player_stats"

    id = Column(Integer, primary_key=True, index=True)
    match_id = Column(Integer, ForeignKey("matches.id"))
    player_id = Column(Integer, ForeignKey("players.id"))

    goals = Column(Integer, default=0)
    assists = Column(Integer, default=0)
    yellow_cards = Column(Integer, default=0)
    red_cards = Column(Integer, default=0)
    minutes_played = Column(Integer, default=0)
    is_mvp = Column(Boolean, default=False)
    match_rating = Column(Float, default=6.0)

    is_anomaly_flagged = Column(Boolean, default=False)
    anomaly_confidence = Column(Float, default=0.0)
    anomaly_reason = Column(String, nullable=True)
    admin_status = Column(String, default="Brak")

    match = relationship("Match", back_populates="player_stats")
    player = relationship("Player", back_populates="stats")


class MatchReport(Base):
    __tablename__ = "match_reports"

    id = Column(Integer, primary_key=True, index=True)
    match_id = Column(Integer, ForeignKey("matches.id"), unique=True)
    referee_id = Column(Integer, ForeignKey("referee_profiles.id"))

    referee_notes = Column(Text, nullable=True)
    generated_article = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    match = relationship("Match", back_populates="report")

class RefereeApplication(Base):
    __tablename__ = "referee_applications"

    id = Column(Integer, primary_key=True, index=True)
    match_id = Column(Integer, ForeignKey("matches.id"), nullable=False)
    referee_id = Column(Integer, ForeignKey("referee_profiles.id"), nullable=False)
    status = Column(String, default="Oczekuje")  # Oczekuje, Zaakceptowana, Odrzucona
    note = Column(String, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    match = relationship("Match")
    referee = relationship("RefereeProfile")


class SchedulePublication(Base):
    __tablename__ = "schedule_publications"

    id = Column(Integer, primary_key=True, index=True)
    is_approved = Column(Boolean, default=False)
    approved_by = Column(String, nullable=True)
    updated_at = Column(DateTime, default=datetime.utcnow)