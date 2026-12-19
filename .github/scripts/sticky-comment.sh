#!/usr/bin/env bash
# Posts $1 on the pull request PR_NUMBER, or edits the comment this workflow
# posted there before, so each pull request has one preview comment.
# Needs GH_TOKEN, GITHUB_REPOSITORY and PR_NUMBER. Only comments by the
# Actions bot count, so nobody else's comment gets overwritten.
set -euo pipefail

body=$1
marker=$(head -n 1 <<<"$body")

id=$(gh api --paginate "repos/$GITHUB_REPOSITORY/issues/$PR_NUMBER/comments" \
	--jq ".[] | select(.user.login == \"github-actions[bot]\" and (.body | startswith(\"$marker\"))) | .id" |
	head -n 1)

if [ -n "$id" ]; then
	gh api --method PATCH "repos/$GITHUB_REPOSITORY/issues/comments/$id" -f body="$body" >/dev/null
else
	gh api --method POST "repos/$GITHUB_REPOSITORY/issues/$PR_NUMBER/comments" -f body="$body" >/dev/null
fi
