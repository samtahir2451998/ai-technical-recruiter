# Claude Code orchestration and quality gates

**Roles:** master coordinator and architecture reviewer; Backend/SQL agent; Frontend agent; Local AI/voice agent; Assessment/sandbox agent; independently operating QA/security reviewer. Run 2-4 implementation agents only when contracts are stable and file ownership does not conflict.

**Worktree/branch:** one ticket = one branch. Shared schema, security contracts, APIs and model schema changes require serial architecture approval. Workers report results; master coordinator cannot self-certify independent review. Tests and relevant benchmark data are evidence, not promises.

**Human action gates:** authorization for install/model download, code generation with potentially destructive operations, DB migrations against persisted data, Git commit/push/PR/merge, deployment, using live candidate data, and entering next phase. Review all significant model-generated code.

**Review packet:** ticket ID; scope; diffs; threat impact; tests; migration safety; screenshot or API output if relevant; dependency/OSS license records; regressions; reviewer signature/decision; next-ticket readiness.

**Prompt count:** precisely 100 scoped starter prompts, not a cap on debugging or investigation. Never ask Claude Code to execute the entire sequence autonomously.
