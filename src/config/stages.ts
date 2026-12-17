/** Delivery progress stages, in order. Shared by tracking, dashboards and the admin console. */
export const deliveryStages = [
  { key: 'received', label: 'Booking received' },
  { key: 'rider_assigned', label: 'Rider assigned' },
  { key: 'heading_to_pickup', label: 'Rider heading to pickup' },
  { key: 'collected', label: 'Package collected' },
  { key: 'in_transit', label: 'In transit' },
  { key: 'approaching', label: 'Rider approaching destination' },
  { key: 'delivered', label: 'Delivery completed' },
] as const;
