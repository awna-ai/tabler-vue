#!/usr/bin/env bash
set -euo pipefail
export LC_ALL=C
unset GIT_DIR GIT_WORK_TREE GIT_INDEX_FILE GIT_OBJECT_DIRECTORY GIT_ALTERNATE_OBJECT_DIRECTORIES
export GIT_CONFIG_NOSYSTEM=1 GIT_CONFIG_GLOBAL=/dev/null
script_dir=$(CDPATH='' cd -P -- "$(dirname -- "$0")" && pwd -P)
checker=${TERM_CHECK_SCRIPT:-$script_dir/term-check.sh}
scratch=$(mktemp -d)
trap 'rm -rf -- "$scratch"' EXIT
printf '%s\n' 'Acme Corp' zedterm QuuxWidget > "$scratch/terms"
printf '%s\n' acme_corp acme-corp acme.corp acmecorp acme+corp acme:corp quux_widget quuxwidget zedterm zed_term > "$scratch/spellings"
passed=0 failed=0

new_repo() {
  repo="$scratch/repo"
  rm -rf -- "$repo"
  mkdir -p "$repo"
  cd -- "$repo"
  git init -q
  git config user.name Tester
  git config user.email tester@example.invalid
  git config core.hooksPath /dev/null
  printf '%s\n' clean > control
  printf '%s\n' clean > AGENTS.md
  git add .
  git -c commit.gpgsign=false commit -qm initial
  git update-ref refs/remotes/origin/main HEAD
}
commit() { git add .; git -c commit.gpgsign=false commit -qm update; }
check() {
  local expected=$1 code=0 strict=${2:-1} list=${3:-$scratch/terms} diagnostic=${4-}
  TABLER_VUE_STRICT="$strict" TABLER_VUE_TERMS_FILE="$list" bash "$checker" > "$scratch/output" 2>&1 || code=$?
  # Check every run, including failing runs. Never replay the captured output.
  if grep -i -F -f "$scratch/terms" -f "$scratch/spellings" "$scratch/output" >/dev/null; then
    printf 'FAIL case %s: output exposed a forbidden entry\n' "$((passed + failed + 1))"
    failed=$((failed + 1))
  elif [[ "$code" != "$expected" ]]; then
    printf 'FAIL case %s: expected exit %s, received %s\n' "$((passed + failed + 1))" "$expected" "$code"
    failed=$((failed + 1))
  elif [[ -n "$diagnostic" ]] && ! grep -Fx -- "$diagnostic" "$scratch/output" >/dev/null; then
    printf 'FAIL case %s: missing expected diagnostic\n' "$((passed + failed + 1))"
    failed=$((failed + 1))
  else
    passed=$((passed + 1))
  fi
}
for variant in acme_corp acme-corp ACME_CORP acme.corp acmecorp Acme+Corp acme:corp zedterm quux_widget; do
  new_repo
  printf '%s\n' "$variant" > payload
  commit
  check 1
