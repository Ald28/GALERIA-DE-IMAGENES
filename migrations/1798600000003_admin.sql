-- Up Migration
CREATE TABLE administradores (
  id smallint PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  usuario text NOT NULL CHECK (length(trim(usuario)) > 0),
  password_hash text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Down Migration
DROP TABLE administradores;
