#!/usr/bin/env bash
set -euo pipefail
export LC_ALL=C
export GIT_NO_REPLACE_OBJECTS=1

strict=${TABLER_VUE_STRICT-0}
terms_file=${TABLER_VUE_TERMS_FILE-}
scratch=''
trap 'if [[ -n "$scratch" ]]; then rm -rf -- "$scratch"; fi' EXIT

# One tokenizer serves list preparation and every content/path/message check.
write_matcher() {
  cat > "$scratch/matcher.pl" <<'PERL'
use strict;
use warnings;
use feature 'fc';
use Encode qw(decode encode FB_DEFAULT);
use Unicode::Normalize qw(NFKD NFC);

sub read_bytes {
  my ($path) = @_;
  open my $in, '<:raw', $path or die;
  local $/;
  my $bytes = <$in>;
  close $in or die;
  return $bytes // '';
}
sub text {
  my ($bytes) = @_;
  $bytes =~ s/\x00//g;
  # Raw Latin-1 is not transcoded: invalid UTF-8 becomes a replacement separator.
  return decode('UTF-8', $bytes, FB_DEFAULT);
}
sub tokens {
  my ($value) = @_;
  $value = NFKD($value);
  $value =~ s/\p{M}//g;
  $value =~ s/\p{Default_Ignorable_Code_Point}//g;
  $value = NFC($value);
  $value =~ s/(\p{Lu})(\p{Lu}\p{Ll})/$1 $2/g;
  $value =~ s/(\p{Ll})(\p{Lu})/$1 $2/g;
  $value =~ s/(\p{L})(\p{N})/$1 $2/g;
  $value =~ s/(\p{N})(\p{L})/$1 $2/g;
  return grep { length } split /[^\p{L}\p{N}]+/, fc($value);
}
my $status = eval {
  my ($mode, $list, $input) = @ARGV;
  if ($mode eq 'prepare') {
    my $value = text(read_bytes($list));
    $value =~ s/^\x{FEFF}//;
    my ($usable, $skipped) = (0, 0);
    for my $line (split /\n/, $value) {
      $line =~ s/^\s+|\s+$//g;
      next if $line eq '' || $line =~ /^#/;
      my @tokens = tokens($line);
      if (!@tokens) { $skipped++; next; }
      print encode('UTF-8', join('', @tokens)), "\t", scalar(@tokens), "\n" or die;
      $usable++;
    }
    if ($skipped && $input eq '1') {
      print STDERR "term-check: the term list holds an entry this check cannot match\n";
      return 2;
    }
    print STDERR "term-check: skipped unusable entry count $skipped\n" if $skipped;
    if (!$usable && $input eq '1') {
      print STDERR "term-check: the term list has no usable entries\n";
      return 2;
    }
    return 0;
  }
  die unless $mode eq 'filelist' || $mode eq 'records' || $mode eq 'batch' || $mode eq 'messages';
  my (%keys, $largest);
  $largest = 0;
  for my $line (split /\n/, text(read_bytes($list))) {
    my ($key, $count) = split /\t/, $line;
    die unless defined $count && $count =~ /^[1-9][0-9]*$/;
    $keys{$key} = 1;
    $largest = $count if $count > $largest;
  }
  my $cap = 2 * $largest;
  $cap = 8 if $cap > 8;
  $cap = $largest if $cap < $largest;
  my ($index, $hit) = (0, 0);
  my $check = sub {
    $index++;
    for my $bytes (@_) {
      my $value = text($bytes);
      # Random base64 in lockfile integrity values otherwise tokenizes into short list entries.
      $value =~ s{(?<![\p{L}\p{N}-])(?:sha256-[A-Za-z0-9+/]{43}=|sha384-[A-Za-z0-9+/]{64}|sha512-[A-Za-z0-9+/]{86}==)(?![A-Za-z0-9+/=])}{ }g;
      my @tokens = tokens($value);
      for my $start (0 .. $#tokens) {
        my $key = '';
        for (my $offset = 0; $offset < $cap && $start + $offset < @tokens; $offset++) {
          $key .= $tokens[$start + $offset];
          if (exists $keys{$key}) {
            print "$index\n" or die;
            $hit = 1;
            return;
          }
        }
      }
    }
  };
  if ($mode eq 'filelist') {
    $check->(read_bytes($_)) for split /\x00/, read_bytes($input);
  } elsif ($mode eq 'records') {
    my @records = split /\x00/, read_bytes($input), -1;
    pop @records if @records && $records[-1] eq '';
    $check->($_) for @records;
  } else {
    binmode STDIN, ':raw' or die;
    while (defined(my $header = <STDIN>)) {
      die unless $header =~ /^[0-9a-f]+ (blob|tree|commit|tag) ([0-9]+)\n$/;
      my $size = $2;
      my $bytes = '';
      while (length($bytes) < $size) {
        my $read = read(STDIN, my $part, $size - length($bytes));
        die unless defined($read) && $read > 0;
        $bytes .= $part;
      }
      my $end;
      die unless read(STDIN, $end, 1) == 1 && $end eq "\n";
      if ($mode eq 'messages') {
        die unless $header =~ / commit / && $bytes =~ s/\A.*?\n\n//s;
      }
      # Preserve NUL-joined spellings and also inspect message fragments without
      # incrementing the commit index for an embedded NUL.
      if ($mode eq 'messages') { $check->($bytes, split /\x00/, $bytes); }
      else { $check->($bytes); }
    }
    die if !eof(STDIN);
  }
  return $hit ? 0 : 1;
};
if ($@ || !defined $status) {
  print STDERR "term-check: matcher failed\n";
  exit 2;
}
exit $status;
PERL
}

