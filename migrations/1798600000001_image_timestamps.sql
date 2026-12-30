-- Up Migration
ALTER TABLE imagenes
  ADD COLUMN created_at timestamptz NOT NULL DEFAULT now(),
  ADD COLUMN updated_at timestamptz NOT NULL DEFAULT now();

CREATE FUNCTION imagenes_actualizar_fechas() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  NEW.created_at := OLD.created_at;
  NEW.updated_at := OLD.updated_at;
  IF NEW IS DISTINCT FROM OLD THEN
    NEW.updated_at := clock_timestamp();
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER imagenes_fechas
BEFORE UPDATE ON imagenes
FOR EACH ROW EXECUTE FUNCTION imagenes_actualizar_fechas();

-- Down Migration
DROP TRIGGER imagenes_fechas ON imagenes;
DROP FUNCTION imagenes_actualizar_fechas();
ALTER TABLE imagenes DROP COLUMN updated_at, DROP COLUMN created_at;
