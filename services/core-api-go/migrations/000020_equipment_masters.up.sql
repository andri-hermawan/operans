-- 000020_equipment_masters (UP)
-- Master pilihan equipment: kategori, tipe, merek, model, class. Dulu teks bebas di core.equipment
-- (equipment_type, brand, model, class); kini tabel master global (seperti core.companies) dan equipment
-- menautkannya lewat ID (ADR 0004). Pilihan di frontend berupa dropdown, bukan ketik.

-- =====================================================================
-- 1. Lima tabel master (kode & nama unik; tidak dihapus, cukup is_active = false)
-- =====================================================================
CREATE TABLE core.equipment_categories (
    id                       uuid          NOT NULL DEFAULT gen_random_uuid(),
    equipment_category_code  varchar(50)   NOT NULL,
    equipment_category_name  varchar(150)  NOT NULL,
    is_active                boolean       NOT NULL DEFAULT true,
    created_at               timestamptz   NOT NULL DEFAULT now(),
    created_by               uuid,
    updated_at               timestamptz   NOT NULL DEFAULT now(),
    updated_by               uuid,
    CONSTRAINT pk_equipment_categories      PRIMARY KEY (id),
    CONSTRAINT uq_equipment_categories_code UNIQUE (equipment_category_code),
    CONSTRAINT uq_equipment_categories_name UNIQUE (equipment_category_name),
    CONSTRAINT ck_equipment_categories_code CHECK (equipment_category_code = upper(btrim(equipment_category_code)))
);

CREATE TABLE core.equipment_types (
    id                   uuid          NOT NULL DEFAULT gen_random_uuid(),
    equipment_type_code  varchar(50)   NOT NULL,
    equipment_type_name  varchar(150)  NOT NULL,
    is_active            boolean       NOT NULL DEFAULT true,
    created_at           timestamptz   NOT NULL DEFAULT now(),
    created_by           uuid,
    updated_at           timestamptz   NOT NULL DEFAULT now(),
    updated_by           uuid,
    CONSTRAINT pk_equipment_types      PRIMARY KEY (id),
    CONSTRAINT uq_equipment_types_code UNIQUE (equipment_type_code),
    CONSTRAINT uq_equipment_types_name UNIQUE (equipment_type_name),
    CONSTRAINT ck_equipment_types_code CHECK (equipment_type_code = upper(btrim(equipment_type_code)))
);

CREATE TABLE core.equipment_brands (
    id                    uuid          NOT NULL DEFAULT gen_random_uuid(),
    equipment_brand_code  varchar(50)   NOT NULL,
    equipment_brand_name  varchar(150)  NOT NULL,
    is_active             boolean       NOT NULL DEFAULT true,
    created_at            timestamptz   NOT NULL DEFAULT now(),
    created_by            uuid,
    updated_at            timestamptz   NOT NULL DEFAULT now(),
    updated_by            uuid,
    CONSTRAINT pk_equipment_brands      PRIMARY KEY (id),
    CONSTRAINT uq_equipment_brands_code UNIQUE (equipment_brand_code),
    CONSTRAINT uq_equipment_brands_name UNIQUE (equipment_brand_name),
    CONSTRAINT ck_equipment_brands_code CHECK (equipment_brand_code = upper(btrim(equipment_brand_code)))
);

CREATE TABLE core.equipment_models (
    id                    uuid          NOT NULL DEFAULT gen_random_uuid(),
    equipment_model_code  varchar(50)   NOT NULL,
    equipment_model_name  varchar(150)  NOT NULL,
    is_active             boolean       NOT NULL DEFAULT true,
    created_at            timestamptz   NOT NULL DEFAULT now(),
    created_by            uuid,
    updated_at            timestamptz   NOT NULL DEFAULT now(),
    updated_by            uuid,
    CONSTRAINT pk_equipment_models      PRIMARY KEY (id),
    CONSTRAINT uq_equipment_models_code UNIQUE (equipment_model_code),
    CONSTRAINT uq_equipment_models_name UNIQUE (equipment_model_name),
    CONSTRAINT ck_equipment_models_code CHECK (equipment_model_code = upper(btrim(equipment_model_code)))
);

