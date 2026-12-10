ALTER TABLE public.spare_parts
  ADD COLUMN IF NOT EXISTS is_warranty boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS warranty_brand text,
  ADD COLUMN IF NOT EXISTS warranty_model text,
  ADD COLUMN IF NOT EXISTS warranty_license_plate text;

COMMENT ON COLUMN public.spare_parts.is_warranty IS 'Indica si el recambio corresponde a un coche de garantía';
COMMENT ON COLUMN public.spare_parts.warranty_brand IS 'Marca del coche de garantía';
COMMENT ON COLUMN public.spare_parts.warranty_model IS 'Modelo del coche de garantía';
COMMENT ON COLUMN public.spare_parts.warranty_license_plate IS 'Matrícula del coche de garantía';