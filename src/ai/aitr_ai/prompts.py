"""P03-05: prompt template registry with immutable versions.

Each prompt version is a JSON file in src/ai/prompts/. prompts/LOCK.json records the SHA-256 of every version; the service
refuses to start if a locked version was edited (change = new version) or a file is not locked yet. Lock new versions with
`python -m aitr_ai.prompts lock` — it only adds entries, never rewrites existing ones.
"""

from __future__ import annotations

import hashlib
import json
import string
import sys
from pathlib import Path
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field

from .contracts import ChatMessage, GenerateStructuredRequest
from .runner import PromptRef

DEFAULT_DIR = Path(__file__).resolve().parent.parent / "prompts"
MAX_VARIABLE_CHARS = 12_000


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

    @property
    def variables(self) -> set[str]:
        return {m.group("named") or m.group("braced") for m in string.Template.pattern.finditer(self.system + self.user_template)
                if m.group("named") or m.group("braced")}

    def render(self, values: dict[str, str]) -> GenerateStructuredRequest:
        missing, extra = self.variables - values.keys(), values.keys() - self.variables
        if missing or extra:
            raise ValueError(f"variables: missing {sorted(missing)}, unexpected {sorted(extra)}")
        too_long = [k for k, v in values.items() if len(v) > MAX_VARIABLE_CHARS]
        if too_long:
            raise ValueError(f"variables longer than {MAX_VARIABLE_CHARS} characters: {too_long}")
        fill = lambda text: string.Template(text).substitute(values)  # noqa: E731 — values are data, inserted once, never re-parsed
        return GenerateStructuredRequest(
            task=self.id,
            messages=[ChatMessage(role="system", content=fill(self.system)), ChatMessage(role="user", content=fill(self.user_template))],
            json_schema=self.json_schema, max_output_tokens=self.max_output_tokens, temperature=self.temperature)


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