CREATE TABLE core.equipment_classes (
    id                    uuid          NOT NULL DEFAULT gen_random_uuid(),
    equipment_class_code  varchar(50)   NOT NULL,
    equipment_class_name  varchar(150)  NOT NULL,
    is_active             boolean       NOT NULL DEFAULT true,
    created_at            timestamptz   NOT NULL DEFAULT now(),
    created_by            uuid,
    updated_at            timestamptz   NOT NULL DEFAULT now(),
    updated_by            uuid,
    CONSTRAINT pk_equipment_classes      PRIMARY KEY (id),
    CONSTRAINT uq_equipment_classes_code UNIQUE (equipment_class_code),
    CONSTRAINT uq_equipment_classes_name UNIQUE (equipment_class_name),
    CONSTRAINT ck_equipment_classes_code CHECK (equipment_class_code = upper(btrim(equipment_class_code)))
);

-- =====================================================================
-- 2. Isi awal. Merek HNO/HOW/KOB, class 28 dan 340, model FM280JD dan 6X4 menampung nilai yang sudah dipakai
--    unit-unit yang ada (per 2026-12-07: Hino, Howo, Kobelco; 24/30/28 Ton dan 340).
-- =====================================================================
INSERT INTO core.equipment_categories (equipment_category_code, equipment_category_name) VALUES
    ('ME', 'MAIN EQUIPMENT'),
    ('SE', 'SUPPORT EQUIPMENT'),
    ('GE', 'GENERAL SUPPORT EQUIPMENT');

INSERT INTO core.equipment_types (equipment_type_code, equipment_type_name) VALUES
    ('DZ',  'BULLDOZER'),
    ('CP',  'COMPACTOR'),
    ('CR',  'CRUSHER'),
    ('CT',  'CRANE TRUCK'),
    ('DT',  'DUMP TRUCK'),
    ('EX',  'EXCAVATOR'),
    ('FT',  'FUEL TRUCK'),
    ('FS',  'FUEL STORAGE'),
    ('HD',  'HEAVY DUMP TRUCK'),
    ('LT',  'LUBE TRUCK'),
    ('LV',  'LIGHT VEHICLE'),
    ('MG',  'MOTOR GRADER'),
    ('MIB', 'MINIBUS'),
    ('WT',  'WATER TRUCK');

INSERT INTO core.equipment_brands (equipment_brand_code, equipment_brand_name) VALUES
    ('MER',  'MERCEDES-BENZ'),
    ('MIT',  'MITSUBISHI'),
    ('RNL',  'RENAULT'),
    ('SA',   'SANDVIK'),
    ('SCN',  'SCANIA'),
    ('SDLG', 'SDLG'),
    ('SHN',  'SHANTUI'),
    ('SKA',  'SAKAI'),
    ('SNY',  'SANY'),
    ('TYT',  'TOYOTA'),
    ('VOL',  'VOLVO'),
    ('XCMG', 'XCMG'),
    ('XGMA', 'XGMA'),
    ('ZOO',  'ZOOMLION'),
    ('HNO',  'HINO'),
    ('HOW',  'HOWO'),
    ('KOB',  'KOBELCO');

INSERT INTO core.equipment_models (equipment_model_code, equipment_model_name) VALUES
    ('SK200',   'SK200'),
    ('FM260JD', 'FM260JD'),
    ('FM280JD', 'FM280JD'),
    ('6X4',     '6x4');

INSERT INTO core.equipment_classes (equipment_class_code, equipment_class_name) VALUES
    ('24',  '24 Ton'),
    ('30',  '30 Ton'),
    ('28',  '28 Ton'),
    ('340', '340');

