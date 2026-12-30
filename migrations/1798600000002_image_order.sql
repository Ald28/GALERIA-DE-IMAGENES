-- Up Migration
-- Si hay empates, conservar el orden de lectura anterior (orden, id).
WITH posiciones AS (
  SELECT id, row_number() OVER (ORDER BY orden, id) - 1 AS posicion
  FROM imagenes
  WHERE EXISTS (SELECT 1 FROM imagenes GROUP BY orden HAVING count(*) > 1)
)
UPDATE imagenes i SET orden = p.posicion
FROM posiciones p WHERE i.id = p.id AND i.orden <> p.posicion;

-- Permite intercambios dentro de un UPDATE y comprueba el resultado al final.
ALTER TABLE imagenes ADD CONSTRAINT imagenes_orden_unico
  UNIQUE (orden) DEFERRABLE INITIALLY IMMEDIATE;

-- Down Migration
ALTER TABLE imagenes DROP CONSTRAINT imagenes_orden_unico;