done
new_repo
touch QuuxWidget
commit
check 1
new_repo
check 0
new_repo
printf '%s\n' planning 'file editor' > payload
commit
check 0
new_repo
printf 'zedterm\0Acme Corp\n' > payload
commit
check 1
new_repo
printf '%s\n' zedterm > payload
commit
printf '%s\n' clean > payload
commit
check 1
new_repo
git -c commit.gpgsign=false commit --allow-empty -qm zedterm
check 1
new_repo
printf '%s\n' zedterm > payload
commit
git update-ref refs/remotes/origin/main HEAD
git rm --cached -q payload
check 1
new_repo
ln -s control zedterm
commit
check 1
new_repo
ln -s zedterm shortcut
commit
check 1
new_repo
ln -s AGENTS.md zedterm
commit
check 1
new_repo
mkdir nested
ln -s ../AGENTS.md nested/zedterm
commit
check 1
new_repo
mkdir .ai
printf '%s\n' clean > .ai/guide
ln -s .ai zedterm
commit
check 1
new_repo
ln -s AGENTS.md first
ln -s AGENTS.md second
commit
check 0
# Token boundaries must remain intact; hard wraps join consecutive tokens.
new_repo
printf '%s\n' prezedterm zedterms Acme Corporation QuuxWidgetry > payload
commit
check 0
new_repo
printf '%s\n' Acme Corp > payload
commit
check 1
new_repo
printf '%s\n' 'prefix Acme Corp suffix' > payload
commit
check 1
new_repo
printf '%s\n' 'prefix acmecorp suffix' > payload
commit
check 1
new_repo
printf '%s\n' 'Acme Other Corp' > payload
commit
check 0
new_repo
git update-ref -d refs/remotes/origin/main
check 2
# NUL bytes anywhere in a blob must not hide a term.
new_repo
{ printf '%s\n' zedterm; printf '%070000d' 0; printf '\0'; } > payload
commit
check 1
# Added payload lines beginning with ++ are not diff file headers.
new_repo
printf '%s\n' '++ zedterm' > payload
commit
printf '%s\n' clean > payload
commit
check 1
# A binary diff must not hide another file's removed textual addition.
new_repo
{ printf '%070000d' 0; printf '\0'; } > binary
printf '%s\n' zedterm > payload
commit
printf '%s\n' clean > payload
commit
check 1
new_repo
check 2 invalid

# Camel case, case folding and separators use the same token runs in paths and text.
for variant in zedTerm ZedTerm ZEDterm zedTermClient zed_term; do
  new_repo
  printf '%s\n' "$variant" > payload
  commit
  check 1
  new_repo
  touch "$variant"
  commit
  check 1
done
new_repo
printf 'z\0e\0d\0t\0e\0r\0m\0\n\0' > payload
commit
check 1
new_repo
# head closes the pipe early; tr may receive SIGPIPE after producing the fixture.
LC_ALL=C tr -d 'A-Za-z' < /dev/urandom | head -c 4096 > payload || [[ $(wc -c < payload) -eq 4096 ]]
commit
check 0
new_repo
printf 'zed\342\200\213term\n' > payload
commit
check 1
new_repo
cp "$scratch/terms" "$scratch/original-terms"
printf 'Zo\303\253\n' > "$scratch/terms"
printf 'Zoe\314\210\n' > payload
commit
check 1
mv "$scratch/original-terms" "$scratch/terms"
for color in never always; do
  new_repo
  git config color.ui "$color"
  printf '%s\n' 'payload -diff' > .gitattributes
  printf '%s\n' zedterm > payload
  commit
  printf '%s\n' clean > payload
  commit
  check 1
done
new_repo
base=$(git rev-parse HEAD)
git checkout -qb side
printf '%s\n' side > side
commit
git checkout -qb main-side "$base"
printf '%s\n' main > main
commit
git merge --no-commit --no-ff side >/dev/null 2>&1
printf '%s\n' zedterm > payload
commit
printf '%s\n' clean > payload
commit
check 1
new_repo
printf '%s\n' clean > zedterm.txt
commit
git mv zedterm.txt renamed
commit
check 1
new_repo
sha=$(git rev-parse HEAD)
git update-index --add --cacheinfo "160000,$sha,zedterm"
git -c commit.gpgsign=false commit -qm update
check 1
new_repo
printf '%s\n' zedterm > payload
commit
printf '%s\n' clean > payload
commit
git branch origin/main
check 1
new_repo
cd "$scratch"
check 2
new_repo
cp "$scratch/terms" "$scratch/original-terms"
printf '%s\n' '+!+' > "$scratch/terms"
check 2
if grep -F '+!+' "$scratch/output" >/dev/null; then
  printf '%s\n' 'FAIL unusable entry was exposed'
  failed=$((failed + 1))
fi
mv "$scratch/original-terms" "$scratch/terms"
new_repo
check 2 1 "$scratch/missing"

