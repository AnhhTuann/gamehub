INSERT INTO "User" (id,email,name)
VALUES ('00000000-0000-0000-0000-000000000102','catalog-migration@example.invalid','Second synthetic owner');

UPDATE "Order" SET "userId"='00000000-0000-0000-0000-000000000102'
WHERE id='00000000-0000-0000-0000-000000000402';

INSERT INTO "Genre" (id,name,slug)
VALUES ('00000000-0000-0000-0000-000000000901','Synthetic genre','synthetic-catalog-upgrade');

UPDATE "Game"
SET "currencyCode"='USD', "rawgId"=9201,
    "genreId"='00000000-0000-0000-0000-000000000901',
    image='https://example.invalid/synthetic-cover'
WHERE id='00000000-0000-0000-0000-000000000201';

UPDATE "Order" SET "requestFingerprint"=:'money_v2_fingerprint'
WHERE id='00000000-0000-0000-0000-000000000404';
