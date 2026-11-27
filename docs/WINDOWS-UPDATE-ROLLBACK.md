# Windows update and rollback

Use a disposable Windows VM or runner for release rehearsals. The Windows installer registers the application for the current user. Close AuraScript before copying its profile or changing installed versions.

## Prepare the rollback

1. Keep the verified current and prior installers in separate directories. Compare each installer with its trusted SHA-256 receipt using `Get-FileHash -Algorithm SHA256 -LiteralPath <installer>`. Two builds can both display version 3.0.0, so record both hashes.
2. Back up the workspace and the AuraScript profile at `%APPDATA%\AuraScriptStudio` while the prior build is closed. Include hidden workspace files and Git metadata where present. Keep the backups outside the installation directory.
3. Reopen the prior build before upgrading and verify that it can open the workspace and read a known saved file. Record its installed executable and `resources\app.asar` hashes.

## Install and verify the update

1. Run the verified current installer and use the per-user installation option. Open Windows Installed Apps and confirm AuraScript appears.
2. Launch AuraScript, open the workspace, and check a saved file, editor navigation, and the workspace settings. Record the installed executable and archive hashes.
3. Keep any work written after the update in a separate copy before starting rollback.

## Rehearse the rollback

1. Close AuraScript and uninstall the current build through Windows Installed Apps. Verify the current installed executable and registration are gone.
2. Keep a separate copy of the updated profile. Restore the profile backup made with the prior build and restore the corresponding workspace backup to a new directory. Use that copy for the rollback rehearsal.
3. Install the verified prior build. Confirm its installed executable and archive match the prior hashes, launch it, and open the restored workspace. Check the saved file and workspace settings again.
4. Record both installer hashes, the installed hashes after each change, registration and uninstall results, and workspace readback. A successful install of the prior build alone does not establish that the workspace was restored.

The Windows CI lifecycle test covers the current installer, registration, installed file matching, launch and uninstall. A rollback report requires the prior-build and restored-workspace checks above.
