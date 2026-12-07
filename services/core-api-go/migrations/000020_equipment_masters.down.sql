-- 000020_equipment_masters (DOWN): kembali ke teks bebas di core.equipment (isinya diambil dari nama master).
DROP VIEW core.v_iot_equipment;

ALTER TABLE core.equipment
    ADD COLUMN equipment_type varchar(50),
    ADD COLUMN brand          varchar(50),
    ADD COLUMN model          varchar(50),
    ADD COLUMN class          varchar(50);

UPDATE core.equipment e SET equipment_type = initcap(t.equipment_type_name)  FROM core.equipment_types   t WHERE t.id = e.equipment_type_id;
UPDATE core.equipment e SET brand          = initcap(b.equipment_brand_name) FROM core.equipment_brands  b WHERE b.id = e.equipment_brand_id;
UPDATE core.equipment e SET model          = m.equipment_model_name          FROM core.equipment_models  m WHERE m.id = e.equipment_model_id;
UPDATE core.equipment e SET class          = c.equipment_class_name          FROM core.equipment_classes c WHERE c.id = e.equipment_class_id;

DROP INDEX IF EXISTS core.idx_equipment_type;
ALTER TABLE core.equipment
    DROP COLUMN equipment_category_id,
    DROP COLUMN equipment_type_id,
    DROP COLUMN equipment_brand_id,
    DROP COLUMN equipment_model_id,
    DROP COLUMN equipment_class_id;

CREATE VIEW core.v_iot_equipment AS
SELECT id AS equipment_id, project_id, equipment_code, equipment_alias, equipment_type, class, is_active
  FROM core.equipment;
GRANT SELECT ON core.v_iot_equipment TO iot_ingest, core_api;

DROP TABLE core.equipment_classes, core.equipment_models, core.equipment_brands, core.equipment_types, core.equipment_categories;
