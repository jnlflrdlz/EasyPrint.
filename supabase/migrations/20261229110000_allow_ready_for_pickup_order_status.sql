-- Allow the staff-facing Ready for Pickup status while retaining legacy Completed rows.
ALTER TABLE public.orders DROP CONSTRAINT IF EXISTS orders_status_check;
ALTER TABLE public.orders ADD CONSTRAINT orders_status_check
  CHECK (status = ANY (ARRAY['Pending'::text, 'Printing'::text, 'Ready for Pickup'::text, 'Completed'::text]));
