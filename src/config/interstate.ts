/* =====================================================================
   INTERSTATE TRAVEL — partner configuration
   ---------------------------------------------------------------------
   Student interstate trips run with our partner, 1st Anambra Comfort Line.
   Update fares, pickups and the booking line here; the /interstate page
   reads everything from this file.
   ===================================================================== */

export const interstatePartner = {
  name: '1st Anambra Comfort Line',
  short: 'ACL',
  vehicle: 'Toyota Sienna',
  /** WhatsApp booking line for rides, logistics & promotions (international format, digits only). */
  whatsapp: '2348152733994',
  displayNumber: '0815 273 3994',
  parkNote: '1st ACL terminal inside Don Greg Park',
} as const;

export const interstateWhatsappLink = (message: string) =>
  `https://wa.me/${interstatePartner.whatsapp}?text=${encodeURIComponent(message)}`;

/** Which pickup list applies to a route's starting point. */
export type PickupRegion = 'anambra' | 'lagos' | 'abuja' | 'enugu';

export interface InterstateRoute {
  id: string;
  from: string;
  to: string;
  fare: number;
  /** Previous price, shown struck through when the fare has been reduced. */
  oldFare?: number;
  region: PickupRegion;
  group: 'outbound' | 'return' | 'other';
  /** Two-way route (same fare both directions). */
  twoWay?: boolean;
  note?: string;
}

export const interstateRoutes: InterstateRoute[] = [
  { id: 'unizik-lagos', from: 'UNIZIK / Awka', to: 'Lagos', fare: 38000, region: 'anambra', group: 'outbound' },
  { id: 'unizik-abuja', from: 'UNIZIK / Awka', to: 'Abuja', fare: 42000, region: 'anambra', group: 'outbound' },
  { id: 'unizik-ghana', from: 'UNIZIK / Awka', to: 'Ghana', fare: 125000, region: 'anambra', group: 'outbound', note: 'International — valid travel documents required' },
  { id: 'lagos-unizik', from: 'Lagos', to: 'UNIZIK / Ifite / Awka', fare: 38500, oldFare: 40500, region: 'lagos', group: 'return' },
  { id: 'ajah-unizik', from: 'Ajah (Lekki)', to: 'UNIZIK / Ifite / Awka', fare: 40500, region: 'lagos', group: 'return' },
  { id: 'abuja-unizik', from: 'Abuja', to: 'UNIZIK / Enugu', fare: 42000, oldFare: 42500, region: 'abuja', group: 'return' },
  { id: 'lagos-enugu', from: 'Lagos', to: 'Enugu', fare: 45500, region: 'lagos', group: 'other' },
  { id: 'enugu-abuja', from: 'Enugu', to: 'Abuja', fare: 40000, region: 'enugu', group: 'other' },
  { id: 'abuja-lagos', from: 'Abuja', to: 'Lagos', fare: 65000, oldFare: 75000, region: 'abuja', group: 'other', twoWay: true },
];

export const routeGroups = [
  { value: 'outbound', label: 'Leaving Awka' },
  { value: 'return', label: 'Back to school' },
  { value: 'other', label: 'Other routes' },
] as const;

export const pickupPoints: Record<PickupRegion, { label: string; points: string[] }> = {
  anambra: {
    label: 'Anambra (free pickup)',
    points: [
      '1st ACL — inside Don Greg Park', 'School hostels', 'Bus stand — inside UNIZIK', 'Holy Family', 'Amansea',
      'Laurel junction – Wintess junction', 'Mater Dei junction – Royal Kitchen', 'Star/Favour Lodge junction', 'Teezers junction',
      "Destiny's Pot", 'Yahoo junction', 'Royal Bird junction', 'Dynamo junction', 'Amsterdam – Divine Mercy junction',
      'Rubez Villa junction', 'Miracle junction', 'Divine junction', 'Somtochukwu junction',
      'Madonna junction – Book Foundation – Green House', 'B-bus stop – Second Market', 'Izunna bus stop – First Market', 'Aroma junction',
      "Commissioner's Quarters", 'Agu-Awka GRA', 'Okpuno', 'Zik Avenue', 'Tempsite', 'Awka environs', "St. Paul's University",
      'Igbariam junction', 'Nkwelle junction', 'Seaman – Onitsha',
    ],
  },
  lagos: {
    label: 'Lagos terminals & pickups',
    points: [
      'Festac', 'Ajah', 'Ojota', 'Berger', 'Cele Express', 'Iyana-Ipaja', 'Apapa', 'Jibowu', 'Volks', 'Ijebu-Ode', 'Okota',
      'Second Rainbow', 'Gbagada', 'Charity', 'Sagamu', 'Ikotun', 'Alaba International', 'Okoko', 'Ejigbo', 'Mowe', 'Ibafo',
      'Iyana-Isolo', 'Abule-Ado', 'Surulere', '5-Star', 'Ikorodu', 'Ojo', 'Iyana-School', 'Adeba', 'Sangotedo', 'Lekki', 'Epe',
      'Ajangbadi', 'Mile 2', 'Ajegunle', 'Iyana-Iba',
    ],
  },
  abuja: {
    label: 'Abuja terminals & pickups',
    points: [
      'Utako', 'Kubwa', 'Lugbe', 'Airport Road', 'Maraba', 'Zuba', 'Dei-Dei', 'Dutse', 'Gwagwalada', 'Nyanya', 'Giri', 'Lokoja',
      'Kogi', 'Abaji', 'Kwali', 'Rubochi', 'Suleja', 'UniAbuja gate', 'Gwarinpa',
    ],
  },
  enugu: {
    label: 'Enugu',
    points: ['Pickup point confirmed on WhatsApp'],
  },
};

export const charterVehicles = ['Cab', 'Sienna', 'Benz', 'SUV', 'Prado', 'Lexus', 'Jeep', 'Hilux', 'Bus', 'Coaster', 'Luxury'];

export const waybillServices = [
  { title: 'Interstate waybill', body: 'Send boxes and bags between Awka and Lagos, Abuja, Enugu or Ghana.', icon: 'Truck' },
  { title: 'House packing', body: 'End of session? We help pack up your lodge and move it.', icon: 'Boxes' },
  { title: 'Parcel delivery', body: 'Small parcels and documents delivered across states.', icon: 'Package' },
  { title: 'Corporate logistics', body: 'Regular interstate shipments for businesses and vendors.', icon: 'Briefcase' },
  { title: 'Relocation', body: 'Moving after school or for NYSC? Full relocation support.', icon: 'Home' },
] as const;

export const travelRules = [
  { title: 'Luggage', body: 'Two (2) average-size bags are included. More than 2 average-size Ghana-must-go bags may attract a small extra fee, depending on size.', icon: 'ShoppingBag' },
  { title: 'Punctuality', body: 'Reach the park by 6:30 AM, or be at your pickup point at least 10 minutes before your pickup time.', icon: 'Clock' },
  { title: 'Student fares', body: 'Fares are subsidised for students. Pickups inside school and at junctions save you the stress of going to the park.', icon: 'BadgeCheck' },
] as const;
