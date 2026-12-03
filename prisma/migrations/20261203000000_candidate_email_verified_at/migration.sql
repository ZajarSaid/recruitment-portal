ALTER TABLE `User` ADD COLUMN `emailVerifiedAt` DATETIME(3) NULL;

CREATE TABLE `CandidateRateLimit` (
  `key` CHAR(64) NOT NULL,
  `count` INTEGER NOT NULL,
  `expiresAt` DATETIME(3) NOT NULL,
  PRIMARY KEY (`key`),
  INDEX `CandidateRateLimit_expiresAt_idx` (`expiresAt`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
