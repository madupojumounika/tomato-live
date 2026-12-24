ALTER TABLE orders DROP CONSTRAINT IF EXISTS orders_status_check;

ALTER TABLE orders ADD CONSTRAINT orders_status_check CHECK (
  status IN (
    'PLACED',
    'CREATED',
    'PAYMENT_PENDING',
    'CONFIRMED',
    'ACCEPTED',
    'PREPARING',
    'READY',
    'DISPATCHING',
    'RIDER_ASSIGNED',
    'PICKED_UP',
    'ON_THE_WAY',
    'DELIVERED',
    'CANCELLED'
  )
);
