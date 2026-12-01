#!/usr/bin/env node
/**
 * Pull latest yt-dlp release into ytdlp-nodejs/bin (deploy / manual).
 * X changes often; stale binaries cause extraction failures.
 */
import { YtDlp } from 'ytdlp-nodejs';
import { spawnSync } from 'node:child_process';

const y = new YtDlp();
try {
  const result = await y.updateYtDlpAsync({
    preferBuiltIn: false,
    verifyChecksum: true,
  });
  const versionResult = spawnSync(result.binaryPath, ['--version'], { encoding: 'utf8' });
  if (versionResult.status !== 0) {
    throw new Error(
      `updated binary failed --version: ${(versionResult.stderr || '').trim() || `exit ${versionResult.status}`}`,
    );
  }

  const version = (versionResult.stdout || '').trim().split(/\r?\n/u)[0];
  const match = version.match(/^(\d{4})\.(\d{2})\.(\d{2})/u);
  if (!match) throw new Error(`unrecognized yt-dlp version: ${version || '(empty)'}`);

  const releaseTime = Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  const maxAgeDays = Number.parseInt(process.env.YTDLP_MAX_AGE_DAYS || '90', 10);
  const ageDays = Math.floor((Date.now() - releaseTime) / 86_400_000);
  if (!Number.isFinite(maxAgeDays) || maxAgeDays < 1) {
    throw new Error(`invalid YTDLP_MAX_AGE_DAYS: ${process.env.YTDLP_MAX_AGE_DAYS}`);
  }
  if (ageDays > maxAgeDays) {
    throw new Error(`downloaded yt-dlp ${version} is ${ageDays} days old (maximum ${maxAgeDays})`);
  }

  console.log(
    `[update-ytdlp] verified ${version} (${ageDays} day${ageDays === 1 ? '' : 's'} old) at ${result.binaryPath}`,
  );
} catch (e) {
  console.error('[update-ytdlp] failed:', e?.message || e);
  process.exit(1);
}
