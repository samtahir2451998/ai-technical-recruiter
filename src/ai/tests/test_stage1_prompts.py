"""Phase 4 Stage 1 prompts: claims must quote the candidate exactly; the follow-up must be about a listed claim."""

from __future__ import annotations

from fastapi.testclient import TestClient

from aitr_ai.app import create_app
from aitr_ai.config import Settings
from aitr_ai.contracts import AdapterAnswer, ModelRef, Usage

KEY = "k" * 40
H = {"X-AITR-AI-Key": KEY}
ANSWERS = "I built the payments API in ASP.NET Core and moved it to PostgreSQL. I led a team of three."


class Scripted:
    name = "scripted"

    def __init__(self, *answers):
        self.answers, self.calls, self.seen = list(answers), 0, []

    async def generate_structured(self, request):
        self.calls += 1
        self.seen.append(request)
        return AdapterAnswer(output=self.answers.pop(0), model=ModelRef(provider="scripted", name="m"), usage=Usage(latency_ms=1))

    async def health(self):
        return None

    async def model_info(self):
        return None

    async def warm_up(self):
        return True

    async def aclose(self):
        return None


def run(prompt_id: str, variables: dict, *answers):
    model = Scripted(*answers)
    with TestClient(create_app(Settings(api_key=KEY), adapter=model)) as c:
        r = c.post("/v1/run-prompt", json={"prompt_id": prompt_id, "variables": variables}, headers=H)
    return r, model


def claim(text: str, quote: str) -> dict:
    return {"claim": text, "quote": quote, "skill": "ASP.NET Core"}


def test_claims_must_quote_the_candidate_word_for_word():
    invented = {"claims": [claim("Built a payments API", "I built the payments API"), claim("Knows Kubernetes", "I ran Kubernetes clusters")]}
    honest = {"claims": [claim("Built a payments API", "built the payments API in  ASP.NET Core"), claim("Led a team", "I LED a team of three")]}
    r, model = run("interview.claims", {"role": "Backend", "answers": ANSWERS}, invented, honest)
    assert r.status_code == 200 and model.calls == 2
    assert "I ran Kubernetes clusters" in model.seen[1].messages[-1].content  # the retry names the invented quote
    assert len(r.json()["output"]["claims"]) == 2


def test_no_claims_is_a_valid_answer():
    r, _ = run("interview.claims", {"role": "Backend", "answers": "I prefer not to say."}, {"claims": []})
    assert r.status_code == 200 and r.json()["output"]["claims"] == []


def test_verdicts_hidden_inside_a_list_item_are_refused():
    sneaky = {"claims": [claim("Strong hire", "I built the payments API")]}
    r, model = run("interview.claims", {"role": "Backend", "answers": ANSWERS}, sneaky, sneaky, sneaky)
    assert r.status_code == 502 and model.calls == 3


def test_follow_up_must_be_about_a_listed_claim_and_never_personal():
    claims_text = "1. Built a payments API in ASP.NET Core\n2. Led a team of three"
    off_list = {"about_claim": "Managed AWS costs", "question": "How did you reduce the AWS bill?"}
    personal = {"about_claim": "Led a team of three", "question": "How old were you when you led the team?"}
    good = {"about_claim": "Led a team of three", "question": "How did you split the work between the three of you?"}
    r, model = run("interview.claim_follow_up", {"role": "Backend", "claims": claims_text}, off_list, personal, good)
    assert r.status_code == 200 and model.calls == 3
    assert r.json()["output"]["question"].startswith("How did you split")


def test_conversation_turn_must_quote_the_candidate_not_the_interviewer():
    conversation = "Interviewer: Tell us about a recent project.\nCandidate: I moved our reports to a nightly batch job in Hangfire."
    variables = {"role": "Backend", "turn": "1", "turns": "3", "conversation": conversation,
                 "candidate_answers": "I moved our reports to a nightly batch job in Hangfire."}
    quotes_interviewer = {"about": "Tell us about a recent project", "question": "What was the project about?"}
    good = {"about": "nightly batch job in Hangfire", "question": "Nice. Why a nightly batch instead of generating reports on demand?"}
    r, model = run("interview.conversation", variables, quotes_interviewer, good)
    assert r.status_code == 200 and model.calls == 2
    assert "candidate_answers" not in model.seen[0].messages[1].content  # guard-only input never reaches the prompt
    assert r.json()["output"]["question"].startswith("Nice.")


def test_quote_check_ignores_punctuation_from_speech_but_not_words():
    answer = "The tricky bit was invalidation, when an order changes we delete the key. We used a cache."
    variables = {"role": "Backend", "turn": "3", "turns": "3", "conversation": "Candidate: " + answer, "candidate_answers": answer}
    own_words = {"about": "That's a great result", "question": "How did you measure it?"}
    part_of_a_word = {"about": "ache", "question": "Why that choice?"}  # inside "cache", not a word the candidate said
    dropped_comma_and_quoted = {"about": "\"invalidation when an order changes\"", "question": "How did you test the invalidation?"}
    r, model = run("interview.conversation", variables, own_words, part_of_a_word, dropped_comma_and_quoted)
    assert r.status_code == 200 and model.calls == 3
    assert r.json()["output"]["question"] == "How did you test the invalidation?"
