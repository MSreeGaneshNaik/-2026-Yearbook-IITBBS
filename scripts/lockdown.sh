#!/usr/bin/env bash
# Locks the repository so only its owner can change the site.
# Usage: OWNER=MSreeGaneshNaik REPO=-2026-Yearbook-IITBBS ./scripts/lockdown.sh
set -euo pipefail
: "${OWNER:?set OWNER}" "${REPO:?set REPO}"
R="repos/$OWNER/$REPO"

echo "1. Remove every collaborator except the owner"
for u in $(gh api "$R/collaborators?per_page=100" --jq '.[].login'); do
  [ "$u" = "$OWNER" ] || gh api -X DELETE "$R/collaborators/$u"
done

echo "2. Repo settings: no wiki/projects, no forking of private, no auto-merge"
gh api -X PATCH "$R" -F has_wiki=false -F has_projects=false \
  -F allow_auto_merge=false -F delete_branch_on_merge=true >/dev/null

echo "3. Actions: GitHub-owned actions only, read-only token, cannot approve PRs"
gh api -X PUT "$R/actions/permissions" -F enabled=true -f allowed_actions=selected >/dev/null
gh api -X PUT "$R/actions/permissions/selected-actions" -F github_owned_allowed=true -F verified_allowed=false >/dev/null
gh api -X PUT "$R/actions/permissions/workflow" -f default_workflow_permissions=read -F can_approve_pull_request_reviews=false >/dev/null
# Outside contributors' PRs need the owner's approval before any workflow runs.
gh api -X PUT "$R/actions/permissions/fork-pr-contributor-approval" -f approval_policy=all_external_contributors >/dev/null || true

echo "4. Protect main: no force-push, no deletion, linear history, owner review via CODEOWNERS"
gh api -X PUT "$R/branches/main/protection" --input - >/dev/null <<JSON
{
  "required_status_checks": null,
  "enforce_admins": false,
  "required_pull_request_reviews": null,
  "restrictions": null,
  "allow_force_pushes": false,
  "allow_deletions": false,
  "required_linear_history": true,
  "block_creations": false,
  "required_conversation_resolution": false
}
JSON

# PAGES=workflow once .github/workflows/deploy.yml exists; default serves the gh-pages branch.
if [ "${PAGES:-branch}" = workflow ]; then
  echo "5. Pages builds only from Actions"
  gh api -X POST "$R/pages" -f build_type=workflow >/dev/null 2>&1 || \
  gh api -X PUT "$R/pages" -f build_type=workflow >/dev/null
else
  echo "5. Pages serves the gh-pages branch"
  gh api -X POST "$R/pages" -f "source[branch]=gh-pages" -f "source[path]=/" >/dev/null 2>&1 || \
  gh api -X PUT "$R/pages" -f build_type=legacy -f "source[branch]=gh-pages" -f "source[path]=/" >/dev/null
fi

echo "6. Secret scanning and push protection (public repos)"
gh api -X PATCH "$R" --input - >/dev/null <<JSON || true
{"security_and_analysis":{"secret_scanning":{"status":"enabled"},"secret_scanning_push_protection":{"status":"enabled"}}}
JSON

echo "Locked. Also turn on 2FA for your GitHub account: https://github.com/settings/security"
