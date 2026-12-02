ALTER TABLE `User`
  ADD COLUMN `deletedAt` DATETIME(3) NULL,
  ADD COLUMN `accessVersion` INTEGER NOT NULL DEFAULT 0;

-- Use distinct names so MySQL can replace each constraint in a single ALTER.
ALTER TABLE `Application` DROP FOREIGN KEY `Application_candidateId_fkey`,
  ADD CONSTRAINT `Application_candidateId_restrict_fkey` FOREIGN KEY (`candidateId`) REFERENCES `User`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE `CandidateProfile` DROP FOREIGN KEY `CandidateProfile_userId_fkey`,
  ADD CONSTRAINT `CandidateProfile_userId_restrict_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE `ApplicationEvaluation` DROP FOREIGN KEY `ApplicationEvaluation_evaluatedById_fkey`,
  ADD CONSTRAINT `ApplicationEvaluation_evaluatedById_restrict_fkey` FOREIGN KEY (`evaluatedById`) REFERENCES `User`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE `ApplicationDocument` DROP FOREIGN KEY `ApplicationDocument_reviewedById_fkey`,
  ADD CONSTRAINT `ApplicationDocument_reviewedById_restrict_fkey` FOREIGN KEY (`reviewedById`) REFERENCES `User`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE `UserAccountEvent` (
  `id` VARCHAR(191) NOT NULL,
  `actorId` VARCHAR(191) NOT NULL,
  `subjectId` VARCHAR(191) NOT NULL,
  `type` ENUM('CREATED', 'DEACTIVATED', 'REACTIVATED', 'DELETED', 'ROLE_CHANGED') NOT NULL,
  `previousRole` ENUM('CANDIDATE', 'RECRUITER', 'ADMIN') NULL,
  `newRole` ENUM('CANDIDATE', 'RECRUITER', 'ADMIN') NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  INDEX `UserAccountEvent_actorId_createdAt_idx` (`actorId`, `createdAt`),
  INDEX `UserAccountEvent_subjectId_createdAt_idx` (`subjectId`, `createdAt`),
  CONSTRAINT `UserAccountEvent_actorId_fkey` FOREIGN KEY (`actorId`) REFERENCES `User`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `UserAccountEvent_subjectId_fkey` FOREIGN KEY (`subjectId`) REFERENCES `User`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
