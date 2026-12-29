# TruckPulse in a browser

[Create a Codespace on main](https://codespaces.new/shubhamsharmass0001/TruckPulse?ref=main) using the account that owns the private model. Check your GitHub allowance before creating it. Select the TruckPulse dev container and approve **Contents read** for **shubhamsharmass0001/TruckPulse-Model**. That repository contains the private TP3 runtime release. There is no need to upload your Mac credentials, raw training data or backups.

1. After the container starts, `scripts/codespaces` installs the verified TP3 payload and starts six services with Docker Compose. Allow time for the first build. Follow progress in the creation log. To retry from the repository root run `scripts/codespaces`.
2. Look for the fleet check and **PASS** with TP3 and the historical prediction count. In **Ports** keep **5173** private and open it in the browser. This trusted demo has no operator authentication.
3. In **Prediction Lab** verify **Historical · trained** and run a Scania record. The depot gets a new simulated fleet. Training checkpoints, personal files and the Mac's previous incident history stay separate.
4. Commit and push code changes before deleting the Codespace. Stop it from [Your codespaces](https://github.com/codespaces) between sessions. Stopped workspaces can still use storage and may be removed under the account's retention policy.

## Startup checks

The [dev container](../.devcontainer/devcontainer.json) uses Docker in Docker, the GitHub CLI and Python. GitHub supplies the Codespace token. The launcher downloads the private release asset and checks the pinned SHA-256 in [cloud_model.py](../scripts/cloud_model.py) **before** signing the payload with the new local token. The ML service verifies the signature and all offline predictions as usual. On restart the launcher validates and reuses the cached model. Keep the workspace's generated .env paired with its volumes and model. Run on trusted code only.

- **404 or permission denied** — confirm access to the [private TP3 release](https://github.com/shubhamsharmass0001/TruckPulse-Model/releases/tag/tp3). Create a fresh Codespace with the requested read permission. Existing Codespaces may lack it. Do not make the release or port public.
- **Signature or checksum error** — preserve the current files and start a fresh Codespace. Never sign arbitrary joblib files. The release contains only the active ensemble and historical replay payload. The other fitted comparison models are in the private backup.
- **Build or service failure** — check `docker compose ps` and `docker compose logs --tail=50`, then rerun `scripts/codespaces`. Run `python3 scripts/cloud_model.py verify` to test the trained HTTP service again. If the ML service was started before the model existed, restart it with `docker compose restart ml`.
- **Public demo** — contributors without private access can still use `scripts/up` with a fresh checkout for labelled fixtures or [train their own artifact](ML.md). The cloud launcher fails explicitly if it cannot load TP3.

## Recover a local snapshot separately

Use a trusted checkout of this repository and a private machine with several GB free. Download **index.aes** and all **part-NNNN.aes** files together into one directory. Unzip any Drive delivery archives first. Keep the separate 64-hex-character recovery key in a password manager. The key does not belong in the Drive folder, a Codespace, chat or Git.

With Python 3.12 and the `cryptography` package installed, use a new destination outside any checkout. For example, with the parts in ~/Downloads/parts and the key in Documents, run

```sh
python3.12 -m venv ~/tp-recovery
~/tp-recovery/bin/python -m pip install cryptography
~/tp-recovery/bin/python scripts/restore_backup.py ~/Downloads/parts ~/Documents/TruckPulse-recovery-20261229.key ~/TruckPulse-restored
```

The restore program authenticates the encrypted index, size, SHA-256, order and AES-GCM tag of each part before extraction. It refuses an existing destination. Keep the extracted files private. Use only the trusted Git version of the restore program.

- For inference on a fresh, stopped checkout with empty volumes, copy the recovered .env and artifacts directory together before first startup. Avoid mixing unrelated secrets and database volumes.
- For a new PostgreSQL 16 installation, prefer the portable custom-format dump at .local/migrate/pulse.dump. Inspect with `pg_restore -l` and restore to an empty database owned by pulse using `pg_restore --no-owner --exit-on-error -d pulse` followed by the dump path. The .local/pg tree is a cold native database copy for a compatible PostgreSQL 16 host only.
- The .local/tracker/data folder belongs to Traccar 6.6 and its matching .env. Restore only while stopped. The .local/Dataset directory contains the original inputs. See [third-party notices](../THIRD_PARTY_NOTICES.md) for attribution.
