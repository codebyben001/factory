# Offline workload note (invented)

A small office has several rooms. Reports mostly contain 10–200 reservations and sometimes 2,000 for a busy event schedule. Typical minutes rarely overlap but dense intervals are possible. The report must include every conflict pair, not just a count. No measured latency requirement exists. Deterministic output, maintainability and correctness are the priorities; avoid adding dependencies without a concrete reason. Consider both sparse and dense inputs and the size of the result.
