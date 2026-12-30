-- Up Migration
CREATE TABLE imagenes (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  titulo varchar(150) NOT NULL CHECK (length(trim(titulo)) > 0),
  descripcion varchar(2000) NOT NULL DEFAULT '',
  url text NOT NULL,
  public_id text UNIQUE NOT NULL,
  orden integer NOT NULL CHECK (orden >= 0),
  visible boolean NOT NULL DEFAULT false,
  eliminando boolean NOT NULL DEFAULT false
);
CREATE INDEX galeria_orden ON imagenes (orden, id) WHERE visible AND NOT eliminando;
CREATE TABLE sesiones (
  token_hash text PRIMARY KEY,
  vence timestamptz NOT NULL
);
CREATE INDEX sesiones_expiracion ON sesiones (vence);

-- Down Migration
DROP TABLE sesiones, imagenes;
