# Keelflow with Docker

The image `ghcr.io/blecoeur/keelflow` is built from the [Dockerfile](../Dockerfile) in the repository root for `linux/amd64` and `linux/arm64`. It runs as the non-root `node` user (uid 1000).

## Automatic builds

The [Image](../.github/workflows/image.yml) workflow builds and pushes the image automatically, without waiting for a release tag. Images go to **GHCR** (`ghcr.io`), not Docker Hub — by default to `ghcr.io/<repository-owner>/keelflow`, the namespace the workflow `GITHUB_TOKEN` can write to. Set the `IMAGE_NAME` repository variable to publish under a different namespace (e.g. `ghcr.io/my-org/keelflow`).

- on every push to `main` (i.e. after each automated maintenance merge),
- weekly on Sunday 09:00 UTC as a catch-up,
- manually via "Run workflow".

Each automatic build pushes an immutable `sha-<commit>` tag. Release tags (`vX.Y.Z`, handled by [release.yml](../.github/workflows/release.yml)) additionally push the version tag and `latest`. Builds are serialized and idempotent: a commit whose `sha-` tag already exists on GHCR is not rebuilt. The image digest is printed in the workflow run summary, so any build can be pinned exactly:

```bash
docker pull ghcr.io/<repository-owner>/keelflow@sha256:<digest>
```

## Single container

```bash
docker run -d --name keelflow -p 3000:3000 -v ~/.keelflow:/home/node/.keelflow ghcr.io/blecoeur/keelflow:sha-3b32434
```

Or with compose:

1. Copy `.env.example` to `.env` and adjust it.
2. `docker compose up -d`
3. Open http://localhost:3000 and create the owner account.

If you bind-mount a host folder, it must be writable by uid 1000: `chown -R 1000:1000 ~/.keelflow` on Linux.

## Coming from the Flowise image

Keep your volume and environment and change only the image:

```bash
docker run -d --name keelflow -p 3000:3000 -v ~/.flowise:/home/node/.flowise ghcr.io/blecoeur/keelflow:sha-3b32434
```

Keelflow uses `/home/node/.flowise` while `/home/node/.keelflow` is empty. If your compose file sets `DATABASE_PATH`, `SECRETKEY_PATH`, `LOG_PATH` or `BLOB_STORAGE_PATH`, those keep working as before.

## Queue mode

A main instance puts executions on a Redis queue and workers run them. Both use the same image; workers start with the `worker` command.

- [docker-compose-queue-prebuilt.yml](docker-compose-queue-prebuilt.yml) — published image, Redis, one worker
- [docker-compose-queue-source.yml](docker-compose-queue-source.yml) — builds the image from this repository

```bash
docker compose -f docker-compose-queue-prebuilt.yml up -d
```

Main and workers must share the database, the encryption key (`SECRETKEY_PATH` or `FLOWISE_SECRETKEY_OVERWRITE`), storage and `QUEUE_NAME`.

## Useful commands

```bash
docker logs -f keelflow
docker exec keelflow node /app/bin/run user owner@example.com 'New-password-1'   # reset the owner's password
```

All settings are listed in [.env.example](.env.example).