prepare_terms() {
  if [[ ! -r "$terms_file" || ! -s "$terms_file" ]]; then
    if [[ "$strict" == 1 ]]; then
      printf '%s\n' 'term-check: a readable non-empty term list is required'
      return 2
    fi
    printf '%s\n' 'term-check: skip (no readable non-empty term list)'
    : > "$scratch/terms" || return 2
    return 0
  fi
  /usr/bin/perl "$scratch/matcher.pl" prepare "$terms_file" "$strict" > "$scratch/terms" 2> "$scratch/diagnostic" || { cat "$scratch/diagnostic"; return 2; }
  cat "$scratch/diagnostic" || return 2
}

# Matcher statuses use grep semantics; translate only errors at this boundary.
match_inputs() {
  local result=0
  /usr/bin/perl "$scratch/matcher.pl" "$@" > "$scratch/hits" || result=$?
  [[ "$result" == 0 || "$result" == 1 ]] || return 2
}

check_terms() {
  local entry metadata file index sha patch
  local found=0 path_hits=0 range_path_hits=0
  local -a paths=() blobs=() private_paths=() commits=() pipe_status=()
  : > "$scratch/paths" || return 2
  : > "$scratch/shas" || return 2
  git ls-tree -r -t -z HEAD > "$scratch/tree" || return 2
  while IFS= read -r -d '' entry; do
    metadata=${entry%%$'\t'*}
    file=${entry#*$'\t'}
    paths+=("$file")
    printf '%s\0' "$file" >> "$scratch/paths" || return 2
    if [[ "$metadata" == *' blob '* ]]; then
      blobs+=("${#paths[@]}")
      printf '%s\n' "${metadata##* }" >> "$scratch/shas" || return 2
    fi
  done < "$scratch/tree"
  match_inputs records "$scratch/terms" "$scratch/paths" || return 2
  while IFS= read -r index; do
    private_paths[index]=1
    path_hits=$((path_hits + 1))
    found=1
  done < "$scratch/hits"
  # pipefail preserves producer errors even when the matcher has already found a hit.
  if git cat-file --batch < "$scratch/shas" | /usr/bin/perl "$scratch/matcher.pl" batch "$scratch/terms" > "$scratch/hits"; then
    :
  else
    pipe_status=("${PIPESTATUS[@]}")
    [[ "${pipe_status[0]}" == 0 && "${pipe_status[1]}" == 1 ]] || return 2
  fi
  while IFS= read -r index; do
    index=${blobs[index-1]}
    if [[ "${private_paths[index]-0}" == 0 ]]; then printf '%s\n' "${paths[index-1]}"; fi
    found=1
  done < "$scratch/hits"
  if [[ "$path_hits" != 0 ]]; then printf 'term-check: private path count %s\n' "$path_hits"; fi
  if git rev-parse --verify --quiet refs/remotes/origin/main >/dev/null; then
    git rev-list refs/remotes/origin/main..HEAD > "$scratch/commits" || return 2
    while IFS= read -r sha; do commits+=("$sha"); done < "$scratch/commits"
    # Author/committer names and emails intentionally carry the owner's public identity.
    # Local branch names are not checked: a land pushes main only.
    if git cat-file --batch < "$scratch/commits" | /usr/bin/perl "$scratch/matcher.pl" messages "$scratch/terms" > "$scratch/hits"; then
      :
    else
      pipe_status=("${PIPESTATUS[@]}")
      [[ "${pipe_status[0]}" == 0 && "${pipe_status[1]}" == 1 ]] || return 2
    fi
    while IFS= read -r index; do
      printf 'commit message %s\n' "${commits[index-1]}"
      found=1
    done < "$scratch/hits"
    git log --ignore-submodules=none --encoding=UTF-8 --root -z --name-only --no-renames --diff-merges=separate --format= refs/remotes/origin/main..HEAD > "$scratch/range-paths" || return 2
    : > "$scratch/paths" || return 2
    while IFS= read -r -d '' file; do
      [[ -n "$file" ]] || continue
      printf '%s\0' "$file" >> "$scratch/paths" || return 2
    done < "$scratch/range-paths"
    git rev-list --objects refs/remotes/origin/main..HEAD > "$scratch/range-objects" || return 2
    while IFS= read -r entry; do
      [[ "$entry" == *' '* ]] || continue
      file=${entry#* }
      [[ -n "$file" ]] || continue
      printf '%s\0' "$file" >> "$scratch/paths" || return 2
    done < "$scratch/range-objects"
    /usr/bin/perl -0 -ne 'print unless $seen{$_}++' "$scratch/paths" > "$scratch/range-unique" || return 2
    match_inputs records "$scratch/terms" "$scratch/range-unique" || return 2
    while IFS= read -r index; do
      range_path_hits=$((range_path_hits + 1))
    done < "$scratch/hits"
    if [[ "$range_path_hits" != 0 ]]; then
      printf 'term-check: commit range holds a private path name (count %s)\n' "$range_path_hits"
      found=1
    fi
    git -c core.quotePath=false log --ignore-submodules=none --encoding=UTF-8 --root -p --text --no-textconv --no-ext-diff --no-color --no-renames --diff-merges=separate --format= refs/remotes/origin/main..HEAD -- . > "$scratch/patch" || return 2
    # Split byte-for-byte by file and keep only added hunk lines. BSD text tools
    # discard NUL bytes, and an added payload may itself begin with ++.
    /usr/bin/perl -e '
      my $prefix = shift;
      my ($out, $count, $hunk);
      while (<STDIN>) {
        if (/^diff --git /) {
          close $out or die if defined $out;
          open $out, ">:raw", $prefix . ++$count or die;
          $hunk = 0;
        }
        if (/^@@/) { $hunk = 1; next; }
        if (defined($out) && $hunk && s/^\+//) { print {$out} $_ or die; }
      }
      close $out or die if defined $out;
    ' "$scratch/part-" < "$scratch/patch" || return 2
    : > "$scratch/parts" || return 2
    for patch in "$scratch"/part-*; do
      [[ -f "$patch" ]] || continue
      printf '%s\0' "$patch" >> "$scratch/parts" || return 2
    done
    match_inputs filelist "$scratch/terms" "$scratch/parts" || return 2
    if [[ -s "$scratch/hits" ]]; then
      printf '%s\n' 'term-check: commit range contains a forbidden addition'
      found=1
    fi
  elif [[ "$strict" == 1 ]]; then
    printf '%s\n' 'term-check: missing origin/main'
    return 2
  else
    printf '%s\n' 'term-check: no origin/main, the commit range was not checked'
  fi
  return "$found"
}

run() {
  case "$strict" in
    0|1) ;;
    *) printf '%s\n' 'term-check: TABLER_VUE_STRICT must be 0 or 1'; return 2 ;;
  esac
  # Resolve relative list paths before moving to the caller's repository root.
  if [[ -n "$terms_file" && "$terms_file" != /* ]]; then terms_file="$PWD/$terms_file"; fi
  local repo grafts shallow
  repo=$(git rev-parse --show-toplevel 2>/dev/null) || return 2
  CDPATH='' cd -- "$repo" || return 2
  grafts=$(git rev-parse --git-path info/grafts) || return 2
  shallow=$(git rev-parse --is-shallow-repository) || return 2
  if [[ -e "$grafts" || "$shallow" == true ]]; then
    printf '%s\n' 'term-check: grafts or a shallow clone cut the history short'
    return 2
  fi
  scratch=$(mktemp -d) || return 2
  write_matcher || return 2
  prepare_terms || return 2
  check_terms
}
result=0
run 2>/dev/null || result=$?
if [[ "$result" == 2 ]]; then printf '%s\n' 'term-check: check failed'; fi
exit "$result"
