from pydantic import BaseModel, ConfigDict, Field


class Strict(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)


class Historical(Strict):
    id: str = Field(pattern=r"^(SCANIA|FIXTURE)-[0-9]+$")
    step: float


class Output(Strict):
    prediction: int = Field(ge=0, le=4)
    baseline: int = Field(ge=0, le=4)
    actual: int = Field(ge=0, le=4)
    costs: list[float] = Field(min_length=5, max_length=5)
    proxy_evidence: str


class Metric(Strict):
    matrix: list[list[int]]
    macro_f1: float
    challenge_cost_mean: float


class Metadata(Strict):
    mode: str
    source: str
    classes: list[str] = Field(min_length=5, max_length=5)
    replay: list[Historical]
    model: str | None = None
    validation_cost: dict[str, float] | None = None
    metrics: dict[str, Metric] | None = None
    n: int | None = None