-- =====================================================================
-- 3. core.equipment menautkan master lewat ID. Teks lama dicocokkan ke master menurut nama (tanpa beda huruf besar/kecil);
--    yang tidak cocok dibiarkan kosong. Kategori belum pernah ada → kosong, dipilih lewat halaman Equipment.
-- =====================================================================
ALTER TABLE core.equipment
    ADD COLUMN equipment_category_id uuid,
    ADD COLUMN equipment_type_id     uuid,
    ADD COLUMN equipment_brand_id    uuid,
    ADD COLUMN equipment_model_id    uuid,
    ADD COLUMN equipment_class_id    uuid,
    ADD CONSTRAINT fk_equipment_category FOREIGN KEY (equipment_category_id) REFERENCES core.equipment_categories (id),
    ADD CONSTRAINT fk_equipment_type     FOREIGN KEY (equipment_type_id)     REFERENCES core.equipment_types (id),
    ADD CONSTRAINT fk_equipment_brand    FOREIGN KEY (equipment_brand_id)    REFERENCES core.equipment_brands (id),
    ADD CONSTRAINT fk_equipment_model    FOREIGN KEY (equipment_model_id)    REFERENCES core.equipment_models (id),
    ADD CONSTRAINT fk_equipment_class    FOREIGN KEY (equipment_class_id)    REFERENCES core.equipment_classes (id);

UPDATE core.equipment e SET equipment_type_id  = t.id FROM core.equipment_types   t WHERE upper(btrim(e.equipment_type)) = upper(t.equipment_type_name);
UPDATE core.equipment e SET equipment_brand_id = b.id FROM core.equipment_brands  b WHERE upper(btrim(e.brand))          = upper(b.equipment_brand_name);
UPDATE core.equipment e SET equipment_model_id = m.id FROM core.equipment_models  m WHERE upper(btrim(e.model))          = upper(m.equipment_model_name);
UPDATE core.equipment e SET equipment_class_id = c.id FROM core.equipment_classes c WHERE upper(btrim(e.class))          = upper(c.equipment_class_name);

CREATE INDEX idx_equipment_type ON core.equipment (equipment_type_id);

-- =====================================================================
-- 4. View untuk IoT. Kolom teks lama dibuang, jadi view dibuat ulang.
--    equipment_type_code = pembeda tipe yang dipakai IoT (DT = Dump Truck, punya status muatan).
--    equipment_type tetap ada dengan huruf kapital ala teks lama ("Dump Truck") HANYA agar iot.exe versi lama tidak
--    kehilangan status muatan selama belum di-upgrade; iot.exe baru memakai equipment_type_code.
-- =====================================================================
DROP VIEW core.v_iot_equipment;

ALTER TABLE core.equipment
    DROP COLUMN equipment_type,
    DROP COLUMN brand,
    DROP COLUMN model,
    DROP COLUMN class;

CREATE VIEW core.v_iot_equipment AS
SELECT e.id AS equipment_id, e.project_id, e.equipment_code, e.equipment_alias,
       initcap(t.equipment_type_name) AS equipment_type, c.equipment_class_name AS class, e.is_active,
       t.equipment_type_code
  FROM core.equipment e
  LEFT JOIN core.equipment_types   t ON t.id = e.equipment_type_id
  LEFT JOIN core.equipment_classes c ON c.id = e.equipment_class_id;

GRANT SELECT ON core.v_iot_equipment TO iot_ingest, core_api;

-- =====================================================================
-- 5. Trigger updated_at, NOTIFY ke IoT (nama/tipe berubah → cache unit dimuat ulang), dan hak akses
-- =====================================================================
DO $$
DECLARE t text;
BEGIN
    FOREACH t IN ARRAY ARRAY['equipment_categories', 'equipment_types', 'equipment_brands', 'equipment_models', 'equipment_classes']
    LOOP
        EXECUTE format('CREATE TRIGGER trg_%s_updated_at BEFORE UPDATE ON core.%s FOR EACH ROW EXECUTE FUNCTION core.touch_updated_at()', t, t);
        EXECUTE format('CREATE TRIGGER trg_notify_master_changed AFTER INSERT OR UPDATE OR DELETE OR TRUNCATE ON core.%s
                        FOR EACH STATEMENT EXECUTE FUNCTION core.notify_master_changed()', t);
        EXECUTE format('GRANT SELECT, INSERT, UPDATE ON core.%s TO core_api', t);
    END LOOP;
END
$$;
