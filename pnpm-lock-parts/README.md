# Frozen pnpm lockfile

The original `pnpm-lock.yaml` is preserved as a gzip-compressed, base64-encoded sequence of numbered parts to keep the initial source import within transfer limits. To reconstruct the exact lockfile locally, run:

```sh
bash scripts/restore-lockfile.sh
pnpm install --frozen-lockfile
```

The Vercel project install command performs the same restore before installing dependencies. Do not edit the part files individually; regenerate the archive if the lockfile changes.
