#!/usr/bin/env bash
# Diagnostic-only direct commands. Candidate GitLab YAML is NOT executed.
set -euo pipefail
project=$1
baseline=a66eb13de81ae55c6d36eead0c8e23cd4554ad41
results="$project/.audit-results"
scratch=$(mktemp -d /tmp/ole-agent-build.XXXXXXXX)
trap 'rm -rf -- "$scratch"' EXIT
export HOME="$scratch/home" NPM_CONFIG_USERCONFIG="$scratch/npm-user.conf" NPM_CONFIG_GLOBALCONFIG="$scratch/npm-global.conf"
export NPM_CONFIG_CACHE="$scratch/npm-cache"
export GIT_CONFIG_NOSYSTEM=1 GIT_CONFIG_GLOBAL="$scratch/git-global.conf" GIT_TERMINAL_PROMPT=0
mkdir -p "$HOME" "$results"
: >"$NPM_CONFIG_USERCONFIG"
: >"$NPM_CONFIG_GLOBALCONFIG"
: >"$GIT_CONFIG_GLOBAL"

test "$(node --version)" = v24.22.3 || { echo NODE_VERSION_MISMATCH; exit 1; }
git -C "$project" cat-file -e "$baseline^{commit}"
shopt -s nullglob
patches=("$project"/audit-patches/[0-9][0-9].patch)
if [ "${#patches[@]}" -eq 0 ]; then echo NO_PATCHES; exit 1; fi

# The container is ephemeral. Install the locked npm locally, never globally.
if [ "$(npm --version)" = 11.9.0 ]; then
  npm_cli=$(command -v npm)
else
  if ! npm install --prefix "$scratch/npm" --no-audit --no-fund npm@11.9.0 >"$scratch/npm-setup.log" 2>&1; then
    echo NPM_SETUP_FAILED; exit 1
  fi
  npm_cli="$scratch/npm/node_modules/npm/bin/npm-cli.js"
fi
case "$npm_cli" in *.js) npm_run=(node "$npm_cli");; *) npm_run=("$npm_cli");; esac
test "$("${npm_run[@]}" --version)" = 11.9.0 || { echo NPM_VERSION_MISMATCH; exit 1; }

for patch in "${patches[@]}"; do
  name=$(basename "$patch" .patch)
  work="$scratch/run-$name"
  out="$results/$name.tsv"
  mkdir -p "$work"
  printf 'check\tstatus\tdetail\n' >"$out"
  if ! python3 "$project/scripts/agent-audit-patch-check.py" "$patch" >"$scratch/check.log" 2>&1; then
    printf 'patch_validation\tfail\t1\n' >>"$out"; continue
  fi
  # Independently fetch the fixed commit from the local checkout. This creates
  # usable .git metadata without copying that checkout's Git configuration.
  if ! python3 "$project/scripts/agent-audit-checkout.py" "$project" "$work" "$baseline" >"$scratch/$name-checkout.log" 2>&1; then
    printf 'baseline_checkout\tfail\t1\n' >>"$out"; continue
  fi
  printf 'baseline_checkout\tpass\t0\n' >>"$out"
  # Checkouts are rebuilt from the original tree, including SOURCE and LICENSE.
  if ! (cd "$work" && git apply --check "$patch" && git apply "$patch"); then
    printf 'patch_apply\tfail\t1\n' >>"$out"; continue
  fi
  for file in packages/ui/SOURCE.md packages/ui/src/particles/SOURCE.md packages/ui/LICENSE packages/ui/src/particles/LICENSE; do
    test -f "$work/$file" || { printf 'source_or_license\tfail\t1\n' >>"$out"; exit 1; }
  done
  printf 'candidate_gitlab_yaml_executed\tunknown\t-\n' >>"$out"
  printf 'gitlab_mr_routing\tunknown\t-\n' >>"$out"
  printf 'job_failure_propagation\tunknown\t-\n' >>"$out"

  run() {
    label=$1; shift
    rc=0
    (cd "$work" && "$@") >"$scratch/$name-$label.log" 2>&1 || rc=$?
    if [ "$rc" -eq 0 ]; then status=pass; else status=fail; fi
    printf '%s\t%s\t%s\n' "$label" "$status" "$rc" >>"$out"
    return "$rc"
  }
  if ! run install "${npm_run[@]}" ci --legacy-peer-deps=false --strict-peer-deps --engine-strict; then continue; fi
  run color "${npm_run[@]}" run check:color-tokens || true
  run color_fixtures node --test scripts/vendor/m4-color/check-color-tokens.test.mjs || true
  run source_dependencies "${npm_run[@]}" run check:no-radix || true
  run gallery "${npm_run[@]}" run check:gallery-select || true
  run existing_fixtures node --test scripts/check-no-radix.test.mjs scripts/check-gallery-select.test.mjs || true
  if ! run build "${npm_run[@]}" run build -w @ole/ui; then continue; fi
  if ! test -d "$work/packages/ui/dist"; then
    printf 'dist_directory\tfail\t1\n' >>"$out"; continue
  fi
  (cd "$work/packages/ui/dist" && find . -type f -print0 | sort -z | xargs -0 -r sha256sum) >"$results/$name-artifacts.sha256"
  artifact_count=$(find "$work/packages/ui/dist" -type f \( -name '*.js' -o -name '*.mjs' -o -name '*.cjs' -o -name '*.d.ts' -o -name '*.d.mts' -o -name '*.d.cts' \) | wc -l)
  if [ "$artifact_count" -gt 0 ]; then
    printf 'independent_artifact_count\tpass\t%s\n' "$artifact_count" >>"$out"
  else
    printf 'independent_artifact_count\tfail\t0\n' >>"$out"
  fi
  clean=pass
  run clean_guard node scripts/check-no-radix.mjs --verify-dist || clean=fail

  # Mutations affect only this disposable local build, never uploaded artifacts.
  mv "$work/packages/ui/dist" "$scratch/$name-original-dist"
  mkdir "$work/packages/ui/dist"
  if run empty_guard node scripts/check-no-radix.mjs --verify-dist; then
    printf 'empty_expected_failure\tfail\t0\n' >>"$out"
  elif [ "$clean" = pass ] && grep -Fq 'No JavaScript or declaration artifacts found' "$scratch/$name-empty_guard.log"; then
    printf 'empty_expected_failure\tpass\t1\n' >>"$out"
  else
    printf 'empty_expected_failure\tunknown\t-\n' >>"$out"
  fi
  rmdir "$work/packages/ui/dist"
  mv "$scratch/$name-original-dist" "$work/packages/ui/dist"
  printf 'import "@radix-ui/react-dialog";\n' >"$work/packages/ui/dist/__audit_forbidden__.js"
  if run forbidden_guard node scripts/check-no-radix.mjs --verify-dist; then
    printf 'forbidden_expected_failure\tfail\t0\n' >>"$out"
  elif [ "$clean" = pass ] && grep -Fq '@radix-ui/react-dialog' "$scratch/$name-forbidden_guard.log"; then
    printf 'forbidden_expected_failure\tpass\t1\n' >>"$out"
  else
    printf 'forbidden_expected_failure\tunknown\t-\n' >>"$out"
  fi
  rm -- "$work/packages/ui/dist/__audit_forbidden__.js"
done
printf 'direct_commands_only; actual_candidate_ci_and_routing=unknown; raw_dist_not_uploaded\n'
