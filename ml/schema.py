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
    fault_score: float = Field(ge=0, le=1)
    costs: list[float] = Field(min_length=5, max_length=5)
    proxy_evidence: str
    previous: int | None = Field(default=None, ge=0, le=4)
    detector_scores: dict[str, float] | None = None


class Metric(Strict):
    matrix: list[list[int]]
    macro_f1: float
    challenge_cost_mean: float

    false_alarms: int | None = None
    missed: int | None = None
    fpr: float | None = None
    recall: float | None = None


class Candidate(Metric):
    name: str
    decode: str
    threshold: float | None = None


class Benchmark(Strict):
    name: str
    decode: str
    validation: Metric
    test: Metric


class Metadata(Strict):
    benchmark: list[Benchmark] | None = None
    validation: list[Candidate] | None = None
    prior: Metric | None = None
    selection: Candidate | None = None
    validation_n: int | None = None
    mode: str
    source: str
    classes: list[str] = Field(min_length=5, max_length=5)
    replay: list[Historical]
    model: str | None = None
    validation_cost: dict[str, float] | None = None
    metrics: dict[str, Metric] | None = None
    n: int | None = None
