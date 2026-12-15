from typing import Dict, List, Optional
from pydantic import BaseModel, Field
from models import RoleEnum


class UserRegister(BaseModel):
    email: str = Field(..., min_length=5, max_length=120)
    password: str = Field(..., min_length=6, max_length=72)
    first_name: str = Field(..., min_length=2, max_length=60)
    last_name: str = Field(..., min_length=2, max_length=60)


class UserLogin(BaseModel):
    email: str
    password: str


class UserOut(BaseModel):
    id: int
    email: str
    first_name: str
    last_name: str
    role: RoleEnum

    model_config = {"from_attributes": True}


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


class RoleUpdate(BaseModel):
    role: RoleEnum


class PlayerCreate(BaseModel):
    first_name: str = Field(..., min_length=2, max_length=60)
    last_name: str = Field(..., min_length=2, max_length=60)
    nickname: Optional[str] = None
    position: str = Field(default="Pomocnik")
    jersey_number: int = Field(..., ge=1, le=99)
    birth_year: int = Field(default=2000, ge=1950, le=2015)
    height_cm: int = Field(default=180, ge=140, le=220)
    weight_kg: int = Field(default=75, ge=45, le=150)
    preferred_foot: str = Field(default="Prawa")


class PlayerUpdate(BaseModel):
    first_name: Optional[str] = Field(default=None, min_length=2, max_length=60)
    last_name: Optional[str] = Field(default=None, min_length=2, max_length=60)
    nickname: Optional[str] = None
    position: Optional[str] = None
    jersey_number: Optional[int] = Field(default=None, ge=1, le=99)
    birth_year: Optional[int] = Field(default=None, ge=1950, le=2015)
    height_cm: Optional[int] = Field(default=None, ge=140, le=220)
    weight_kg: Optional[int] = Field(default=None, ge=45, le=150)
    preferred_foot: Optional[str] = None


class PlayerOut(BaseModel):
    id: int
    team_id: int
    user_id: Optional[int]
    first_name: str
    last_name: str
    nickname: Optional[str]
    position: str
    jersey_number: int
    birth_year: int
    height_cm: int
    weight_kg: int
    preferred_foot: str
    is_suspended: bool
    suspension_reason: Optional[str]

    model_config = {"from_attributes": True}


class PlayingOwnerCreate(BaseModel):
    position: str = Field(default="Pomocnik")
    jersey_number: int = Field(..., ge=1, le=99)


class TeamCreate(BaseModel):
    name: str = Field(..., min_length=2, max_length=80)
    short_name: str = Field(..., min_length=2, max_length=25)
    founded_year: int = Field(default=2026, ge=1900, le=2030)
    primary_color: str = Field(default="from-emerald-600 to-teal-800")
    description: str = Field(default="")


class TeamUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=2, max_length=80)
    short_name: Optional[str] = Field(default=None, min_length=2, max_length=25)
    founded_year: Optional[int] = Field(default=None, ge=1900, le=2030)
    primary_color: Optional[str] = None
    description: Optional[str] = None


class AvailabilityUpdate(BaseModel):
    slots: Dict[str, str]
    notes: str = ""


class LineupEntryIn(BaseModel):
    player_id: int
    is_starter: bool
    is_captain: bool = False


class LineupSaveRequest(BaseModel):
    entries: List[LineupEntryIn]
    approve: bool = False


class LineupEntryOut(BaseModel):
    player_id: int
    is_starter: bool
    is_captain: bool
    is_approved: bool


class UpcomingMatchOut(BaseModel):
    id: int
    matchday: int
    league_name: str
    opponent_name: str
    is_home: bool
    match_date: Optional[str]
    time_slot: Optional[str]
    pitch_name: Optional[str]
    status: str
    is_approved: bool
    lineup: List[LineupEntryOut]


class ClubDashboardOut(BaseModel):
    id: int
    name: str
    short_name: str
    founded_year: int
    primary_color: str
    description: str
    global_elo: float
    league_name: str
    availability_slots: Dict[str, str]
    availability_notes: str
    is_owner_playing: bool
    players: List[PlayerOut]
    upcoming_match: Optional[UpcomingMatchOut]