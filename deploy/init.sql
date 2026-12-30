-- Initialised only on the dedicated demo's fresh PostgreSQL volume.
\getenv tracker_password TRACK_PASS
CREATE ROLE tracker LOGIN PASSWORD :'tracker_password';
CREATE DATABASE tracker OWNER tracker;
REVOKE CONNECT ON DATABASE pulse FROM PUBLIC;
REVOKE CONNECT ON DATABASE tracker FROM PUBLIC;
GRANT CONNECT ON DATABASE tracker TO tracker;
