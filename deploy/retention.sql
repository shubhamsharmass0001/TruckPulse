-- Bound demo history while preserving the latest GPS fix per device.
DELETE FROM samples WHERE ts < extract(epoch from now() - interval '48 hours')
  AND id IN (SELECT id FROM fleet WHERE seeded);
\connect tracker
SELECT to_regclass('public.tc_positions') IS NOT NULL
   AND to_regclass('public.tc_events') IS NOT NULL AS ready \gset
\if :ready
DELETE FROM tc_events WHERE eventtime < now() - interval '48 hours';
DELETE FROM tc_positions WHERE fixtime < now() - interval '48 hours'
  AND id NOT IN (SELECT positionid FROM tc_devices WHERE positionid IS NOT NULL);
\endif