# Every path is checked, including guides and formerly excluded files.
new_repo
printf '%s\n' zedterm > AGENTS.md
commit
check 1
new_repo
mkdir .ai
printf '%s\n' zedterm > .ai/guide
commit
check 1
new_repo
mkdir -p plans/pending
printf '%s\n' zedterm > plans/pending/plan.md
commit
check 1
new_repo
mkdir .ai
printf '%s\n' GUIDE.md > .ai/pre-move-exclude
printf '%s\n' zedterm > GUIDE.md
commit
check 1
new_repo
printf '%s\n' zedterm > AGENTS.md
commit
printf '%s\n' clean > AGENTS.md
commit
check 1 1 "$scratch/terms" 'term-check: commit range contains a forbidden addition'
new_repo
mkdir .ai
printf '%s\n' zedterm > .ai/guide
commit
printf '%s\n' clean > .ai/guide
commit
check 1 1 "$scratch/terms" 'term-check: commit range contains a forbidden addition'
new_repo
mkdir -p plans/pending
printf '%s\n' zedterm > plans/pending/plan.md
commit
printf '%s\n' clean > plans/pending/plan.md
commit
check 1 1 "$scratch/terms" 'term-check: commit range contains a forbidden addition'
for file in .ai/zedterm plans/zedterm zedterm.md; do
  new_repo
  mkdir -p .ai plans
  printf '%s\n' clean > "$file"
  commit
  git rm -q -- "$file"
  commit
  check 1 1 "$scratch/terms" 'term-check: commit range holds a private path name (count 1)'
done
# Accents and default-ignorable characters fold in both terms and inputs.
for variant in $'Zo\303\253' $'Zoe\314\210' $'Zoe\342\200\213\314\210'; do
  new_repo
  printf '%s\n' Zoe > "$scratch/accent-terms"
  printf '%s\n' "$variant" > payload
  commit
  check 1 1 "$scratch/accent-terms"
done
for variant in $'zed\357\270\217term' $'zed\315\217term' $'zedterm\357\270\217'; do
  new_repo
  printf '%s\n' "$variant" > payload
  commit
  check 1
done
new_repo
printf 'Zo\303\253\n' > "$scratch/accent-terms"
printf '%s\n' Zoe > payload
commit
check 1 1 "$scratch/accent-terms"
new_repo
printf '%s\n' 'alpha beta gamma delta epsilon zeta eta theta iota' > "$scratch/long-terms"
cp "$scratch/long-terms" payload
commit
check 1 1 "$scratch/long-terms"
new_repo
empty=$(git mktree < /dev/null)
tree=$(printf '040000 tree %s\tzedterm\n' "$empty" | git mktree)
sha=$(printf '%s\n' clean | git commit-tree "$tree" -p HEAD)
git update-ref HEAD "$sha"
check 1
new_repo
git -c commit.gpgsign=false commit --allow-empty -qm zedterm
bad=$(git rev-parse HEAD)
git -c commit.gpgsign=false commit --allow-empty -qm clean
clean=$(git rev-parse HEAD)
git replace "$bad" "$clean"
check 1
new_repo
git config log.showRoot false
# An unrelated root commit is reachable only from HEAD, not origin/main.
blob=$(printf '%s\n' zedterm | git hash-object -w --stdin)
tree=$(printf '100644 blob %s\tpayload\n' "$blob" | git mktree)
root=$(printf '%s\n' clean | git commit-tree "$tree")
clean_tree=$(git rev-parse 'HEAD^{tree}')
sha=$(printf '%s\n' clean | git commit-tree "$clean_tree" -p "$root")
git update-ref HEAD "$sha"
check 1
# Raw commit messages survive NUL bytes and ordinary output-encoding settings.
new_repo
tree=$(git rev-parse 'HEAD^{tree}')
parent=$(git rev-parse HEAD)
sha=$({
  printf 'tree %s\nparent %s\n' "$tree" "$parent"
  printf 'author Tester <tester@example.invalid> 1700000000 +0000\n'
  printf 'committer Tester <tester@example.invalid> 1700000000 +0000\n\n'
  printf 'clean subject\0zedterm\n'
} | git hash-object -t commit --literally -w --stdin)
git update-ref HEAD "$sha"
check 1
new_repo
git config i18n.logOutputEncoding UTF-16
git -c commit.gpgsign=false commit --allow-empty -qm zedterm
check 1
# Removed gitlinks and empty subtrees still contribute range path names.
new_repo
git config diff.ignoreSubmodules all
sha=$(git rev-parse HEAD)
git update-index --add --cacheinfo "160000,$sha,zedterm"
git -c commit.gpgsign=false commit -qm update
git update-index --force-remove zedterm
git -c commit.gpgsign=false commit -qm update
check 1
new_repo
empty=$(git mktree < /dev/null)
tree=$(printf '040000 tree %s\tzedterm\n' "$empty" | git mktree)
sha=$(printf '%s\n' clean | git commit-tree "$tree" -p HEAD)
clean_tree=$(git rev-parse 'HEAD^{tree}')
sha=$(printf '%s\n' clean | git commit-tree "$clean_tree" -p "$sha")
git update-ref HEAD "$sha"
check 1
# History truncation fails closed with a stable diagnostic.
new_repo
mkdir -p .git/info
: > .git/info/grafts
check 2 1 "$scratch/terms" 'term-check: grafts or a shallow clone cut the history short'
new_repo
git rev-parse HEAD > .git/shallow
check 2 1 "$scratch/terms" 'term-check: grafts or a shallow clone cut the history short'

