# Changelog

All notable changes to this project are documented here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses [Semantic Versioning](https://semver.org/).

## [Unreleased]

## [0.1.1] - 2026-12-01

### Changed

- Clearer npm description and search keywords.

## [0.1.0] - 2026-11-30

### Added

- `commitcheck [<range>]`: checks every non-merge commit in a git range, by default `@{upstream}..HEAD`, and prints each failing commit with its failures.
- `commitcheck --file <path>`: checks one message file for the commit-msg hook, ignoring `#` comment lines and the diff below the scissors line.
- `commitcheck install`: writes a `.git/hooks/commit-msg` hook, refuses to replace a hook it did not write, and prints the line to add when `core.hooksPath` is set.
- Rules from `.commitcheck.json` or the `"commitcheck"` key in package.json: `maxSubject`, `maxLines`, `noTrailers`, `noAttribution` (AI co-author trailers, "Generated with" lines and the robot emoji, on by default), `noEmoji`, `noEmDash` and `bannedPatterns`. Unknown keys and wrong types are errors.
- `--json` output.

[Unreleased]: https://github.com/virling/commitcheck/compare/v0.1.1...HEAD
[0.1.1]: https://github.com/virling/commitcheck/compare/v0.1.0...v0.1.1
[0.1.0]: https://github.com/virling/commitcheck/releases/tag/v0.1.0
