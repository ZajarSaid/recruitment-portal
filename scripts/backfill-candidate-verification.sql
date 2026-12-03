-- Run after all app instances write emailVerifiedAt on activation.
-- Review and resolve inconsistent token pairs before enabling enforcement.
SELECT COUNT(*) AS inconsistent_candidates
FROM `User`
WHERE `role` = 'CANDIDATE' AND `deletedAt` IS NULL AND `emailVerifiedAt` IS NULL
  AND ((`activationTokenHash` IS NULL) <> (`activationExpiresAt` IS NULL));

UPDATE `User`
SET `emailVerifiedAt` = UTC_TIMESTAMP(3)
WHERE `role` = 'CANDIDATE' AND `deletedAt` IS NULL AND `emailVerifiedAt` IS NULL
  AND `activationTokenHash` IS NULL AND `activationExpiresAt` IS NULL;

SELECT COUNT(*) AS remaining_legacy_candidates
FROM `User`
WHERE `role` = 'CANDIDATE' AND `deletedAt` IS NULL AND `emailVerifiedAt` IS NULL
  AND `activationTokenHash` IS NULL AND `activationExpiresAt` IS NULL;
