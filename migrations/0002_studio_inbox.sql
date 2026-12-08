-- Keep existing messages and their processing state when adopting the inbox format.
ALTER TABLE shipsite_contact_messages RENAME TO contact_messages_legacy;
CREATE TABLE shipsite_contact_messages (
  id TEXT PRIMARY KEY NOT NULL,
  path TEXT NOT NULL,
  payload TEXT NOT NULL,
  created_at TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open',
  closed_at TEXT
);
INSERT INTO shipsite_contact_messages (id,path,payload,created_at,status,closed_at)
SELECT 'msg_' || lower(hex(randomblob(8))), '/contact/',
       json_object('name','','email',email,'message',message),
       strftime('%Y-%m-%dT%H:%M:%fZ',created_at),status,closed_at
FROM contact_messages_legacy;
DROP TABLE contact_messages_legacy;
CREATE INDEX contact_created ON shipsite_contact_messages(created_at);
CREATE INDEX contact_closed ON shipsite_contact_messages(status,closed_at);
