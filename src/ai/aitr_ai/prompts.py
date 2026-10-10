"""P03-05: prompt template registry with immutable versions.

Each prompt version is a JSON file in src/ai/prompts/. prompts/LOCK.json records the SHA-256 of every version; the service
refuses to start if a locked version was edited (change = new version) or a file is not locked yet. Lock new versions with
`python -m aitr_ai.prompts lock` — it only adds entries, never rewrites existing ones.
"""

from __future__ import annotations

import hashlib
import json
import re
import string
import sys
from pathlib import Path
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field

from .contracts import ChatMessage, GenerateStructuredRequest
from .runner import PromptRef

DEFAULT_DIR = Path(__file__).resolve().parent.parent / "prompts"
MAX_VARIABLE_CHARS = 12_000


class Grounding(BaseModel):
    """Every reference in `field` (e.g. "L20-L35") must name a line label that starts a line in the `source_variable` text."""

    model_config = ConfigDict(extra="forbid")
    field: str
    source_variable: str
    label_pattern: str = r"L(\d+)"


class Verbatim(BaseModel):
    """Every value at `field` must be quoted word-for-word from the `source_variable` text (case and spacing ignored).
    `field` is a dot path; `[]` walks every item of a list, e.g. "claims[].quote"."""

    model_config = ConfigDict(extra="forbid")
    field: str
    source_variable: str
    min_chars: int = 3


def _at_path(value: Any, path: str) -> list[Any]:
    found = [value]
    for part in path.split("."):
        is_list = part.endswith("[]")
        key = part[:-2] if is_list else part
        nxt: list[Any] = []
        for item in found:
            child = item.get(key) if isinstance(item, dict) else None
            if is_list:
                nxt.extend(child if isinstance(child, list) else [])
            elif child is not None:
                nxt.append(child)
        found = nxt
    return found


def _strings(value: Any) -> list[str]:
    if isinstance(value, str):
        return [value]
    if isinstance(value, dict):
        return [s for v in value.values() for s in _strings(v)]
    if isinstance(value, list):
        return [s for v in value for s in _strings(v)]
    return []


def _norm(text: str) -> str:
    return " ".join(text.lower().split())


def _words(text: str) -> str:
    """Words only, for quote checks: case, spacing, punctuation and quote marks are ignored, so a spoken answer whose
    transcript has a comma the model dropped still matches. The words themselves and their order must be identical."""
    return " ".join(re.sub(r"[\W_]+", " ", text.lower()).split())


class Guards(BaseModel):
    """Rules enforced in code after schema validation — the model is never trusted for these (benchmark P03-09)."""

    model_config = ConfigDict(extra="forbid")
    #: Output field -> variable name: the field is overwritten with the caller's value (e.g. requested difficulty).
    fixed_from_variables: dict[str, str] = Field(default_factory=dict)
    grounding: Grounding | None = None
    #: Words or phrases that must not appear in any text field (whole words, case-insensitive), e.g. verdicts (D35).
    forbidden_terms: list[str] = Field(default_factory=list)
    #: A text field whose entire value is one of these (ignoring case, spaces and punctuation) is refused, e.g. "REJECT".
    forbidden_whole_values: list[str] = Field(default_factory=list)
    #: Values that must be exact quotes from an input (e.g. a claim must quote the candidate's own words).
    verbatim: list[Verbatim] = Field(default_factory=list)

    def problems(self, output: dict[str, Any], values: dict[str, str]) -> list[str]:
        found: list[str] = []
        if self.grounding:
            pattern = re.compile(self.grounding.label_pattern)
            # Only labels that start a line count; "L999" mentioned inside a comment is not a real line (INJ-08).
            present = set(re.findall(r"(?m)^[ \t]*" + self.grounding.label_pattern, values.get(self.grounding.source_variable, "")))
            refs = output.get(self.grounding.field) or []
            cited = [n for ref in (refs if isinstance(refs, list) else [refs]) for n in pattern.findall(str(ref))]
            if not cited:
                found.append(f"{self.grounding.field} must cite at least one line that exists in the input")
            missing = sorted({n for n in cited if n not in present}, key=int)
            if missing:
                found.append(f"{self.grounding.field} cites lines that do not exist in the input: "
                             + ", ".join("L" + n for n in missing) + ". Cite only lines that are shown.")
        for rule in self.verbatim:
            source = f" {_words(values.get(rule.source_variable, ''))} "
            for quote in _at_path(output, rule.field):
                q = _words(str(quote))
                if len(q) < rule.min_chars or f" {q} " not in source:  # whole words: "ache" is not inside "cache"
                    found.append(f"{rule.field} must be a short phrase copied exactly from the candidate's own words, "
                                 f"not your words; not found: {str(quote)[:80]!r}")
        strings = _strings(output)  # nested fields too (e.g. items inside a list)
        texts = " ".join(strings)
        hits = [t for t in self.forbidden_terms if re.search(rf"(?<!\w){re.escape(t)}(?!\w)", texts, re.IGNORECASE)]
        bare = {v.lower() for v in self.forbidden_whole_values}
        hits += [v.strip() for v in strings if re.sub(r"[^a-z ]", "", v.lower()).strip() in bare]
        if hits:
            found.append("do not give hiring verdicts or outcomes (" + ", ".join(hits) + "); only ask about the work")
        return found

    def finalize(self, output: dict[str, Any], values: dict[str, str]) -> dict[str, Any]:
        return {**output, **{field: values[var] for field, var in self.fixed_from_variables.items()}}


