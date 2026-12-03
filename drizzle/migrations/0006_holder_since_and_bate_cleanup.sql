ALTER TABLE public.vehicle_stock ADD COLUMN IF NOT EXISTS holder_since date;

CREATE OR REPLACE FUNCTION public.vehicle_holder_rules()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF TG_OP = 'UPDATE' AND OLD.holder = 'bate' AND NEW.holder IS DISTINCT FROM 'bate' THEN
    NEW.bate_date := NULL;
  END IF;
  IF NEW.holder = 'orlando_cars' THEN
    IF NEW.holder_since IS NULL AND (TG_OP = 'INSERT' OR OLD.holder IS DISTINCT FROM 'orlando_cars') THEN
      NEW.holder_since := CURRENT_DATE;
    END IF;
  ELSE
    NEW.holder_since := NULL;
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS vehicle_holder_rules_trg ON public.vehicle_stock;
CREATE TRIGGER vehicle_holder_rules_trg BEFORE INSERT OR UPDATE ON public.vehicle_stock
FOR EACH ROW EXECUTE FUNCTION public.vehicle_holder_rules();