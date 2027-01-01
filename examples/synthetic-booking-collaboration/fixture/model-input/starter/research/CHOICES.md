# Offline algorithm source notes (authored for this synthetic task)

These generic algorithm summaries are available without access to the Internet. They are not benchmarks and do not prescribe an implementation.

- Pairwise enumeration examines unordered pairs. Its comparison cost is quadratic before filtering, and it can be straightforward to reason about. Room partitioning can reduce unrelated comparisons.
- Sorting by time and maintaining an active set is a family of sweep algorithms. Preprocessing and expiration add complexity. Dense results can still require quadratic output. Correctness depends on boundary handling and not discarding entries too soon.
- Sorting and checking only consecutive elements minimizes comparisons but assumes that the information from nonconsecutive intervals is unnecessary. That assumption depends on what the report promises to enumerate.

Compare plausible approaches against the supplied workload, result contract and local tests. No external source or dependency is required to read these notes.