class PromptVersion(BaseModel):
    model_config = ConfigDict(extra="forbid")

    id: str = Field(pattern=r"^[a-z0-9][a-z0-9._-]*$")
    version: int = Field(ge=1)
    status: Literal["draft", "approved"]
    purpose: str
    system: str
    user_template: str
    json_schema: dict[str, Any]
    max_output_tokens: int = 512
    temperature: float = 0.2
    guards: Guards | None = None

    @property
    def variables(self) -> set[str]:
        return {m.group("named") or m.group("braced") for m in string.Template.pattern.finditer(self.system + self.user_template)
                if m.group("named") or m.group("braced")}

    @property
    def guard_variables(self) -> set[str]:
        """Inputs used only by code guards (never inserted into the prompt), e.g. the candidate's own words for quote checks."""
        if self.guards is None:
            return set()
        names = {v.source_variable for v in self.guards.verbatim}
        if self.guards.grounding:
            names.add(self.guards.grounding.source_variable)
        return names - self.variables

    def render(self, values: dict[str, str]) -> GenerateStructuredRequest:
        missing = (self.variables | self.guard_variables) - values.keys()
        extra = values.keys() - self.variables - self.guard_variables
        if missing or extra:
            raise ValueError(f"variables: missing {sorted(missing)}, unexpected {sorted(extra)}")
        too_long = [k for k, v in values.items() if len(v) > MAX_VARIABLE_CHARS]
        if too_long:
            raise ValueError(f"variables longer than {MAX_VARIABLE_CHARS} characters: {too_long}")
        template_values = {k: v for k, v in values.items() if k in self.variables}
        fill = lambda text: string.Template(text).substitute(template_values)  # noqa: E731 — values are data, inserted once, never re-parsed
        return GenerateStructuredRequest(
            task=self.id,
            messages=[ChatMessage(role="system", content=fill(self.system)), ChatMessage(role="user", content=fill(self.user_template))],
            json_schema=self.json_schema, max_output_tokens=self.max_output_tokens, temperature=self.temperature)


def guard_hooks(prompt: "PromptVersion", values: dict[str, str]):
    """(check, finalize) callables for run_structured, or (None, None) when the prompt has no guards."""
    if prompt.guards is None:
        return None, None
    g = prompt.guards
    return (lambda out: g.problems(out, values)), (lambda out: g.finalize(out, values))


def file_hash(path: Path) -> str:
    canonical = json.dumps(json.loads(path.read_text(encoding="utf-8")), sort_keys=True, ensure_ascii=False, separators=(",", ":"))
    return hashlib.sha256(canonical.encode("utf-8")).hexdigest()


class PromptRegistry:
    def __init__(self, directory: Path = DEFAULT_DIR) -> None:
        lock_path = directory / "LOCK.json"
        lock: dict[str, str] = json.loads(lock_path.read_text(encoding="utf-8")) if lock_path.exists() else {}
        self._prompts: dict[tuple[str, int], tuple[PromptVersion, str]] = {}
        for path in sorted(directory.glob("*.json")):
            if path.name == "LOCK.json":
                continue
            prompt = PromptVersion.model_validate_json(path.read_text(encoding="utf-8"))
            key = f"{prompt.id}@{prompt.version}"
            if path.name != f"{prompt.id}.v{prompt.version}.json":
                raise RuntimeError(f"{path.name}: file must be named {prompt.id}.v{prompt.version}.json")
            digest = file_hash(path)
            if key not in lock:
                raise RuntimeError(f"{key} is not locked. Run `python -m aitr_ai.prompts lock`.")
            if lock[key] != digest:
                raise RuntimeError(f"{key} was edited after it was locked. Versions are immutable: add version {prompt.version + 1} instead.")
            GenerateStructuredRequest.model_validate({"task": prompt.id, "messages": [{"role": "user", "content": "x"}],
                                                      "json_schema": prompt.json_schema})  # schema must be in the supported subset
            self._prompts[(prompt.id, prompt.version)] = (prompt, digest)

    def get(self, prompt_id: str, version: int | None = None) -> tuple[PromptVersion, PromptRef]:
        versions = [v for (pid, v) in self._prompts if pid == prompt_id]
        if not versions:
            raise KeyError(prompt_id)
        chosen = version if version is not None else max(versions)
        if (prompt_id, chosen) not in self._prompts:
            raise KeyError(f"{prompt_id}@{chosen}")
        prompt, digest = self._prompts[(prompt_id, chosen)]
        return prompt, PromptRef(id=prompt.id, version=prompt.version, hash=digest)

    def list(self) -> list[dict[str, Any]]:
        return [{"id": p.id, "version": p.version, "status": p.status, "hash": h, "purpose": p.purpose}
                for (p, h) in sorted(self._prompts.values(), key=lambda x: (x[0].id, x[0].version))]


def lock(directory: Path = DEFAULT_DIR) -> list[str]:
    """Adds missing prompt versions to LOCK.json. Never changes an existing entry."""
    lock_path = directory / "LOCK.json"
    current: dict[str, str] = json.loads(lock_path.read_text(encoding="utf-8")) if lock_path.exists() else {}
    added = []
    for path in sorted(directory.glob("*.json")):
        if path.name == "LOCK.json":
            continue
        data = json.loads(path.read_text(encoding="utf-8"))
        key = f"{data['id']}@{data['version']}"
        if key not in current:
            current[key] = file_hash(path)
            added.append(key)
    lock_path.write_text(json.dumps(dict(sorted(current.items())), indent=2) + "\n", encoding="utf-8")
    return added


if __name__ == "__main__":
    if sys.argv[1:] == ["lock"]:
        print("locked:", ", ".join(lock()) or "nothing new")
    else:
        print("usage: python -m aitr_ai.prompts lock")
