\set ON_ERROR_STOP on
BEGIN;
REVOKE CREATE ON SCHEMA public FROM :"importer_role";
GRANT USAGE ON SCHEMA public TO :"importer_role";
GRANT SELECT, INSERT, UPDATE ON "MetadataRun", "MetadataCandidate", "MetadataQuota", "MetadataObservation" TO :"importer_role";
GRANT SELECT (id, "rawgId"), INSERT (id, "rawgId", title, description, released, rating)
  ON "Game" TO :"importer_role";
GRANT SELECT, INSERT ON "Genre", "Developer", "Publisher", "Platform",
  "GameGenre", "GameDeveloper", "GamePublisher", "GamePlatform" TO :"importer_role";
GRANT SELECT, INSERT ("sourceCode", "externalId", "gameId", provenance)
  ON "ExternalIdentifier" TO :"importer_role";
GRANT SELECT, INSERT (id, "gameId", "sourceCode", url, kind, "displayOrder", attribution, "acquiredAt")
  ON "GameMedia" TO :"importer_role";
COMMIT;
