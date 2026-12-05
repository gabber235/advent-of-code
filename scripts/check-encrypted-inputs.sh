#!/usr/bin/env bash
# Fails when a tracked puzzle input or answer file would be committed in plain text: every
# tracked file named like an input (input.txt, input_2.txt, input2.txt) or an answer file
# (answer_part1.txt) must be covered by the git-crypt filter in .gitattributes, and its staged
# blob must be encrypted. Works locked or unlocked, and prints only file names, never contents.
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"

# Inputs that are allowed to stay plain: the empty template a new 2023 day copies, and the
# synthetic inputs of the 2026 trace fixtures (made up for the tests, not puzzle inputs).
plain='^(2023/advent-puzzles/example_day/input\.txt|2026/src/test/fixtures/.*)$'

# Every git-crypt file starts with this header.
header=$(printf '\0GITCRYPT\0' | od -An -tx1 | tr -d ' \n')

failed=0
checked=0
while IFS= read -r -d '' file; do
  [[ $file =~ $plain ]] && continue
  checked=$((checked + 1))
  filter=$(git check-attr filter -- "$file" | sed 's/.*: filter: //')
  if [ "$filter" != git-crypt ]; then
    echo "not covered by the git-crypt filter in .gitattributes: $file" >&2
    failed=1
    continue
  fi
  if [ "$(git cat-file blob ":$file" | head -c 10 | od -An -tx1 | tr -d ' \n')" != "$header" ]; then
    echo "staged in plain text (re-add it with git-crypt set up): $file" >&2
    failed=1
  fi
done < <(git ls-files -z | grep -zE '(^|/)(input(_?[0-9]+)?|answer_part[0-9]+)\.txt$')

if [ "$failed" -ne 0 ]; then
  exit 1
fi
echo "All $checked tracked puzzle inputs and answer files are encrypted"
