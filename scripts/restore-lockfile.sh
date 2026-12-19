#!/bin/sh
set -eu
cat pnpm-lock-parts/part-*.b64 | base64 -d | gzip -dc > pnpm-lock.yaml