# Exact SRI values contain random base64, not meaningful term runs.
printf '%s\n' zqx >> "$scratch/terms"
for spec in 'sha256 43 =' 'sha384 64 none' 'sha512 86 =='; do
  read -r algorithm length padding <<< "$spec"
  [[ "$padding" != none ]] || padding=''
  filler=$(printf '%*s' "$((length - 9))" '' | tr ' ' A)
  hash="$algorithm-${filler}AbZqxCdEf$padding"
  new_repo
  printf 'integrity: %s\n' "$hash" > payload
  commit
  check 0
  # Path records use the same closure (avoid slash-bearing base64 in this fixture).
  new_repo
  touch "$hash"
  commit
  check 0
  new_repo
  git -c commit.gpgsign=false commit --allow-empty -qm "$hash"
  check 0
  new_repo
  git -c commit.gpgsign=false commit --allow-empty -qm "$hash zqx"
  check 1
done
for spec in 'sha512 86 ==A' 'sha384 64 A' 'sha256 43 =='; do
  read -r algorithm length suffix <<< "$spec"
  filler=$(printf '%*s' "$((length - 9))" '' | tr ' ' A)
  new_repo
  printf 'integrity: %s-%sAbZqxCdEf%s\n' "$algorithm" "$filler" "$suffix" > payload
  commit
  check 1
done
clean_hash="sha512-$(printf '%086d' 0)=="
# No separator after padding invalidates the SRI boundary, so the term remains a hit.
for value in "$clean_hash zqx" "${clean_hash}zqx"; do
  new_repo
  printf 'integrity: %s\n' "$value" > payload
  commit
  check 1
done
# Wrong lengths, prefixes and trailing base64 must never be partly skipped.
for length in 85 87; do
  filler=$(printf '%*s' "$((length - 9))" '' | tr ' ' A)
  new_repo
  printf 'integrity: sha512-%sAbZqxCdEf==\n' "$filler" > payload
  commit
  check 1
done
for prefix in x 1 -; do
  new_repo
  printf '%s%s\n' "$prefix" "$hash" > payload
  commit
  check 1
done

new_repo
for ((i=0; i<1000; i++)); do printf '%s\n' clean > "file-$i"; done
commit
started=$(/usr/bin/perl -MTime::HiRes=time -e 'printf "%.6f", time')
check 0
elapsed=$(/usr/bin/perl -MTime::HiRes=time -e 'printf "%.3f", time - $ARGV[0]' "$started")
printf '1000-file check: %s seconds (measured)\n' "$elapsed"
if /usr/bin/perl -e 'exit($ARGV[0] > 60 ? 0 : 1)' "$elapsed"; then
  printf '%s\n' 'FAIL 1000-file check exceeded 60 seconds'
  failed=$((failed + 1))
else
  passed=$((passed + 1))
fi

printf 'term-check self-test: %s passed, %s failed (%s cases)\n' "$passed" "$failed" "$((passed + failed))"
[[ "$failed" == 0 ]]
