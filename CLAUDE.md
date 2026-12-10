# Agent Instructions

- this file is a work in progress: for now, it only covers editing
  content and keeping the BYOS overview in sync with byos-debian

- for anything else (site code, build, tests, other conventions),
  follow the existing code and content, and ask the maintainers
  instead of inventing a convention

## Editing Content

- use simple technical English

- amend text in place instead of adding new text or "Updates"
  sections

## BYOS Overview

- `src/content/kb/byos-overview.md` shares content with
  [m-lab/byos-debian](https://github.com/m-lab/byos-debian), and the
  two must change in lockstep

- a `<!-- keep in sync with ... -->` comment marks text copied in
  byos-debian: when changing that text, update the other side, or
  say that it needs updating

- byos-debian also links to sections of this page by title (e.g.,
  "Registration"): renaming or removing a section breaks those links

- when editing this page, check that it is still in sync with
  byos-debian, even if not asked to

- agents may assume that byos-debian is cloned next to this
  repository (`../byos-debian`): if it is not there, say so instead
  of guessing its content
