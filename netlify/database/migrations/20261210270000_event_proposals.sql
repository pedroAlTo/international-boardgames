-- Propuestas de noches: invitados y usuarios pueden proponer un evento; no se publica hasta que el admin lo aprueba.
ALTER TABLE events ADD COLUMN status text NOT NULL DEFAULT 'approved' CHECK (status IN ('pending', 'approved'));
ALTER TABLE events ADD COLUMN proposer text NOT NULL DEFAULT '';
ALTER TABLE events ADD COLUMN proposer_user_id text REFERENCES users(id) ON DELETE SET NULL;
ALTER TABLE events ADD COLUMN proposal_note text NOT NULL DEFAULT '';
