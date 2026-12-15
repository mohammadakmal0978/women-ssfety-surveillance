export const MEDIA_ASSETS = {
  heroCampus: '/src/assets/images/hero_campus_safety_1797357805084.jpg',
  featureSosMobile: '/src/assets/images/feature_sos_mobile_1797362869258.jpg',
  featureCommandCenter: '/src/assets/images/feature_command_center_1797362869740.jpg',
  featurePatrolEscort: '/src/assets/images/feature_patrol_escort_1797362868572.jpg',
  contactSafetyDesk: '/src/assets/images/contact_safety_desk_1797362867925.jpg',
  cameras: {
    'cam-1': '/src/assets/images/cam_north_gate_1797357806985.jpg',
    'cam-2': '/src/assets/images/cam_library_walk_1797357805893.jpg',
    'cam-3': '/src/assets/images/cam_hostel_corridor_1797357806027.jpg',
    'cam-4': '/src/assets/images/cam_transit_hub_1797357807858.jpg',
  } as Record<string, string>,
};

export const SECTOR_OPTIONS = [
  'North Main Gate',
  'Central Library Plaza',
  'Women Hostel Block B',
  'Campus Transit Hub',
  'Science Lab Walkway',
  'Auditorium South Gate',
] as const;
