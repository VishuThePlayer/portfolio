-- The contact form's table. Dropping it drops its index too.
-- Safe to remove: the form and everything that read or wrote this table were removed in an earlier deploy.
DROP TABLE IF EXISTS messages;
